import { execFile } from 'node:child_process';
import { access, realpath } from 'node:fs/promises';
import { isAbsolute, relative, resolve, sep } from 'node:path';
import { promisify } from 'node:util';
import { listApprovedFilesystemRoots } from './providers/local-filesystem';

const execFileAsync = promisify(execFile);

export type WorkspaceCheck =
  | 'typecheck'
  | 'agent-tests'
  | 'full-tests'
  | 'production-build'
  | 'tool-acceptance'
  | 'component-acceptance';

type WorkspaceCheckPlan = {
  check: WorkspaceCheck;
  label: string;
  runner: 'node' | 'npm';
  command: string;
  scriptPath: string | null;
  args: string[];
  timeoutMs: number;
};

export type WorkspaceCheckResult = {
  check: WorkspaceCheck;
  status: 'passed' | 'failed';
  exitCode: number | null;
  durationMs: number;
  output: string;
};

export function getWorkspaceCheckPlan(check: string, workspaceRoot: string): WorkspaceCheckPlan {
  const node = (label: string, script: string, args: string[], timeoutMs = 180_000) => ({
    label, runner: 'node' as const, command: process.execPath,
    scriptPath: resolve(workspaceRoot, script), args, timeoutMs
  });
  const plans: Record<WorkspaceCheck, Omit<WorkspaceCheckPlan, 'check'>> = {
    typecheck: node('TypeScript typecheck', 'node_modules/typescript/bin/tsc', ['--noEmit']),
    'agent-tests': node('focused agent and MCP integration tests', 'node_modules/vitest/vitest.mjs', [
      'run', '--reporter=dot',
      'apps/server/src/agents/antigravity.test.ts',
      'apps/server/src/agents/provider-router.test.ts',
      'apps/server/src/agents/chat-and-run-routing.test.ts',
      'apps/server/src/plugin-manager.test.ts'
    ]),
    'full-tests': node('full automated test suite', 'node_modules/vitest/vitest.mjs', ['run', '--reporter=dot'], 600_000),
    'tool-acceptance': node('original tool acceptance checks', 'scripts/original-tools-acceptance.mjs', [], 300_000),
    'component-acceptance': node('component composition acceptance checks', 'scripts/component-composition-acceptance.mjs', [], 300_000),
    'production-build': {
      label: 'production application build',
      runner: 'npm',
      command: 'npm',
      scriptPath: null,
      args: ['run', 'build'],
      timeoutMs: 600_000
    }
  };
  if (!Object.prototype.hasOwnProperty.call(plans, check)) {
    throw new Error('Choose one of the supported fixed checks: typecheck, agent-tests, full-tests, production-build, tool-acceptance, or component-acceptance.');
  }
  return { check: check as WorkspaceCheck, ...plans[check as WorkspaceCheck] };
}

function isInside(root: string, candidate: string) {
  const rel = relative(root, candidate);
  return rel === '' || (rel !== '..' && !rel.startsWith('..' + sep) && !isAbsolute(rel));
}

export async function executeApprovedWorkspaceCheck(check: string): Promise<WorkspaceCheckResult> {
  const configuredRoot = process.env.MYCOMIND_SELF_WORKSPACE;
  if (!configuredRoot) throw new Error('The MycoMind self-workspace root is not configured.');

  const selfRoot = await realpath(configuredRoot);
  const approved = listApprovedFilesystemRoots().some(root => root.path === selfRoot && root.access === 'read-write');
  if (!approved) throw new Error('Workspace checks require explicit read-write approval for the exact MycoMind source repository.');

  const plan = getWorkspaceCheckPlan(check, selfRoot);
  if (plan.runner === 'node') {
    if (!plan.scriptPath) throw new Error('The selected Node verification script is not configured.');
    const scriptPath = await realpath(plan.scriptPath);
    if (!isInside(selfRoot, scriptPath)) throw new Error('The selected verification script resolves outside the approved MycoMind repository.');
    await access(scriptPath);
    plan.scriptPath = scriptPath;
  } else {
    // npm executes only the named, fixed package script. The owner approval shows
    // the exact command before execution; no user-supplied command or shell string
    // is accepted by this runner.
    await access(resolve(selfRoot, 'package.json'));
  }

  // Never pass server API keys or provider credentials into project processes.
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
    !/(?:API_KEY|TOKEN|SECRET|PASSWORD|CREDENTIAL)/i.test(key)
  ));
  const started = Date.now();
  const executable = plan.command;
  const args = plan.runner === 'node'
    ? [plan.scriptPath!, ...plan.args]
    : plan.args;

  try {
    const result = await execFileAsync(executable, args, {
      cwd: selfRoot,
      env,
      timeout: plan.timeoutMs,
      maxBuffer: 8 * 1024 * 1024,
      encoding: 'utf8',
      windowsHide: true
    });
    return {
      check: plan.check,
      status: 'passed',
      exitCode: 0,
      durationMs: Date.now() - started,
      output: (String(result.stdout || '') + String(result.stderr || '')).slice(-24_000)
    };
  } catch (error) {
    const failure = error as Error & { code?: number | string; stdout?: string; stderr?: string };
    return {
      check: plan.check,
      status: 'failed',
      exitCode: typeof failure.code === 'number' ? failure.code : null,
      durationMs: Date.now() - started,
      output: (String(failure.stdout || '') + String(failure.stderr || '') + '\n' + failure.message).slice(-24_000)
    };
  }
}
