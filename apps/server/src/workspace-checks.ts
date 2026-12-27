import { spawn, type ChildProcess } from 'node:child_process';
import { access, realpath } from 'node:fs/promises';
import { isAbsolute, relative, resolve, sep } from 'node:path';
import { listApprovedFilesystemRoots } from './providers/local-filesystem';

export type WorkspaceCheck = 'typecheck' | 'agent-tests' | 'full-tests' | 'production-build' | 'tool-acceptance' | 'component-acceptance';
type WorkspaceCheckPlan = { check: WorkspaceCheck; label: string; runner: 'node'|'npm'; command: string; scriptPath: string|null; args: string[]; timeoutMs: number };
export type WorkspaceCheckResult = { check: WorkspaceCheck; status: 'passed'|'failed'|'cancelled'; exitCode: number|null; durationMs: number; output: string };
export type WorkspaceCheckProcess = { approvalId: string; check: WorkspaceCheck; status: 'running'|'passed'|'failed'|'cancelled'; startedAt: string; durationMs: number; exitCode: number|null; output: string };
type ActiveProcess = { snapshot: WorkspaceCheckProcess; child: ChildProcess; startedMs: number; cancelRequested: boolean; timedOut: boolean; finalized: boolean; timeout: ReturnType<typeof setTimeout>; onComplete?: (result: WorkspaceCheckResult) => void; forceKill?: ReturnType<typeof setTimeout> };
const processes = new Map<string, ActiveProcess>();
const MAX_OUTPUT = 24_000;

/** Resolve the active self-repository; cwd is the safe default because checks still require an exact read-write root grant. */
export function resolveSelfWorkspaceRoot() {
  return process.env.MYCOMIND_SELF_WORKSPACE?.trim() || process.cwd();
}

export function getWorkspaceCheckPlan(check: string, workspaceRoot: string): WorkspaceCheckPlan {
  const node = (label: string, script: string, args: string[], timeoutMs = 180_000) => ({ label, runner: 'node' as const, command: process.execPath, scriptPath: resolve(workspaceRoot, script), args, timeoutMs });
  const plans: Record<WorkspaceCheck, Omit<WorkspaceCheckPlan, 'check'>> = {
    typecheck: node('TypeScript typecheck', 'node_modules/typescript/bin/tsc', ['--noEmit']),
    'agent-tests': node('focused agent and MCP integration tests', 'node_modules/vitest/vitest.mjs', ['run','--reporter=dot','apps/server/src/agents/antigravity.test.ts','apps/server/src/agents/provider-router.test.ts','apps/server/src/agents/chat-and-run-routing.test.ts','apps/server/src/plugin-manager.test.ts']),
    'full-tests': node('full automated test suite', 'node_modules/vitest/vitest.mjs', ['run','--reporter=dot'], 600_000),
    'tool-acceptance': node('original tool acceptance checks', 'scripts/original-tools-acceptance.mjs', [], 300_000),
    'component-acceptance': node('component composition acceptance checks', 'scripts/component-composition-acceptance.mjs', [], 300_000),
    'production-build': { label: 'production application build', runner: 'npm', command: 'npm', scriptPath: null, args: ['run','build'], timeoutMs: 600_000 }
  };
  if (!Object.prototype.hasOwnProperty.call(plans, check)) throw new Error('Choose one of the supported fixed checks: typecheck, agent-tests, full-tests, production-build, tool-acceptance, or component-acceptance.');
  return { check: check as WorkspaceCheck, ...plans[check as WorkspaceCheck] };
}
function isInside(root: string, candidate: string) { const rel = relative(root, candidate); return rel === '' || (rel !== '..' && !rel.startsWith('..' + sep) && !isAbsolute(rel)); }
async function prepareCheck(check: string) {
  const selfRoot = await realpath(resolveSelfWorkspaceRoot());
  const approved = listApprovedFilesystemRoots().some(root => root.path === selfRoot && root.access === 'read-write');
  if (!approved) throw new Error('Workspace checks require explicit read-write approval for the exact MycoMind source repository.');
  const plan = getWorkspaceCheckPlan(check, selfRoot);
  if (plan.runner === 'node') {
    if (!plan.scriptPath) throw new Error('The selected Node verification script is not configured.');
    const scriptPath = await realpath(plan.scriptPath);
    if (!isInside(selfRoot, scriptPath)) throw new Error('The selected verification script resolves outside the approved MycoMind repository.');
    await access(scriptPath); plan.scriptPath = scriptPath;
  } else await access(resolve(selfRoot, 'package.json'));
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/(?:API_KEY|TOKEN|SECRET|PASSWORD|CREDENTIAL)/i.test(key)));
  const args = plan.runner === 'node' ? [plan.scriptPath!, ...plan.args] : plan.args;
  return { selfRoot, plan, env, args };
}
function signalProcess(child: ChildProcess, signal: NodeJS.Signals) {
  try { if (process.platform !== 'win32' && child.pid) process.kill(-child.pid, signal); else child.kill(signal); }
  catch { try { child.kill(signal); } catch { /* Already exited. */ } }
}
function appendOutput(active: ActiveProcess, chunk: Buffer|string) { active.snapshot.output = (active.snapshot.output + String(chunk)).slice(-MAX_OUTPUT); }
function finishProcess(active: ActiveProcess, exitCode: number|null, errorText = '') {
  if (active.finalized) return;
  active.finalized = true; clearTimeout(active.timeout); if (active.forceKill) clearTimeout(active.forceKill);
  if (errorText) appendOutput(active, '\n' + errorText);
  active.snapshot.exitCode = exitCode; active.snapshot.durationMs = Date.now() - active.startedMs;
  active.snapshot.status = active.cancelRequested ? 'cancelled' : active.timedOut || exitCode !== 0 ? 'failed' : 'passed';
  active.onComplete?.({ check: active.snapshot.check, status: active.snapshot.status, exitCode, durationMs: active.snapshot.durationMs, output: active.snapshot.output });
}
export async function startApprovedWorkspaceCheck(check: string, approvalId: string, onComplete?: (result: WorkspaceCheckResult) => void): Promise<WorkspaceCheckProcess> {
  if (processes.get(approvalId)?.snapshot.status === 'running') throw new Error('A workspace check is already running for this approval.');
  const { selfRoot, plan, env, args } = await prepareCheck(check);
  const child = spawn(plan.command, args, { cwd: selfRoot, env, detached: process.platform !== 'win32', stdio: ['ignore','pipe','pipe'], windowsHide: true });
  const startedMs = Date.now();
  const active: ActiveProcess = {
    snapshot: { approvalId, check: plan.check, status: 'running', startedAt: new Date(startedMs).toISOString(), durationMs: 0, exitCode: null, output: '' },
    child, startedMs, cancelRequested: false, timedOut: false, finalized: false, onComplete,
    timeout: setTimeout(() => { active.timedOut = true; appendOutput(active, '\nVerification timed out; stopping its process tree.'); signalProcess(child, 'SIGTERM'); active.forceKill = setTimeout(() => signalProcess(child, 'SIGKILL'), 3000); }, plan.timeoutMs)
  };
  processes.set(approvalId, active);
  child.stdout?.on('data', chunk => appendOutput(active, chunk));
  child.stderr?.on('data', chunk => appendOutput(active, chunk));
  child.once('error', error => finishProcess(active, null, error.message));
  child.once('close', code => finishProcess(active, code));
  if (processes.size > 120) for (const [id, entry] of processes) { if (entry.snapshot.status !== 'running') processes.delete(id); if (processes.size <= 100) break; }
  return { ...active.snapshot };
}
export function getWorkspaceCheckProcess(approvalId: string): WorkspaceCheckProcess|null { const active = processes.get(approvalId); return active ? { ...active.snapshot, durationMs: active.snapshot.status === 'running' ? Date.now() - active.startedMs : active.snapshot.durationMs } : null; }
export function cancelWorkspaceCheckProcess(approvalId: string): WorkspaceCheckProcess|null {
  const active = processes.get(approvalId);
  if (!active || active.snapshot.status !== 'running') return active ? { ...active.snapshot } : null;
  active.cancelRequested = true; appendOutput(active, '\nCancellation requested; stopping the process tree…');
  signalProcess(active.child, 'SIGTERM'); active.forceKill = setTimeout(() => signalProcess(active.child, 'SIGKILL'), 3000);
  return { ...active.snapshot };
}
export async function executeApprovedWorkspaceCheck(check: string): Promise<WorkspaceCheckResult> {
  const approvalId = 'test-' + Date.now() + '-' + Math.random().toString(16).slice(2);
  await startApprovedWorkspaceCheck(check, approvalId);
  return new Promise(resolveResult => {
    const poll = setInterval(() => {
      const current = getWorkspaceCheckProcess(approvalId);
      if (!current || current.status === 'running') return;
      clearInterval(poll);
      resolveResult({ check: current.check, status: current.status, exitCode: current.exitCode, durationMs: current.durationMs, output: current.output });
    }, 20);
  });
}
