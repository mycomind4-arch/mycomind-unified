import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { rm } from 'node:fs/promises';

const mocks = vi.hoisted(() => ({ executeCheck: vi.fn(), callPluginTool: vi.fn() }));
vi.mock('./workspace-checks', () => ({ executeApprovedWorkspaceCheck: mocks.executeCheck }));
vi.mock('./plugin-manager', () => ({ callPluginTool: mocks.callPluginTool }));

const approvalDbPath = join(tmpdir(), 'mycomind-approval-manager-test-' + process.pid + '-' + Date.now() + '.sqlite');
process.env.MYCOMIND_APPROVAL_DB = approvalDbPath;
const store = await import('./approval-store');
const manager = await import('./approval-manager');

beforeEach(() => {
  mocks.executeCheck.mockReset();
  mocks.callPluginTool.mockReset();
});

describe('approval manager for native workspace checks', () => {
  it('consumes a one-time approval before running the fixed workspace check', async () => {
    mocks.executeCheck.mockResolvedValue({ check: 'typecheck', status: 'passed', exitCode: 0, output: 'typecheck passed' });
    const row = store.createToolApproval({
      toolName: 'mycomind_workspace_run_check',
      risk: 'medium',
      description: 'Run the fixed TypeScript check.',
      reason: 'Verify the current MycoMind source changes.',
      args: { check: 'typecheck' }
    });

    const result = await manager.approveAndExecute(row.id);
    expect(mocks.executeCheck).toHaveBeenCalledWith('typecheck');
    expect(mocks.callPluginTool).not.toHaveBeenCalled();
    expect(result.result).toMatchObject({ status: 'passed', exitCode: 0 });
    expect(result.approval?.status).toBe('executed');
  });

  it('records failed verification output without marking the approval successful', async () => {
    mocks.executeCheck.mockResolvedValue({ check: 'agent-tests', status: 'failed', exitCode: 1, output: 'one test failed' });
    const row = store.createToolApproval({
      toolName: 'mycomind_workspace_run_check',
      risk: 'medium',
      description: 'Run focused agent tests.',
      reason: 'Verify the agent integration changes.',
      args: { check: 'agent-tests' }
    });

    const result = await manager.approveAndExecute(row.id);
    expect(result.approval?.status).toBe('failed');
    expect(result.approval?.error).toContain('one test failed');
  });

  it('does not execute a workspace check from a rejected approval', async () => {
    const row = store.createToolApproval({
      toolName: 'mycomind_workspace_run_check',
      risk: 'medium',
      description: 'Run the fixed TypeScript check.',
      reason: 'Verify the current MycoMind source changes.',
      args: { check: 'typecheck' }
    });
    store.transitionToolApproval(row.id, 'pending', 'rejected', true);

    await expect(manager.approveAndExecute(row.id)).rejects.toThrow('no longer pending');
    expect(mocks.executeCheck).not.toHaveBeenCalled();
  });
});

afterAll(async () => {
  store.approvalDb.close();
  await Promise.all([rm(approvalDbPath, { force: true }), rm(approvalDbPath + '-wal', { force: true }), rm(approvalDbPath + '-shm', { force: true })]);
});
