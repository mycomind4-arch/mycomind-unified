import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { once } from 'node:events';

let tempHome = '';
let root = '';
let rootId = '';
let manager: typeof import('./local-process-manager');
let approvalStore: typeof import('../approval-store');

async function waitForExit(processId: string) {
  // npm startup and detached supervisor polling can take several seconds under load.
  for (let attempt = 0; attempt < 750; attempt += 1) {
    const status = manager.getLocalProcessStatus(processId);
    if (status && status.status !== 'running') return status;
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  throw new Error('Local process did not finish within the test window.');
}

async function runInFreshManager(source: string, extraEnv: Record<string, string>) {
  const child = spawn(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', source], {
    cwd: process.cwd(),
    env: { ...process.env, ...extraEnv },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let stdout = '';
  let stderr = '';
  child.stdout?.on('data', chunk => { stdout += String(chunk); });
  child.stderr?.on('data', chunk => { stderr += String(chunk); });
  const [code] = await once(child, 'close') as [number | null, NodeJS.Signals | null];
  if (code !== 0) throw new Error('Fresh process-manager subprocess failed: ' + stderr);
  const line = stdout.trim().split(/\r?\n/).at(-1);
  if (!line) throw new Error('Fresh process-manager subprocess did not return a process record.');
  return JSON.parse(line) as { processId: string; pid: number | null; status: string };
}

async function startInFreshManager(input: { rootId: string; cwd: string; executable: string; args: string[]; reason: string; timeoutMs?: number }) {
  const source = `import { startLocalProcess } from './apps/server/src/providers/local-process-manager.ts'; const input = JSON.parse(process.env.MYCOMIND_E2E_PROCESS_REQUEST); const started = await startLocalProcess(input); console.log(JSON.stringify(started));`;
  return runInFreshManager(source, { MYCOMIND_E2E_PROCESS_REQUEST: JSON.stringify(input) });
}

async function startApprovedInFreshManager(approvalId: string) {
  const source = `import { approveAndExecute } from './apps/server/src/approval-manager.ts'; const result = await approveAndExecute(process.env.MYCOMIND_E2E_APPROVAL_ID); console.log(JSON.stringify(result.process));`;
  return runInFreshManager(source, { MYCOMIND_E2E_APPROVAL_ID: approvalId });
}

describe('native local process manager', () => {
  beforeAll(async () => {
    const base = await mkdtemp(join(tmpdir(), 'mycomind-local-process-'));
    tempHome = join(base, 'home');
    root = join(base, 'workspace');
    await mkdir(tempHome, { recursive: true });
    await mkdir(root, { recursive: true });
    process.env.MYCOMIND_HOME = tempHome;
    process.env.MYCOMIND_DB_PATH = join(tempHome, 'mycomind.sqlite');
    process.env.MYCOMIND_APPROVAL_DB_PATH = join(tempHome, 'approvals.sqlite');
    process.env.MYCOMIND_APPROVAL_DB = join(tempHome, 'approvals.sqlite');
    const db = await import('../db');
    await import('./local-filesystem');
    manager = await import('./local-process-manager');
    approvalStore = await import('../approval-store');
    rootId = randomUUID();
    db.sqlite.prepare('INSERT INTO approved_filesystem_roots (id,path,access,created_at) VALUES (?,?,?,?)').run(rootId, root, 'read-write', new Date().toISOString());
  });

  afterAll(async () => {
    if (manager && rootId) {
      for (const process of manager.listLocalProcesses(rootId, 100)) if (process.status === 'running') manager.stopLocalProcess(process.processId);
    }
    const db = await import('../db');
    db.sqlite.prepare('DELETE FROM approved_filesystem_roots WHERE id=?').run(rootId);
    await rm(join(tempHome, '..'), { recursive: true, force: true });
  });

  it('runs a script inside an approved root and persists output and exit status', async () => {
    await writeFile(join(root, 'hello.mjs'), "process.stdout.write('MYCOMIND_NATIVE_PROCESS_OK');\n");
    const started = await manager.startLocalProcess({ rootId, cwd: '.', executable: 'node', args: ['hello.mjs'], reason: 'Run a local workspace verification script.' });
    // A short script may finish before startLocalProcess returns; both states
    // are valid as long as the durable final status and output are correct.
    expect(['running', 'succeeded']).toContain(started.status);
    const finished = await waitForExit(started.processId);
    expect(finished.status).toBe('succeeded');
    expect(finished.output).toContain('MYCOMIND_NATIVE_PROCESS_OK');
    expect(manager.getLocalProcessStatus(started.processId)?.exitCode).toBe(0);
  });

  it('requires an explicit approval for high-risk commands without starting them', async () => {
    const result = await manager.requestLocalProcessStart({ rootId, cwd: '.', executable: 'git', args: ['push'], reason: 'Publish the approved repository changes.' });
    if (result.status !== 'approval_required' || !('approvalId' in result)) throw new Error('High-risk process request did not create an approval.');
    const approvalId = result.approvalId;
    expect(manager.listLocalProcesses(rootId, 100).some(item => item.executable.endsWith('/git'))).toBe(false);
    const approval = approvalStore.getToolApproval(approvalId);
    expect(approval?.tool_name).toBe('mycomind_local_process_start');
    expect(approval?.status).toBe('pending');
  });

  it('executes a destructive command only after its exact approval is accepted', async () => {
    const target = join(root, 'delete-after-approval.txt');
    await writeFile(target, 'temporary test fixture');
    const pending = await manager.requestLocalProcessStart({ rootId, cwd: '.', executable: 'rm', args: ['delete-after-approval.txt'], reason: 'Remove this temporary test fixture after approval.' });
    if (pending.status !== 'approval_required' || !('approvalId' in pending)) throw new Error('High-risk process request did not create an approval.');
    const approvalId = pending.approvalId;
    const approvalManager = await import('../approval-manager');
    const execution = await approvalManager.approveAndExecute(approvalId);
    if (!('process' in execution) || !execution.process || !('processId' in execution.process)) throw new Error('Approval did not start a local process.');
    expect(['running','succeeded']).toContain(execution.process.status);
    const finished = await waitForExit(execution.process.processId);
    expect(finished.status).toBe('succeeded');
    expect(approvalManager.getApprovals('all').find(item => item.id === approvalId)?.status).toBe('executed');
    await expect(readFile(target, 'utf8')).rejects.toMatchObject({ code: 'ENOENT' });
  });

  it('exercises the approval HTTP lifecycle without executing rejected or replayed requests', async () => {
    const { app } = await import('../app');
    const target = join(root, 'http-approval-fixture.txt');
    await writeFile(target, 'fixture');
    const request = () => manager.requestLocalProcessStart({ rootId, cwd: '.', executable: 'rm', args: ['http-approval-fixture.txt'], reason: 'Remove a temporary HTTP approval fixture.' });
    const rejected = await request();
    if (rejected.status !== 'approval_required' || !('approvalId' in rejected)) throw new Error('Expected approval request.');
    const reject = await app.request('/api/approvals/' + rejected.approvalId + '/reject', { method: 'POST' });
    expect(reject.status).toBe(200);
    const denied = await app.request('/api/approvals/' + rejected.approvalId + '/approve', { method: 'POST' });
    expect(denied.status).toBe(400);
    expect(await readFile(target, 'utf8')).toBe('fixture');
    const pending = await request();
    if (pending.status !== 'approval_required' || !('approvalId' in pending)) throw new Error('Expected approval request.');
    const list = await app.request('/api/approvals');
    expect((await list.json() as { approvals: Array<{ id: string }> }).approvals.some(a => a.id === pending.approvalId)).toBe(true);
    const approved = await app.request('/api/approvals/' + pending.approvalId + '/approve', { method: 'POST' });
    expect(approved.status).toBe(200);
    const payload = await approved.json() as { process: { processId: string } };
    const finished = await waitForExit(payload.process.processId);
    expect(finished.status).toBe('succeeded');
    await expect(readFile(target, 'utf8')).rejects.toMatchObject({ code: 'ENOENT' });
    const replay = await app.request('/api/approvals/' + pending.approvalId + '/approve', { method: 'POST' });
    expect(replay.status).toBe(400);
    const history = await app.request('/api/approvals?status=all');
    expect((await history.json() as { approvals: Array<{ id: string; status: string }> }).approvals.find(a => a.id === pending.approvalId)?.status).toBe('executed');
  });

  it('cancels an approved native process through the HTTP lifecycle', async () => {
    const { app } = await import('../app');
    await writeFile(join(root, 'http-long.mjs'), "setInterval(() => {}, 1000);\\n");
    const pending = await manager.requestLocalProcessStart({
      rootId, cwd: '.', executable: 'npm',
      args: ['exec', '--offline', '--', 'node', 'http-long.mjs'],
      reason: 'Exercise cancellation of a temporary local process.', timeoutMs: 30000
    });
    if (pending.status !== 'approval_required' || !('approvalId' in pending)) throw new Error('Expected approval request.');
    const id = pending.approvalId;
    expect((await app.request('/api/approvals/' + id + '/cancel', { method: 'POST' })).status).toBe(409);
    const approved = await app.request('/api/approvals/' + id + '/approve', { method: 'POST' });
    expect(approved.status).toBe(200);
    const payload = await approved.json() as { process: { processId: string } };
    const cancelled = await app.request('/api/approvals/' + id + '/cancel', { method: 'POST' });
    expect(cancelled.status).toBe(202);
    const finished = await waitForExit(payload.process.processId);
    expect(finished.status).toBe('cancelled');
    const history = await app.request('/api/approvals?status=all');
    expect((await history.json() as { approvals: Array<{ id: string; status: string }> }).approvals.find(a => a.id === id)?.status).toBe('cancelled');
    expect((await app.request('/api/approvals/' + id + '/cancel', { method: 'POST' })).status).toBe(409);
  });

  it('limits macOS application launching to the approved app list', async () => {
    if (process.platform !== 'darwin') return;
    await expect(manager.startLocalProcess({ rootId, cwd: '.', executable: 'open', args: ['-a','Unknown Test App'], reason: 'Attempt a blocked application launch.' })).rejects.toThrow('approved macOS app list');
    expect(manager.classifyLocalCommandRisk('open', ['-a','Google Chrome'])).toBe('low');
  });

  it('blocks shell interpreters, inline code, unknown executables and paths outside the root', async () => {
    await expect(manager.startLocalProcess({ rootId, cwd: '.', executable: 'bash', args: ['-lc','pwd'], reason: 'Inspect the local workspace safely.' })).rejects.toThrow('approved local command catalog');
    await expect(manager.startLocalProcess({ rootId, cwd: '.', executable: 'node', args: ['-e','process.exit(0)'], reason: 'Run a local script safely.' })).rejects.toThrow('Inline code execution is blocked');
    await expect(manager.startLocalProcess({ rootId, cwd: '../', executable: 'node', args: ['--version'], reason: 'Check a local runtime version.' })).rejects.toThrow('outside the approved filesystem root');
  });

  it('requires owner approval for package downloads and remote Git operations', () => {
    expect(manager.classifyLocalCommandRisk('npm', ['install'])).toBe('high');
    expect(manager.classifyLocalCommandRisk('npm', ['ci'])).toBe('high');
    expect(manager.classifyLocalCommandRisk('npx', ['some-package'])).toBe('high');
    expect(manager.classifyLocalCommandRisk('pnpm', ['add','some-package'])).toBe('high');
    expect(manager.classifyLocalCommandRisk('git', ['fetch'])).toBe('high');
    expect(manager.classifyLocalCommandRisk('git', ['pull'])).toBe('high');
    expect(manager.classifyLocalCommandRisk('git', ['clone','https://example.invalid/repo'])).toBe('high');
    expect(manager.classifyLocalCommandRisk('git', ['status'])).not.toBe('high');
  });

  it('does not pass arbitrary application secrets into child processes', async () => {
    await writeFile(join(root, 'environment.mjs'), "process.stdout.write(JSON.stringify({secret:process.env.MYCOMIND_TEST_SECRET || null,path:!!process.env.PATH,home:!!process.env.HOME}));\n");
    process.env.MYCOMIND_TEST_SECRET = 'must-not-leak';
    try {
      const started = await manager.startLocalProcess({ rootId, cwd: '.', executable: 'node', args: ['environment.mjs'], reason: 'Verify the child process environment is minimized.' });
      const finished = await waitForExit(started.processId);
      expect(finished.status).toBe('succeeded');
      expect(finished.output).toContain('"secret":null');
      expect(finished.output).toContain('"path":true');
      expect(finished.output).toContain('"home":true');
    } finally {
      delete process.env.MYCOMIND_TEST_SECRET;
    }
  });

  it('finishes the original owner approval when its process completes after a manager restart', async () => {
    await writeFile(join(root, 'approval-restart.txt'), 'temporary approval fixture');
    await writeFile(join(root, 'approval-restart.mjs'), "import { unlinkSync } from 'node:fs'; setTimeout(() => { unlinkSync('approval-restart.txt'); process.stdout.write('APPROVAL_RESUMED_AFTER_RESTART'); }, 1400);\n");
    const request = await manager.requestLocalProcessStart({
      rootId, cwd: '.', executable: 'npm', args: ['exec', '--offline', '--', 'node', 'approval-restart.mjs'],
      reason: 'Run a delayed disposable cleanup after the original owner approval.'
    });
    if (request.status !== 'approval_required' || !('approvalId' in request)) throw new Error('Expected a high-risk approval request.');
    const started = await startApprovedInFreshManager(request.approvalId);
    expect(started.status).toBe('running');
    expect(approvalStore.getToolApproval(request.approvalId)?.status).toBe('executing');
    expect(manager.recoverInterruptedLocalProcesses()).toBe(1);
    const finished = await waitForExit(started.processId);
    expect(finished.status).toBe('succeeded');
    expect(approvalStore.getToolApproval(request.approvalId)?.status).toBe('executed');
    await expect(readFile(join(root, 'approval-restart.txt'), 'utf8')).rejects.toMatchObject({ code: 'ENOENT' });
  }, 45000);

  it('reattaches to a running native process after a manager restart and captures its completion', async () => {
    await writeFile(join(root, 'restart-resume.mjs'), "import { writeFileSync } from 'node:fs'; setTimeout(() => { writeFileSync('restart-resume.marker', 'resumed'); process.stdout.write('RESUMED_AFTER_MANAGER_RESTART'); }, 1400);\n");
    const started = await startInFreshManager({ rootId, cwd: '.', executable: 'node', args: ['restart-resume.mjs'], reason: 'Verify a native process continues across a manager restart.', timeoutMs: 10000 });
    expect(started.status).toBe('running');
    expect(started.pid).toBeTruthy();
    expect(manager.recoverInterruptedLocalProcesses()).toBe(1);
    expect(manager.getLocalProcessStatus(started.processId)?.status).toBe('running');
    const finished = await waitForExit(started.processId);
    expect(finished.status).toBe('succeeded');
    expect(finished.exitCode).toBe(0);
    expect(finished.output).toContain('RESUMED_AFTER_MANAGER_RESTART');
    expect(await readFile(join(root, 'restart-resume.marker'), 'utf8')).toBe('resumed');
  });

  it('can cancel a reattached process after the manager restarts', async () => {
    await writeFile(join(root, 'restart-cancel.mjs'), "setInterval(() => process.stdout.write('REATTACHED_TICK\\n'), 100);\n");
    const started = await startInFreshManager({ rootId, cwd: '.', executable: 'node', args: ['restart-cancel.mjs'], reason: 'Verify cancellation works after native process reattachment.', timeoutMs: 15000 });
    expect(started.status).toBe('running');
    expect(manager.recoverInterruptedLocalProcesses()).toBe(1);
    expect(manager.stopLocalProcess(started.processId)?.status).toBe('running');
    const finished = await waitForExit(started.processId);
    expect(finished.status).toBe('cancelled');
    expect(finished.output).toContain('Cancellation requested');
  });

  it('enforces native process timeouts even while the manager is offline', async () => {
    await writeFile(join(root, 'restart-timeout.mjs'), "setInterval(() => {}, 1000);\n");
    const started = await startInFreshManager({ rootId, cwd: '.', executable: 'node', args: ['restart-timeout.mjs'], reason: 'Verify supervisor timeout enforcement across manager restart.', timeoutMs: 1200 });
    expect(started.status).toBe('running');
    expect(manager.recoverInterruptedLocalProcesses()).toBe(1);
    const finished = await waitForExit(started.processId);
    expect(finished.status).toBe('timed_out');
  });

  it('terminates a verified orphaned process group after a server restart', async () => {
    if (process.platform === 'win32') return;
    const token = randomUUID();
    const orphan = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], {
      cwd: root,
      detached: true,
      env: { ...process.env, MYCOMIND_PROCESS_TOKEN: token },
      stdio: 'ignore'
    });
    await once(orphan, 'spawn');
    if (!orphan.pid) throw new Error('Orphan process did not receive a PID.');
    const processId = randomUUID();
    const db = await import('../db');
    db.sqlite.prepare(`INSERT INTO local_process_runs (id,root_id,cwd,executable,args_json,risk,status,pid,started_at,timeout_at,output,reason,process_token)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(processId, rootId, root, process.execPath, JSON.stringify(['-e','setInterval(() => {}, 1000)']), 'medium', 'running', orphan.pid, new Date().toISOString(), new Date(Date.now() + 60_000).toISOString(), '', 'Simulate a process left behind by a server restart.', token);
    const exited = once(orphan, 'close');
    expect(manager.recoverInterruptedLocalProcesses()).toBe(1);
    expect(manager.getLocalProcessStatus(processId)?.status).toBe('interrupted');
    await Promise.race([exited, new Promise((_, reject) => setTimeout(() => reject(new Error('Verified orphan process was not terminated.')), 4000))]);
  });

  it('marks processes from a prior host boot interrupted without signaling potentially reused PIDs', async () => {
    const db = await import('../db');
    const processId = randomUUID();
    db.sqlite.prepare("INSERT INTO local_process_runs (id,root_id,cwd,executable,args_json,risk,status,pid,started_at,timeout_at,output,reason,process_token,supervisor_pid,host_boot_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").run(processId, rootId, root, process.execPath, '[]', 'medium', 'running', process.pid, new Date().toISOString(), new Date(Date.now() + 60_000).toISOString(), '', 'Simulate a host reboot with a stale process record.', randomUUID(), process.pid, 'prior-host-boot-id');
    expect(manager.recoverInterruptedLocalProcesses()).toBe(1);
    const recovered = manager.getLocalProcessStatus(processId);
    expect(recovered?.status).toBe('interrupted');
    expect(recovered?.pid).toBeNull();
    expect(recovered?.output).toContain('host rebooted');
    expect(() => process.kill(process.pid, 0)).not.toThrow();
  });

  it('stops a running process and records cancellation', async () => {
    await writeFile(join(root, 'long.mjs'), "setInterval(() => process.stdout.write('tick\\n'), 100);\n");
    const started = await manager.startLocalProcess({ rootId, cwd: '.', executable: 'node', args: ['long.mjs'], reason: 'Run a temporary process for cancellation testing.', timeoutMs: 30000 });
    await new Promise(resolve => setTimeout(resolve, 150));
    expect(manager.stopLocalProcess(started.processId)?.status).toBe('running');
    const finished = await waitForExit(started.processId);
    expect(finished.status).toBe('cancelled');
    expect(finished.output).toContain('Cancellation requested');
  });
});
