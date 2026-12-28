import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { sqlite } from '../db';
import { validateLocalProcessRequest, classifyLocalProcessRequest, type LocalProcessRequest } from './local-process-manager';

export type LocalTerminalSession = {
  sessionId: string; rootId: string; cwd: string; executable: string; args: string[];
  pid: number | null; status: 'running'|'exited'|'failed'|'stopped'|'unavailable';
  startedAt: string; finishedAt: string | null; exitCode: number | null; output: string; reason: string;
};
type ActiveSession = { child: ChildProcessWithoutNullStreams; snapshot: LocalTerminalSession };
const active = new Map<string, ActiveSession>();
const MAX_OUTPUT = 24000;

// Session streams are owned by the MCP gateway process that created them.
// Do not mutate other gateways' rows during module initialization.

function persist(s: LocalTerminalSession) {
  sqlite.prepare('UPDATE local_terminal_sessions SET status=?,finished_at=?,exit_code=?,pid=?,output=? WHERE id=?')
    .run(s.status, s.finishedAt, s.exitCode, s.pid, s.output, s.sessionId);
}
function snapshot(row: any): LocalTerminalSession {
  return { sessionId: row.id, rootId: row.root_id, cwd: row.cwd, executable: row.executable, args: JSON.parse(row.args_json), pid: row.pid, status: row.status, startedAt: row.started_at, finishedAt: row.finished_at, exitCode: row.exit_code, output: row.output || '', reason: row.reason };
}
function append(session: ActiveSession, chunk: unknown) {
  session.snapshot.output = (session.snapshot.output + String(chunk)).slice(-MAX_OUTPUT);
  persist(session.snapshot);
}

export async function startLocalTerminalSession(input: LocalProcessRequest): Promise<LocalTerminalSession> {
  const validated = await validateLocalProcessRequest(input);
  if (classifyLocalProcessRequest(input) === 'high') throw new Error('High-risk commands cannot be started as interactive sessions. Use the separately approval-gated process runner.');
  const id = randomUUID();
  const startedAt = new Date().toISOString();
  const child = spawn(validated.executable, validated.args, {
    cwd: validated.cwd,
    shell: false,
    detached: process.platform !== 'win32',
    stdio: ['pipe','pipe','pipe'],
    env: Object.fromEntries(Object.entries(process.env).filter(([key, value]) => value !== undefined && (['PATH','HOME','USER','LOGNAME','TMPDIR','TMP','TEMP','LANG','TERM','COLORTERM','CI','NODE_ENV'].includes(key) || key.startsWith('LC_')))) as NodeJS.ProcessEnv
  });
  if (!child.pid) throw new Error('The interactive process did not receive a PID.');
  const s: LocalTerminalSession = { sessionId:id, rootId:validated.rootId, cwd:validated.cwd, executable:validated.executable, args:[...validated.args], pid:child.pid, status:'running', startedAt, finishedAt:null, exitCode:null, output:'', reason:validated.reason };
  sqlite.prepare('INSERT INTO local_terminal_sessions (id,root_id,cwd,executable,args_json,pid,status,started_at,output,reason) VALUES (?,?,?,?,?,?,?,?,?,?)')
    .run(id,s.rootId,s.cwd,s.executable,JSON.stringify(s.args),s.pid,s.status,s.startedAt,'',s.reason);
  const entry = { child, snapshot:s };
  active.set(id,entry);
  child.stdout.on('data', chunk => append(entry, chunk));
  child.stderr.on('data', chunk => append(entry, chunk));
  child.on('error', error => { s.status='failed'; s.finishedAt=new Date().toISOString(); s.output=(s.output+'\n'+error.message).slice(-MAX_OUTPUT); persist(s); active.delete(id); });
  child.on('close', (code, signal) => {
    if (s.status !== 'running') return;
    s.status = signal ? 'stopped' : code === 0 ? 'exited' : 'failed';
    s.exitCode = code; s.finishedAt = new Date().toISOString(); persist(s); active.delete(id);
  });
  return { ...s, args:[...s.args] };
}

export function writeLocalTerminalSession(sessionId: string, input: string) {
  if (typeof input !== 'string' || !input.length || Buffer.byteLength(input,'utf8') > 10000 || input.includes('\0')) throw new Error('Terminal input must contain 1–10,000 bytes and cannot contain NUL characters.');
  const entry = active.get(sessionId);
  if (!entry || entry.snapshot.status !== 'running' || !entry.child.stdin.writable) throw new Error('That interactive session is not running or no longer accepts input.');
  entry.child.stdin.write(input);
  return { sessionId, accepted:true, bytes:Buffer.byteLength(input,'utf8'), status:entry.snapshot.status };
}
export function getLocalTerminalSession(sessionId: string) {
  const entry = active.get(sessionId);
  if (entry) return { ...entry.snapshot, args:[...entry.snapshot.args] };
  const row = sqlite.prepare('SELECT * FROM local_terminal_sessions WHERE id=?').get(sessionId) as any;
  if (!row) return null;
  const saved = snapshot(row);
  // The durable record survives gateway restarts, but its live stdin/stdout
  // handles do not. Never claim control or signal a PID owned by another process.
  if (saved.status === 'running') { saved.status = 'unavailable'; saved.output = (saved.output + '\n[Session is not attached to this gateway process; it cannot accept input or be stopped here.]').slice(-MAX_OUTPUT); }
  return saved;
}
export function listLocalTerminalSessions(rootId: string, limit = 30) {
  const rows = sqlite.prepare('SELECT * FROM local_terminal_sessions WHERE root_id=? ORDER BY started_at DESC LIMIT ?').all(rootId,Math.max(1,Math.min(100,Math.floor(limit)))) as any[];
  return rows.map(row => getLocalTerminalSession(row.id));
}
export function stopLocalTerminalSession(sessionId: string) {
  const entry = active.get(sessionId);
  if (!entry) return getLocalTerminalSession(sessionId);
  if (entry.snapshot.status !== 'running') return { ...entry.snapshot };
  entry.snapshot.status='stopped'; entry.snapshot.finishedAt=new Date().toISOString();
  try { entry.child.kill('SIGTERM'); } catch { /* Process may have exited concurrently. */ }
  persist(entry.snapshot); active.delete(sessionId);
  return { ...entry.snapshot, args:[...entry.snapshot.args] };
}
