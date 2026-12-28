import { execFileSync, spawn } from 'node:child_process';
import { constants, lstatSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { access, readFile, realpath } from 'node:fs/promises';
import { basename, delimiter, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { uptime } from 'node:os';
import { dbPath, sqlite } from '../db';
import { listApprovedFilesystemRoots } from './local-filesystem';
import { createToolApproval, finishToolApproval, getToolApproval } from '../approval-store';

export type LocalProcessRisk = 'low' | 'medium' | 'high';
export type LocalProcessStatus = 'running' | 'succeeded' | 'failed' | 'cancelled' | 'timed_out' | 'interrupted';
export type LocalProcessRequest = { rootId: string; cwd?: string; executable: string; args?: string[]; reason: string; timeoutMs?: number };
export type LocalProcessSnapshot = { processId: string; approvalId: string | null; rootId: string; cwd: string; executable: string; args: string[]; risk: LocalProcessRisk; status: LocalProcessStatus; pid: number | null; startedAt: string; finishedAt: string | null; exitCode: number | null; durationMs: number; timeoutAt: string; output: string; reason: string };
type SupervisorStatus = { exitCode: number | null; cancelled: boolean; timedOut: boolean; error?: string | null; finishedAt: string; interrupted?: boolean };
type ActiveProcess = { supervisorPid: number; childPid: number | null; processToken: string; logPath: string; statusPath: string; startedPath: string; startedMs: number; cancelRequested: boolean; timedOut: boolean; finalized: boolean; poll: ReturnType<typeof setInterval>; forceKill?: ReturnType<typeof setTimeout>; snapshot: LocalProcessSnapshot; onComplete?: (snapshot: LocalProcessSnapshot) => void };
const SUPERVISOR_SCRIPT = fileURLToPath(new URL('./local-process-supervisor.mjs', import.meta.url));
const PROCESS_RUNS_ROOT = join(dirname(dbPath), 'process-runs');
const activeProcesses = new Map<string, ActiveProcess>();
const MAX_OUTPUT = 24_000;
const DEFAULT_TIMEOUT_MS = 10 * 60_000;
const MAX_TIMEOUT_MS = 60 * 60_000;
function resolveHostBootId(): string {
  if (process.platform === 'darwin') {
    try {
      const value = execFileSync('/usr/sbin/sysctl', ['-n', 'kern.boottime'], { encoding: 'utf8', timeout: 3000 });
      const seconds = value.match(/sec = (\d+)/)?.[1];
      if (seconds) return 'darwin:' + seconds;
    } catch { /* Use the monotonic uptime fallback below. */ }
  }
  if (process.platform === 'linux') {
    try {
      const value = readFileSync('/proc/sys/kernel/random/boot_id', 'utf8').trim();
      if (value) return 'linux:' + value;
    } catch { /* Use the monotonic uptime fallback below. */ }
  }
  return process.platform + ':' + Math.floor((Date.now() - uptime() * 1000) / 1000);
}
const HOST_BOOT_ID = resolveHostBootId();

const allowedExecutables = new Set(['open','node','npm','npx','pnpm','yarn','git','python','python3','uv','pytest','ruff','ffmpeg','ffprobe','pdftotext','pdfinfo','soffice','pandoc','magick','convert','identify','sqlite3','rg','grep','find','sed','awk','cat','head','tail','ls','pwd','stat','file','du','df','which','wc','sort','uniq','tar','unzip','zip','mkdir','touch','cp','mv','rm','rmdir','curl','wget','ssh','scp','chmod','chown']);
const allowedMacApps = new Set(['Google Chrome','Safari','Firefox','Visual Studio Code','Xcode','Finder','Preview','Terminal','TextEdit','Activity Monitor','Notes','Calendar','Mail','Pages','Numbers','Keynote','Photos','Music']);
const readOnlyCommands = new Set(['open','rg','grep','find','sed','awk','cat','head','tail','ls','pwd','stat','file','du','df','which','wc','sort','uniq','tar','unzip','zip']);
const safeChildEnvironmentKeys = new Set([
  'PATH','HOME','USER','LOGNAME','TMPDIR','TMP','TEMP','LANG','TERM','COLORTERM','CI','NODE_ENV',
  'SYSTEMROOT','WINDIR','COMSPEC','PATHEXT','USERPROFILE','APPDATA','LOCALAPPDATA'
]);

function buildChildEnvironment(processToken: string) {
  return {
    MYCOMIND_PROCESS_TOKEN: processToken,
    ...Object.fromEntries(Object.entries(process.env).filter(([key, value]) =>
      value !== undefined && (safeChildEnvironmentKeys.has(key) || key.startsWith('LC_'))
    ))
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

export async function validateLocalProcessRequest(input: LocalProcessRequest) {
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

function isProcessArtifactPath(filePath: string | null | undefined) {
  if (!filePath) return false;
  const relativePath = relative(PROCESS_RUNS_ROOT, resolve(filePath));
  return Boolean(relativePath) && !relativePath.startsWith('..') && !isAbsolute(relativePath);
}

function readJsonFile<T>(filePath: string | null | undefined): T | null {
  if (!isProcessArtifactPath(filePath)) return null;
  try {
    const info = lstatSync(filePath!);
    if (!info.isFile() || info.isSymbolicLink()) return null;
    return JSON.parse(readFileSync(filePath!, 'utf8')) as T;
  } catch { return null; }
}

function readProcessOutput(filePath: string | null | undefined) {
  if (!isProcessArtifactPath(filePath)) return '';
  try {
    const info = lstatSync(filePath!);
    if (!info.isFile() || info.isSymbolicLink()) return '';
    return readFileSync(filePath!, 'utf8').slice(-MAX_OUTPUT);
  } catch { return ''; }
}

function cleanupRunArtifacts(logPath: string | null | undefined) {
  if (!isProcessArtifactPath(logPath)) return;
  const runDirectory = dirname(logPath!);
  try {
    const info = lstatSync(runDirectory);
    if (info.isDirectory() && !info.isSymbolicLink()) rmSync(runDirectory, { recursive: true, force: true });
  } catch { /* History and output remain persisted in SQLite. */ }
}

function signalOwnedGroup(pid: number | null, token: string, signal: NodeJS.Signals) {
  if (!pid || !isOwnedProcessGroup(pid, token)) return false;
  try { process.kill(-pid, signal); return true; } catch { return false; }
}

function finish(active: ActiveProcess, result: SupervisorStatus | { exitCode: number | null; cancelled?: boolean; timedOut?: boolean; error?: string | null; finishedAt?: string; interrupted?: boolean }) {
  if (active.finalized) return;
  active.finalized = true;
  clearInterval(active.poll);
  if (active.forceKill) clearTimeout(active.forceKill);
  active.snapshot.output = readProcessOutput(active.logPath) || active.snapshot.output;
  if (result.error && !active.snapshot.output.includes(result.error)) active.snapshot.output = (active.snapshot.output + '\n' + result.error).slice(-MAX_OUTPUT);
  active.snapshot.exitCode = result.exitCode;
  active.snapshot.finishedAt = result.finishedAt || new Date().toISOString();
  active.snapshot.durationMs = Math.max(0, Date.parse(active.snapshot.finishedAt) - active.startedMs);
  active.snapshot.status = result.interrupted ? 'interrupted' : result.cancelled || active.cancelRequested ? 'cancelled' : result.timedOut || active.timedOut ? 'timed_out' : result.exitCode === 0 ? 'succeeded' : 'failed';
  persist(active.snapshot);
  cleanupRunArtifacts(active.logPath);
  if (active.onComplete) active.onComplete({ ...active.snapshot, args: [...active.snapshot.args] });
  else if (active.snapshot.approvalId) {
    const approvalStatus = active.snapshot.status === 'succeeded' ? 'executed' : active.snapshot.status === 'cancelled' ? 'cancelled' : 'failed';
    finishToolApproval(active.snapshot.approvalId, approvalStatus, active.snapshot, ['failed','timed_out','interrupted'].includes(active.snapshot.status) ? active.snapshot.output : undefined);
  }
  activeProcesses.delete(active.snapshot.processId);
}

function refreshActive(active: ActiveProcess) {
  if (active.finalized) return;
  const output = readProcessOutput(active.logPath);
  if (output !== active.snapshot.output) {
    active.snapshot.output = output;
    persist(active.snapshot);
  }
  const result = readJsonFile<SupervisorStatus>(active.statusPath);
  if (result?.finishedAt) {
    finish(active, result);
    return;
  }
  if (!isPidAlive(active.supervisorPid)) {
    signalOwnedGroup(active.childPid, active.processToken, 'SIGTERM');
    const childPid = active.childPid;
    const token = active.processToken;
    const forceKill = setTimeout(() => signalOwnedGroup(childPid, token, 'SIGKILL'), 3000);
    forceKill.unref();
    finish(active, { exitCode: null, interrupted: true, error: 'The verified process supervisor exited without writing a completion record; the run was marked interrupted.' });
  }
}

function activateProcess(snapshot: LocalProcessSnapshot, metadata: { supervisorPid: number; childPid: number | null; processToken: string; logPath: string; statusPath: string; startedPath: string }, onComplete?: (snapshot: LocalProcessSnapshot) => void) {
  const active = {
    supervisorPid: metadata.supervisorPid,
    childPid: metadata.childPid,
    processToken: metadata.processToken,
    logPath: metadata.logPath,
    statusPath: metadata.statusPath,
    startedPath: metadata.startedPath,
    startedMs: Date.parse(snapshot.startedAt),
    cancelRequested: false,
    timedOut: false,
    finalized: false,
    poll: undefined as unknown as ReturnType<typeof setInterval>,
    snapshot,
    onComplete
  } satisfies ActiveProcess;
  active.poll = setInterval(() => refreshActive(active), 250);
  active.poll.unref();
  activeProcesses.set(snapshot.processId, active);
  refreshActive(active);
  return active;
}

async function waitForSupervisorStart(startedPath: string, statusPath: string, supervisorPid: number) {
  const deadline = Date.now() + 7000;
  while (Date.now() < deadline) {
    const started = readJsonFile<{ supervisorPid: number; childPid: number | null; startedAt: string }>(startedPath);
    if (started?.supervisorPid === supervisorPid && started.childPid) return started;
    if (readJsonFile<SupervisorStatus>(statusPath)?.finishedAt) {
      const startedBeforeExit = readJsonFile<{ supervisorPid: number; childPid: number | null; startedAt: string }>(startedPath);
      if (startedBeforeExit?.supervisorPid === supervisorPid) return startedBeforeExit;
    }
    try { process.kill(supervisorPid, 0); } catch { throw new Error('The native process supervisor exited before it could start the command.'); }
    await new Promise(resolveDelay => setTimeout(resolveDelay, 25));
  }
  throw new Error('Timed out waiting for the native process supervisor to start the command.');
}

async function verifySupervisorOwnershipOrCompletion(supervisorPid: number, processToken: string, statusPath: string) {
  // A very short child may finish while startValidated is still checking the
  // detached supervisor. Recheck its durable completion record before treating
  // a vanished PID as an ownership failure.
  const deadline = Date.now() + 1200;
  do {
    if (readJsonFile<SupervisorStatus>(statusPath)?.finishedAt) return true;
    if (isOwnedSupervisor(supervisorPid, processToken)) return true;
    if (readJsonFile<SupervisorStatus>(statusPath)?.finishedAt) return true;
    await new Promise(resolveDelay => setTimeout(resolveDelay, 25));
  } while (Date.now() < deadline);
  return false;
}

async function startValidated(input: Awaited<ReturnType<typeof validateLocalProcessRequest>>, options: { approvalId?: string; conversationId?: string; onComplete?: (snapshot: LocalProcessSnapshot) => void } = {}) {
  const processId = randomUUID();
  const startedMs = Date.now();
  const startedAt = new Date(startedMs).toISOString();
  const timeoutAt = new Date(startedMs + input.timeoutMs).toISOString();
  const processToken = randomUUID();
  const env = buildChildEnvironment(processToken);
  const runDirectory = join(PROCESS_RUNS_ROOT, processId);
  mkdirSync(runDirectory, { recursive: true, mode: 0o700 });
  const logPath = join(runDirectory, 'output.log');
  const statusPath = join(runDirectory, 'status.json');
  const startedPath = join(runDirectory, 'started.json');
  writeFileSync(logPath, '', { mode: 0o600 });
  const snapshot: LocalProcessSnapshot = { processId, approvalId: options.approvalId || null, rootId: input.rootId, cwd: input.cwd, executable: input.executable, args: [...input.args], risk: input.risk, status: 'running', pid: null, startedAt, finishedAt: null, exitCode: null, durationMs: 0, timeoutAt, output: '', reason: input.reason };
  sqlite.prepare(`INSERT INTO local_process_runs (id,approval_id,root_id,cwd,executable,args_json,risk,status,pid,started_at,timeout_at,output,reason,conversation_id,process_token,supervisor_pid,log_path,status_path,started_path,host_boot_id)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(processId, options.approvalId || null, input.rootId, input.cwd, input.executable, JSON.stringify(input.args), input.risk, 'running', null, startedAt, timeoutAt, '', input.reason, options.conversationId || null, processToken, null, logPath, statusPath, startedPath, HOST_BOOT_ID);
  let supervisorPid: number | null = null;
  try {
    const supervisor = spawn(process.execPath, [SUPERVISOR_SCRIPT, JSON.stringify({ executable: input.executable, args: input.args, cwd: input.cwd, timeoutMs: input.timeoutMs, logPath, statusPath, startedPath })], {
      cwd: input.cwd, env, detached: process.platform !== 'win32', shell: false, stdio: 'ignore', windowsHide: true
    });
    if (!supervisor.pid) throw new Error('The native process supervisor did not receive a PID.');
    supervisorPid = supervisor.pid;
    supervisor.unref();
    sqlite.prepare('UPDATE local_process_runs SET supervisor_pid=? WHERE id=?').run(supervisorPid, processId);
    const started = await waitForSupervisorStart(startedPath, statusPath, supervisorPid);
    if (!await verifySupervisorOwnershipOrCompletion(supervisorPid, processToken, statusPath)) throw new Error('The native process supervisor identity could not be verified.');
    snapshot.pid = started.childPid;
    sqlite.prepare('UPDATE local_process_runs SET pid=?,supervisor_pid=? WHERE id=?').run(snapshot.pid, supervisorPid, processId);
    const active = activateProcess(snapshot, { supervisorPid, childPid: snapshot.pid, processToken, logPath, statusPath, startedPath }, options.onComplete);
    return { ...active.snapshot, args: [...active.snapshot.args] };
  } catch (error) {
    if (supervisorPid && isOwnedSupervisor(supervisorPid, processToken)) {
      try { process.kill(supervisorPid, 'SIGTERM'); } catch { /* Supervisor exited during startup. */ }
    }
    const message = error instanceof Error ? error.message : 'The native process supervisor failed to start.';
    snapshot.status = 'failed';
    snapshot.finishedAt = new Date().toISOString();
    snapshot.durationMs = Date.now() - startedMs;
    snapshot.output = (readProcessOutput(logPath) + '\n' + message).slice(-MAX_OUTPUT);
    persist(snapshot);
    cleanupRunArtifacts(logPath);
    throw new Error(message);
  }
}

export async function startLocalProcess(input: LocalProcessRequest, options: { approvalId?: string; onComplete?: (snapshot: LocalProcessSnapshot) => void } = {}) {
  const validated = await validateLocalProcessRequest(input);
  return startValidated(validated, options);
}

export async function requestLocalProcessStart(input: LocalProcessRequest, context: { conversationId?: string; projectId?: string } = {}) {
  const validated = await validateLocalProcessRequest(input);
  if (validated.risk === 'high') {
    const approval = createToolApproval({ toolName: 'mycomind_local_process_start', risk: 'high', description: `Run ${basename(validated.executable)} ${validated.args.join(' ')}`.slice(0, 1000), reason: validated.reason, args: { ...input, executable: validated.executable, cwd: validated.cwd }, conversationId: context.conversationId, projectId: context.projectId });
    return { status: 'approval_required', approvalId: approval.id, risk: validated.risk, message: 'No process has started. Review and approve this exact command in MycoMind Approvals.' };
  }
  return startValidated(validated, { conversationId: context.conversationId });
}

export async function startApprovedLocalProcess(input: LocalProcessRequest, approvalId: string, onComplete: (snapshot: LocalProcessSnapshot) => void) {
  const approval = getToolApproval(approvalId);
  if (!approval || approval.tool_name !== 'mycomind_local_process_start' || approval.status !== 'executing') throw new Error('The local process approval is not in its execution state.');
  const validated = await validateLocalProcessRequest(input);
  if (validated.risk !== 'high') throw new Error('The approved command risk changed; request a new approval.');
  return startValidated(validated, { approvalId, conversationId: approval.conversation_id || undefined, onComplete });
}

function rowToSnapshot(row: any): LocalProcessSnapshot {
  return { processId: row.id, approvalId: row.approval_id || null, rootId: row.root_id, cwd: row.cwd, executable: row.executable, args: JSON.parse(row.args_json), risk: row.risk, status: row.status, pid: row.pid, startedAt: row.started_at, finishedAt: row.finished_at, exitCode: row.exit_code, durationMs: row.duration_ms || Math.max(0, Date.now() - Date.parse(row.started_at)), timeoutAt: row.timeout_at, output: row.output || '', reason: row.reason };
}

export function getLocalProcessStatus(processId: string): LocalProcessSnapshot | null {
  let row = sqlite.prepare('SELECT * FROM local_process_runs WHERE id=?').get(processId) as any;
  if (!row) return null;
  if (row.status === 'running' && !activeProcesses.has(processId)) {
    recoverInterruptedLocalProcesses();
    row = sqlite.prepare('SELECT * FROM local_process_runs WHERE id=?').get(processId) as any;
  }
  const active = activeProcesses.get(processId);
  if (active) {
    refreshActive(active);
    return { ...active.snapshot, args: [...active.snapshot.args], durationMs: Math.max(0, Date.now() - active.startedMs) };
  }
  return rowToSnapshot(row);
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
  let active = activeProcesses.get(processId);
  if (!active) {
    getLocalProcessStatus(processId);
    active = activeProcesses.get(processId);
  }
  if (!active) return getLocalProcessStatus(processId);
  if (active.snapshot.status !== 'running') return { ...active.snapshot };
  active.cancelRequested = true;
  if (isOwnedSupervisor(active.supervisorPid, active.processToken)) {
    try { process.kill(active.supervisorPid, 'SIGTERM'); } catch { signalOwnedGroup(active.childPid, active.processToken, 'SIGTERM'); }
  } else {
    signalOwnedGroup(active.childPid, active.processToken, 'SIGTERM');
  }
  active.forceKill = setTimeout(() => {
    if (isOwnedSupervisor(active.supervisorPid, active.processToken)) {
      try { process.kill(active.supervisorPid, 'SIGKILL'); } catch { /* Supervisor exited. */ }
    }
    signalOwnedGroup(active.childPid, active.processToken, 'SIGKILL');
  }, 5000);
  active.forceKill.unref();
  return { ...active.snapshot };
}

function isPidAlive(pid: number) {
  try { process.kill(pid, 0); return true; } catch { return false; }
}

function isOwnedSupervisor(pid: number, token: string) {
  if (!Number.isInteger(pid) || pid <= 0 || !token || process.platform === 'win32') return false;
  try {
    const group = execFileSync('ps', ['-o', 'pgid=', '-p', String(pid)], { encoding: 'utf8', timeout: 1000 }).trim();
    if (Number(group) !== pid) return false;
    const command = execFileSync('ps', ['-o', 'command=', '-p', String(pid)], { encoding: 'utf8', timeout: 1000 });
    if (!command.includes(SUPERVISOR_SCRIPT)) return false;
    const environment = execFileSync('ps', ['eww', '-p', String(pid)], { encoding: 'utf8', timeout: 1000 });
    return environment.includes(`MYCOMIND_PROCESS_TOKEN=${token}`);
  } catch { return false; }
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

function applySupervisorResult(snapshot: LocalProcessSnapshot, result: SupervisorStatus) {
  snapshot.exitCode = result.exitCode;
  snapshot.finishedAt = result.finishedAt || new Date().toISOString();
  snapshot.durationMs = Math.max(0, Date.parse(snapshot.finishedAt) - Date.parse(snapshot.startedAt));
  snapshot.status = result.cancelled ? 'cancelled' : result.timedOut ? 'timed_out' : result.exitCode === 0 ? 'succeeded' : 'failed';
  snapshot.output = readProcessOutput((sqlite.prepare('SELECT log_path FROM local_process_runs WHERE id=?').get(snapshot.processId) as { log_path?: string } | undefined)?.log_path) || snapshot.output;
  persist(snapshot);
  cleanupRunArtifacts((sqlite.prepare('SELECT log_path FROM local_process_runs WHERE id=?').get(snapshot.processId) as { log_path?: string } | undefined)?.log_path);
  if (snapshot.approvalId) {
    const approvalStatus = snapshot.status === 'succeeded' ? 'executed' : snapshot.status === 'cancelled' ? 'cancelled' : 'failed';
    finishToolApproval(snapshot.approvalId, approvalStatus, snapshot, ['failed','timed_out'].includes(snapshot.status) ? snapshot.output : undefined);
  }
}

export function recoverInterruptedLocalProcesses(): number {
  const rows = sqlite.prepare("SELECT * FROM local_process_runs WHERE status='running'").all() as any[];
  let recovered = 0;
  for (const row of rows) {
    if (activeProcesses.has(row.id)) continue;
    if (row.host_boot_id && row.host_boot_id !== HOST_BOOT_ID) {
      const snapshot = rowToSnapshot(row);
      snapshot.pid = null;
      snapshot.status = 'interrupted';
      snapshot.finishedAt = new Date().toISOString();
      snapshot.durationMs = Math.max(0, Date.now() - Date.parse(row.started_at));
      snapshot.output = (readProcessOutput(row.log_path) || snapshot.output) + '\n' + 'The host rebooted while this process was running. Its old process IDs were not signaled because they may have been reused.';
      persist(snapshot);
      cleanupRunArtifacts(row.log_path);
      if (row.approval_id) finishToolApproval(row.approval_id, 'failed', snapshot, 'Host reboot interrupted the operation; it was not resumed.');
      recovered += 1;
      continue;
    }
    const token = row.process_token || '';
    const started = readJsonFile<{ supervisorPid: number; childPid: number | null; startedAt: string }>(row.started_path);
    const supervisorPid = row.supervisor_pid || started?.supervisorPid || null;
    const childPid = row.pid || started?.childPid || null;
    const result = readJsonFile<SupervisorStatus>(row.status_path);
    if (result?.finishedAt) {
      const snapshot = rowToSnapshot(row);
      snapshot.pid = childPid;
      applySupervisorResult(snapshot, result);
      recovered += 1;
      continue;
    }
    if (supervisorPid && token && isOwnedSupervisor(supervisorPid, token)) {
      const snapshot = rowToSnapshot(row);
      snapshot.pid = childPid;
      snapshot.output = readProcessOutput(row.log_path) || snapshot.output;
      sqlite.prepare('UPDATE local_process_runs SET pid=?,supervisor_pid=?,output=? WHERE id=?').run(childPid, supervisorPid, snapshot.output, row.id);
      activateProcess(snapshot, {
        supervisorPid, childPid, processToken: token,
        logPath: row.log_path, statusPath: row.status_path, startedPath: row.started_path
      });
      recovered += 1;
      continue;
    }
    const childTerminationRequested = childPid ? signalOwnedGroup(childPid, token, 'SIGTERM') : false;
    if (childTerminationRequested) {
      const pid = childPid!;
      const processToken = token;
      const forceKill = setTimeout(() => signalOwnedGroup(pid, processToken, 'SIGKILL'), 3000);
      forceKill.unref();
    }
    const message = childTerminationRequested
      ? 'MycoMind restarted but the durable supervisor was lost; the verified command process group received SIGTERM and will be force-stopped if still identifiable.'
      : token
        ? 'MycoMind restarted; no matching owned supervisor or command process remained, so the run was marked interrupted.'
        : 'MycoMind restarted; this older process has no ownership token, so it was marked interrupted without signaling an unverified PID.';
    const snapshot = rowToSnapshot(row);
    snapshot.pid = childPid;
    snapshot.status = 'interrupted';
    snapshot.finishedAt = new Date().toISOString();
    snapshot.durationMs = Math.max(0, Date.now() - Date.parse(row.started_at));
    snapshot.output = (readProcessOutput(row.log_path) || snapshot.output) + '\n' + message;
    persist(snapshot);
    cleanupRunArtifacts(row.log_path);
    if (row.approval_id) finishToolApproval(row.approval_id, 'failed', snapshot, message);
    recovered += 1;
  }
  return recovered;
}

export function classifyLocalProcessRequest(input: { executable: string; args?: string[] }) {
  return classifyLocalCommandRisk(input.executable, input.args || []);
}
