import { execFile } from 'node:child_process';
import { access, realpath } from 'node:fs/promises';
import { isAbsolute, relative, resolve, sep } from 'node:path';
import { promisify } from 'node:util';
import { listApprovedFilesystemRoots } from './providers/local-filesystem';

const execFileAsync = promisify(execFile);

export type WorkspaceCheck = 'typecheck' | 'agent-tests';

export type WorkspaceCheckResult = {
  check: WorkspaceCheck;
  status: 'passed' | 'failed';
  exitCode: number | null;
  output: string;
};

export function getWorkspaceCheckPlan(check: string, workspaceRoot: string) {
  const plans: Record<WorkspaceCheck, { label: string; script: string; args: string[] }> = {
    typecheck: {
      label: 'TypeScript typecheck',
      script: 'node_modules/typescript/bin/tsc',
      args: ['--noEmit']
    },
    'agent-tests': {
      label: 'focused agent and MCP integration tests',
      script: 'node_modules/vitest/vitest.mjs',
      args: ['run', '--reporter=dot',
        'apps/server/src/agents/antigravity.test.ts',
        'apps/server/src/agents/provider-router.test.ts',
        'apps/server/src/agents/chat-and-run-routing.test.ts',
        'apps/server/src/plugin-manager.test.ts'
      ]
    }
  };
  if (!Object.prototype.hasOwnProperty.call(plans, check)) {
    throw new Error('Choose one of the supported fixed checks: typecheck or agent-tests.');
  }
  const plan = plans[check as WorkspaceCheck];
  return {
    check: check as WorkspaceCheck,
    label: plan.label,
    command: process.execPath,
    scriptPath: resolve(workspaceRoot, plan.script),
    args: plan.args
  };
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
  const scriptPath = await realpath(plan.scriptPath);
  if (!isInside(selfRoot, scriptPath)) throw new Error('The selected verification script resolves outside the approved MycoMind repository.');
  await access(scriptPath);

  // Never invoke a shell and never pass the server's API keys or provider credentials
  // into project test processes.
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
    !/(?:API_KEY|ACCESS_TOKEN|AUTH_TOKEN|SECRET|PASSWORD|CREDENTIAL)/i.test(key)
  ));

  try {
    const result = await execFileAsync(process.execPath, [scriptPath, ...plan.args], {
      cwd: selfRoot,
      env,
      timeout: 180_000,
      maxBuffer: 4 * 1024 * 1024,
      encoding: 'utf8'
    });
    return {
      check: plan.check,
      status: 'passed',
      exitCode: 0,
      output: (String(result.stdout || '') + String(result.stderr || '')).slice(-16_000)
    };
  } catch (error) {
    const failure = error as Error & { code?: number | string; stdout?: string; stderr?: string };
    return {
      check: plan.check,
      status: 'failed',
      exitCode: typeof failure.code === 'number' ? failure.code : null,
      output: (String(failure.stdout || '') + String(failure.stderr || '') + '\n' + failure.message).slice(-16_000)
    };
  }
}
