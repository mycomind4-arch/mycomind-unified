import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { constants } from 'node:fs';
import { access, readFile, realpath } from 'node:fs/promises';
import { basename, delimiter, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { randomUUID } from 'node:crypto';
import { sqlite } from '../db';
import { listApprovedFilesystemRoots } from './local-filesystem';
import { createToolApproval, finishToolApproval, getToolApproval } from '../approval-store';

export type LocalProcessRisk = 'low' | 'medium' | 'high';
export type LocalProcessStatus = 'running' | 'succeeded' | 'failed' | 'cancelled' | 'timed_out' | 'interrupted';
export type LocalProcessRequest = { rootId: string; cwd?: string; executable: string; args?: string[]; reason: string; timeoutMs?: number };
export type LocalProcessSnapshot = { processId: string; approvalId: string | null; rootId: string; cwd: string; executable: string; args: string[]; risk: LocalProcessRisk; status: LocalProcessStatus; pid: number | null; startedAt: string; finishedAt: string | null; exitCode: number | null; durationMs: number; timeoutAt: string; output: string; reason: string };
type ActiveProcess = { child: ChildProcess; startedMs: number; cancelRequested: boolean; timedOut: boolean; finalized: boolean; timeout: ReturnType<typeof setTimeout>; forceKill?: ReturnType<typeof setTimeout>; snapshot: LocalProcessSnapshot; onComplete?: (snapshot: LocalProcessSnapshot) => void };
const activeProcesses = new Map<string, ActiveProcess>();
const MAX_OUTPUT = 24_000;
const DEFAULT_TIMEOUT_MS = 10 * 60_000;
const MAX_TIMEOUT_MS = 60 * 60_000;
const allowedExecutables = new Set(['open','node','npm','npx','pnpm','yarn','git','python','python3','uv','pytest','ruff','ffmpeg','ffprobe','pdftotext','pdfinfo','soffice','pandoc','magick','convert','identify','sqlite3','rg','grep','find','sed','awk','cat','head','tail','ls','pwd','stat','file','du','df','which','wc','sort','uniq','tar','unzip','zip','mkdir','touch','cp','mv','rm','rmdir','curl','wget','ssh','scp','chmod','chown']);
const allowedMacApps = new Set(['Google Chrome','Safari','Firefox','Visual Studio Code','Xcode','Finder','Preview','Terminal','TextEdit','Activity Monitor','Notes','Calendar','Mail','Pages','Numbers','Keynote','Photos','Music']);
const readOnlyCommands = new Set(['open','rg','grep','find','sed','awk','cat','head','tail','ls','pwd','stat','file','du','df','which','wc','sort','uniq','tar','unzip','zip']);
const safeChildEnvironmentKeys = new Set([
  'PATH','HOME','USER','LOGNAME','TMPDIR','TMP','TEMP','LANG','TERM','COLORTERM','CI','NODE_ENV',
  'SYSTEMROOT','WINDIR','COMSPEC','PATHEXT','USERPROFILE','APPDATA','LOCALAPPDATA'
]);

function buildChildEnvironment(processToken: string) {
  return {
    ...Object.fromEntries(Object.entries(process.env).filter(([key, value]) =>
      value !== undefined && (safeChildEnvironmentKeys.has(key) || key.startsWith('LC_'))
    )),
    MYCOMIND_PROCESS_TOKEN: processToken
  };
}

function isInside(root: string, candidate: string) {
  const rel = relative(root, candidate);
  return rel === '' || (rel !== '..' && !rel.startsWith('..' + sep) && !isAbsolute(rel));
}

export function classifyLocalCommandRisk(executable: string, args: readonly string[]): LocalProcessRisk {
  const command = basename(executable).toLowerCase();
  const values = args.map(value => String(value).toLowerCase());
  const joined = values.join(' ');
  if (['rm','rmdir','curl','wget','ssh','scp','chmod','chown'].includes(command)) return 'high';
  if (command === 'git' && /^(push|reset|clean|rebase|remote|tag|pull|fetch|clone|submodule)$/.test(values[0] || '')) return 'high';
  if (command === 'git' && values[0] === 'checkout' && values.includes('--')) return 'high';
  if (command === 'npm' && /^(publish|unpublish|deprecate|install|ci|exec)$/.test(values[0] || '')) return 'high';
  if (command === 'node' && values.some(value => value === '-e' || value === '--eval')) return 'high';
  if ((command === 'python' || command === 'python3') && values.some(value => value === '-c' || value === '--command')) return 'high';
  if (command === 'git' && /^(add|commit|merge|pull|fetch)$/.test(values[0] || '')) return 'medium';
  if (command === 'npm' && /^(install|ci|run|test|build|start|dev)$/.test(values[0] || '')) return 'medium';
  if (command === 'npx' || command === 'pnpm' || command === 'yarn' || command === 'uv') return 'high';
  if ((command === 'python' || command === 'python3') && values[0] === '-m' && values[1] === 'pip') return 'high';
  if (['mkdir','touch','cp','mv'].includes(command)) return 'medium';
  if (['node','python','python3','uv','pytest','ruff','ffmpeg','ffprobe','pdftotext','pdfinfo','soffice','pandoc','magick','convert','identify','sqlite3'].includes(command)) return 'medium';
  if (readOnlyCommands.has(command)) return 'low';
  return joined ? 'medium' : 'low';
}

async function resolveExecutable(input: string, root: string): Promise<string> {
  if (typeof input !== 'string' || !input.trim() || input.includes('\0')) throw new Error('Choose an executable name.');
  const name = basename(input.trim());
  if (!allowedExecutables.has(name)) throw new Error(`Executable "${name}" is not in MycoMind's approved local command catalog.`);
  const pathDirs = (process.env.PATH || '').split(delimiter).filter(Boolean).map(item => resolve(item));
  if (input.includes('/') || input.includes('\\') || isAbsolute(input)) {
    const candidate = resolve(input);
    const permitted = isInside(root, candidate) || pathDirs.some(dir => isInside(dir, candidate));
    if (!permitted) throw new Error('Executable paths must be inside the approved workspace or an existing PATH directory.');
    await access(candidate, constants.X_OK);
    return candidate;
  }
  for (const directory of pathDirs) {
    const candidate = join(directory, input.trim());
    try { await access(candidate, constants.X_OK); return candidate; } catch { /* Continue through PATH. */ }
  }
  throw new Error(`Executable "${name}" was not found in PATH.`);
}

async function validateRequest(input: LocalProcessRequest) {
  const reason = String(input.reason || '').trim();
  if (reason.length < 12 || reason.length > 1000) throw new Error('Explain why this local process is needed in 12–1000 characters.');
  const root = listApprovedFilesystemRoots().find(item => item.id === input.rootId);
  if (!root || root.access !== 'read-write') throw new Error('Local process execution requires an owner-approved read-write filesystem root.');
  const rootPath = await realpath(root.path);
  const cwdCandidate = resolve(rootPath, String(input.cwd || '.'));
  const cwd = await realpath(cwdCandidate);
  if (!isInside(rootPath, cwd)) throw new Error('The process working directory resolves outside the approved filesystem root.');
  const executable = await resolveExecutable(input.executable, rootPath);
  const args = input.args ?? [];
  if (!Array.isArray(args) || args.length > 100 || args.some(value => typeof value !== 'string' || value.length > 4096 || value.includes('\0'))) throw new Error('Arguments must be an array of at most 100 strings, each no longer than 4096 characters.');
  const command = basename(executable).toLowerCase();
  if ((command === 'node' || command === 'python' || command === 'python3') && args.some(value => ['-e','--eval','-c','--command'].includes(value))) throw new Error('Inline code execution is blocked. Create a script inside the approved workspace and execute that file instead.');
  if (command === 'npm' && args.some(value => ['--global','-g','--prefix'].includes(value))) throw new Error('Global npm installs and external prefixes are not supported by the scoped process runner.');
  if (command === 'node' || command === 'python' || command === 'python3') {
    const first = args[0];
    if (!first) throw new Error('Interactive interpreter sessions are not supported; provide a script or a supported module.');
    if (first === '-m') {
      const moduleName = args[1] || '';
      if (!['pytest','unittest','http.server','json.tool','compileall','pip'].includes(moduleName)) throw new Error('Python module execution is limited to approved development modules.');
    } else if (!first.startsWith('-') && !['--version','-V'].includes(first)) {
      const scriptPath = await realpath(resolve(cwd, first));
      if (!isInside(rootPath, scriptPath)) throw new Error('Script files must resolve inside the approved filesystem root.');
    }
  }
  if (command === 'git' && args.some(value => value === '-C' || value.startsWith('--git-dir') || value.startsWith('--work-tree'))) throw new Error('Git directory overrides are blocked; the process working directory is the approved repository scope.');
  if (command === 'open') {
    if (process.platform !== 'darwin') throw new Error('The open -a application launcher is available only on macOS.');
    if (args.length !== 2 || args[0] !== '-a' || !allowedMacApps.has(args[1])) throw new Error('Application launch is limited to the approved macOS app list using exactly: open -a <app name>.');
  }
  if (command === 'npm' && args[0] === 'run') {
    const packagePath = resolve(cwd, 'package.json');
    const packageJson = JSON.parse(await readFile(packagePath, 'utf8')) as { scripts?: Record<string, string> };
    if (!args[1] || !packageJson.scripts?.[args[1]]) throw new Error('npm run is limited to scripts declared in the working directory package.json.');
  }
  if (['rm','rmdir','chmod','chown','cp','mv','mkdir','touch'].includes(command)) {
    const pathArgs = args.filter(value => value && !value.startsWith('-'));
    for (const value of pathArgs) {
      const candidate = resolve(cwd, value);
      if (!isInside(rootPath, candidate)) throw new Error('File-operation arguments must remain inside the approved filesystem root.');
    }
  }
  const timeoutMs = Math.max(1000, Math.min(Number.isFinite(input.timeoutMs) ? Math.floor(input.timeoutMs!) : DEFAULT_TIMEOUT_MS, MAX_TIMEOUT_MS));
  const risk = classifyLocalCommandRisk(executable, args);
  return { rootId: root.id, rootPath, cwd, executable, args, reason, timeoutMs, risk };
}

function persist(snapshot: LocalProcessSnapshot) {
  sqlite.prepare(`UPDATE local_process_runs SET status=?,finished_at=?,exit_code=?,pid=?,output=?,timeout_at=?,duration_ms=? WHERE id=?`)
    .run(snapshot.status, snapshot.finishedAt, snapshot.exitCode, snapshot.pid, snapshot.output, snapshot.timeoutAt, snapshot.durationMs, snapshot.processId);
}

function signalProcess(child: ChildProcess, signal: NodeJS.Signals) {
  try { if (process.platform !== 'win32' && child.pid) process.kill(-child.pid, signal); else child.kill(signal); }
  catch { try { child.kill(signal); } catch { /* Already exited. */ } }
}

function finish(active: ActiveProcess, exitCode: number | null, errorText = '') {
  if (active.finalized) return;
  active.finalized = true;
  clearTimeout(active.timeout);
  if (active.forceKill) clearTimeout(active.forceKill);
  if (errorText) active.snapshot.output = (active.snapshot.output + '\n' + errorText).slice(-MAX_OUTPUT);
  active.snapshot.exitCode = exitCode;
  active.snapshot.finishedAt = new Date().toISOString();
  active.snapshot.durationMs = Date.now() - active.startedMs;
  active.snapshot.status = active.cancelRequested ? 'cancelled' : active.timedOut ? 'timed_out' : exitCode === 0 ? 'succeeded' : 'failed';
  persist(active.snapshot);
  active.onComplete?.({ ...active.snapshot, args: [...active.snapshot.args] });
  activeProcesses.delete(active.snapshot.processId);
}

async function startValidated(input: Awaited<ReturnType<typeof validateRequest>>, options: { approvalId?: string; conversationId?: string; onComplete?: (snapshot: LocalProcessSnapshot) => void } = {}) {
  const processId = randomUUID();
  const startedMs = Date.now();
  const startedAt = new Date(startedMs).toISOString();
  const timeoutAt = new Date(startedMs + input.timeoutMs).toISOString();
  const processToken = randomUUID();
  const env = buildChildEnvironment(processToken);
  const child = spawn(input.executable, input.args, { cwd: input.cwd, env, detached: process.platform !== 'win32', shell: false, stdio: ['ignore','pipe','pipe'], windowsHide: true });
  const snapshot: LocalProcessSnapshot = { processId, approvalId: options.approvalId || null, rootId: input.rootId, cwd: input.cwd, executable: input.executable, args: [...input.args], risk: input.risk, status: 'running', pid: child.pid || null, startedAt, finishedAt: null, exitCode: null, durationMs: 0, timeoutAt, output: '', reason: input.reason };
  sqlite.prepare(`INSERT INTO local_process_runs (id,approval_id,root_id,cwd,executable,args_json,risk,status,pid,started_at,timeout_at,output,reason,conversation_id,process_token)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(processId, options.approvalId || null, input.rootId, input.cwd, input.executable, JSON.stringify(input.args), input.risk, 'running', child.pid || null, startedAt, timeoutAt, '', input.reason, options.conversationId || null, processToken);
  const active: ActiveProcess = { child, startedMs, cancelRequested: false, timedOut: false, finalized: false, timeout: setTimeout(() => { active.timedOut = true; signalProcess(child, 'SIGTERM'); active.forceKill = setTimeout(() => signalProcess(child, 'SIGKILL'), 3000); }, input.timeoutMs), snapshot, onComplete: options.onComplete };
  activeProcesses.set(processId, active);
  const append = (chunk: Buffer | string) => {
    snapshot.output = (snapshot.output + String(chunk)).slice(-MAX_OUTPUT);
    persist(snapshot);
  };
  child.stdout?.on('data', append);
  child.stderr?.on('data', append);
  child.once('error', error => finish(active, null, error.message));
  child.once('close', code => finish(active, code));
  return { ...snapshot, args: [...snapshot.args] };
}

export async function startLocalProcess(input: LocalProcessRequest, options: { approvalId?: string; onComplete?: (snapshot: LocalProcessSnapshot) => void } = {}) {
  const validated = await validateRequest(input);
  return startValidated(validated, options);
}

export async function requestLocalProcessStart(input: LocalProcessRequest, context: { conversationId?: string; projectId?: string } = {}) {
  const validated = await validateRequest(input);
  if (validated.risk === 'high') {
    const approval = createToolApproval({ toolName: 'mycomind_local_process_start', risk: 'high', description: `Run ${basename(validated.executable)} ${validated.args.join(' ')}`.slice(0, 1000), reason: validated.reason, args: { ...input, executable: validated.executable, cwd: validated.cwd }, conversationId: context.conversationId, projectId: context.projectId });
    return { status: 'approval_required', approvalId: approval.id, risk: validated.risk, message: 'No process has started. Review and approve this exact command in MycoMind Approvals.' };
  }
  return startValidated(validated, { conversationId: context.conversationId });
}

export async function startApprovedLocalProcess(input: LocalProcessRequest, approvalId: string, onComplete: (snapshot: LocalProcessSnapshot) => void) {
  const approval = getToolApproval(approvalId);
  if (!approval || approval.tool_name !== 'mycomind_local_process_start' || approval.status !== 'executing') throw new Error('The local process approval is not in its execution state.');
  const validated = await validateRequest(input);
  if (validated.risk !== 'high') throw new Error('The approved command risk changed; request a new approval.');
  return startValidated(validated, { approvalId, conversationId: approval.conversation_id || undefined, onComplete });
}

function rowToSnapshot(row: any): LocalProcessSnapshot {
  return { processId: row.id, approvalId: row.approval_id || null, rootId: row.root_id, cwd: row.cwd, executable: row.executable, args: JSON.parse(row.args_json), risk: row.risk, status: row.status, pid: row.pid, startedAt: row.started_at, finishedAt: row.finished_at, exitCode: row.exit_code, durationMs: row.duration_ms || Math.max(0, Date.now() - Date.parse(row.started_at)), timeoutAt: row.timeout_at, output: row.output || '', reason: row.reason };
}

export function getLocalProcessStatus(processId: string): LocalProcessSnapshot | null {
  const row = sqlite.prepare('SELECT * FROM local_process_runs WHERE id=?').get(processId) as any;
  if (!row) return null;
  if (row.status === 'running' && !activeProcesses.has(processId)) {
    sqlite.prepare("UPDATE local_process_runs SET status='interrupted',finished_at=?,duration_ms=? WHERE id=? AND status='running'").run(new Date().toISOString(), Math.max(0, Date.now() - Date.parse(row.started_at)), processId);
    const interrupted = rowToSnapshot(sqlite.prepare('SELECT * FROM local_process_runs WHERE id=?').get(processId));
    if (interrupted.approvalId) finishToolApproval(interrupted.approvalId, 'failed', interrupted, 'Local process control was lost after the MycoMind server restarted; the run is marked interrupted.');
    return interrupted;
  }
  const snapshot = rowToSnapshot(row);
  const active = activeProcesses.get(processId);
  if (active) snapshot.durationMs = Date.now() - active.startedMs;
  return snapshot;
}

export function getLocalProcessByApprovalId(approvalId: string): LocalProcessSnapshot | null {
  const row = sqlite.prepare('SELECT id FROM local_process_runs WHERE approval_id=? ORDER BY started_at DESC LIMIT 1').get(approvalId) as { id: string } | undefined;
  return row ? getLocalProcessStatus(row.id) : null;
}

export function listLocalProcesses(rootId: string, limit = 30) {
  const rows = sqlite.prepare('SELECT id FROM local_process_runs WHERE root_id=? ORDER BY started_at DESC LIMIT ?').all(rootId, Math.max(1, Math.min(100, Math.floor(limit)))) as Array<{ id: string }>;
  return rows.map(row => getLocalProcessStatus(row.id)).filter((item): item is LocalProcessSnapshot => Boolean(item));
}

export function stopLocalProcess(processId: string): LocalProcessSnapshot | null {
  const active = activeProcesses.get(processId);
  if (!active) return getLocalProcessStatus(processId);
  if (active.snapshot.status !== 'running') return { ...active.snapshot };
  active.cancelRequested = true;
  active.snapshot.output = (active.snapshot.output + '\nCancellation requested; stopping the process tree.').slice(-MAX_OUTPUT);
  persist(active.snapshot);
  signalProcess(active.child, 'SIGTERM');
  active.forceKill = setTimeout(() => signalProcess(active.child, 'SIGKILL'), 3000);
  return { ...active.snapshot };
}

function isOwnedProcessGroup(pid: number, token: string): boolean {
  if (!Number.isInteger(pid) || pid <= 0 || !token || process.platform === 'win32') return false;
  try {
    const group = execFileSync('ps', ['-o', 'pgid=', '-p', String(pid)], { encoding: 'utf8', timeout: 1000 }).trim();
    if (Number(group) !== pid) return false;
    const details = execFileSync('ps', ['eww', '-p', String(pid)], { encoding: 'utf8', timeout: 1000 });
    return details.includes(`MYCOMIND_PROCESS_TOKEN=${token}`);
  } catch {
    return false;
  }
}

export function recoverInterruptedLocalProcesses(): number {
  const rows = sqlite.prepare("SELECT id,pid,process_token,started_at,approval_id FROM local_process_runs WHERE status='running'").all() as Array<{ id: string; pid: number | null; process_token: string | null; started_at: string; approval_id: string | null }>;
  let recovered = 0;
  for (const row of rows) {
    if (activeProcesses.has(row.id)) continue;
    let terminationRequested = false;
    if (row.pid && row.process_token && isOwnedProcessGroup(row.pid, row.process_token)) {
      try {
        process.kill(-row.pid, 'SIGTERM');
        terminationRequested = true;
        const pid = row.pid;
        const token = row.process_token;
        const forceKill = setTimeout(() => {
          if (isOwnedProcessGroup(pid, token)) {
            try { process.kill(-pid, 'SIGKILL'); } catch { /* Process exited between identity check and signal. */ }
          }
        }, 3000);
        forceKill.unref();
      } catch { /* The process exited between identity check and signal. */ }
    }
    const message = terminationRequested
      ? 'MycoMind restarted; the verified orphaned process group received SIGTERM and will be force-stopped if it remains identifiable.'
      : row.process_token
        ? 'MycoMind restarted; no matching owned process group remained, so the run was marked interrupted.'
        : 'MycoMind restarted; this older process has no ownership token, so it was marked interrupted without signaling an unverified PID.';
    sqlite.prepare("UPDATE local_process_runs SET status='interrupted',finished_at=?,duration_ms=?,output=substr(output || char(10) || ?,-24000) WHERE id=? AND status='running'")
      .run(new Date().toISOString(), Math.max(0, Date.now() - Date.parse(row.started_at)), message, row.id);
    const interrupted = getLocalProcessStatus(row.id);
    if (row.approval_id && interrupted) finishToolApproval(row.approval_id, 'failed', interrupted, message);
    recovered += 1;
  }
  return recovered;
}

export function classifyLocalProcessRequest(input: { executable: string; args?: string[] }) {
  return classifyLocalCommandRisk(input.executable, input.args || []);
}
