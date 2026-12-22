import { afterEach, describe, expect, it } from 'vitest';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { grantApprovedFilesystemRoot, revokeApprovedFilesystemRoot } from './providers/local-filesystem';
import { executeApprovedWorkspaceCheck, getWorkspaceCheckPlan } from './workspace-checks';

let rootPath = '';
let rootId = '';
const priorSelfWorkspace = process.env.MYCOMIND_SELF_WORKSPACE;

afterEach(async () => {
  if (rootId) revokeApprovedFilesystemRoot(rootId);
  rootId = '';
  if (rootPath) await rm(rootPath, { recursive: true, force: true });
  rootPath = '';
  if (priorSelfWorkspace === undefined) delete process.env.MYCOMIND_SELF_WORKSPACE;
  else process.env.MYCOMIND_SELF_WORKSPACE = priorSelfWorkspace;
});

describe('approval-gated MycoMind workspace checks', () => {
  it('exposes only fixed, repository-contained verification commands', () => {
    const plan = getWorkspaceCheckPlan('typecheck', '/tmp/mycomind');
    expect(plan.command).toBe(process.execPath);
    expect(plan.scriptPath).toBe('/tmp/mycomind/node_modules/typescript/bin/tsc');
    expect(plan.args).toEqual(['--noEmit']);
    expect(getWorkspaceCheckPlan('full-tests', '/tmp/mycomind').args).toEqual(['run', '--reporter=dot']);
    expect(getWorkspaceCheckPlan('production-build', '/tmp/mycomind')).toMatchObject({
      runner: 'npm', command: 'npm', scriptPath: null, args: ['run', 'build'], timeoutMs: 600_000
    });
    expect(getWorkspaceCheckPlan('tool-acceptance', '/tmp/mycomind').scriptPath).toBe('/tmp/mycomind/scripts/original-tools-acceptance.mjs');
    expect(getWorkspaceCheckPlan('component-acceptance', '/tmp/mycomind').scriptPath).toBe('/tmp/mycomind/scripts/component-composition-acceptance.mjs');
    expect(() => getWorkspaceCheckPlan('rm -rf /', '/tmp/mycomind')).toThrow('Choose one of the supported fixed checks');
  });

  it('executes a fixed check only after the exact repository has read-write approval', async () => {
    rootPath = await mkdtemp(join(tmpdir(), 'mycomind-approved-check-'));
    const script = join(rootPath, 'node_modules/typescript/bin');
    await mkdir(script, { recursive: true });
    await writeFile(join(script, 'tsc'), "process.stdout.write('APPROVED_CHECK_RAN');\n");
    process.env.MYCOMIND_SELF_WORKSPACE = rootPath;
    rootId = (await grantApprovedFilesystemRoot(rootPath, 'read-write')).id;

    const result = await executeApprovedWorkspaceCheck('typecheck');
    expect(result.status).toBe('passed');
    expect(result.exitCode).toBe(0);
    expect(result.output).toContain('APPROVED_CHECK_RAN');
    expect(result.durationMs).toBeGreaterThanOrEqual(0);
  });

  it('rejects checks when the repository is only read-only', async () => {
    rootPath = await mkdtemp(join(tmpdir(), 'mycomind-readonly-check-'));
    process.env.MYCOMIND_SELF_WORKSPACE = rootPath;
    rootId = (await grantApprovedFilesystemRoot(rootPath, 'read')).id;
    await expect(executeApprovedWorkspaceCheck('typecheck')).rejects.toThrow('explicit read-write approval');
  });
});
