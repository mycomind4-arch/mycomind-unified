import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { rm } from 'node:fs/promises';

const mocks = vi.hoisted(() => ({ startWorkspaceCheck: vi.fn(), getWorkspaceCheckProcess: vi.fn(), cancelWorkspaceCheckProcess: vi.fn(), callPluginTool: vi.fn(), pressDesktopElement: vi.fn(), setDesktopElementValue: vi.fn(), sendDesktopInput: vi.fn(), browserAgentAct: vi.fn() }));
vi.mock('./workspace-checks', () => ({
  startApprovedWorkspaceCheck: mocks.startWorkspaceCheck,
  getWorkspaceCheckProcess: mocks.getWorkspaceCheckProcess,
  cancelWorkspaceCheckProcess: mocks.cancelWorkspaceCheckProcess
}));
vi.mock('./plugin-manager', () => ({ callPluginTool: mocks.callPluginTool }));
vi.mock('./providers/native-desktop-control', () => ({ pressNativeDesktopElement: mocks.pressDesktopElement, setNativeDesktopElementValue: mocks.setDesktopElementValue, sendNativeDesktopInput: mocks.sendDesktopInput }));
vi.mock('./providers/embedded-browser', () => ({ browserAgentAct: mocks.browserAgentAct }));

const approvalDbPath = join(tmpdir(), 'mycomind-approval-manager-test-' + process.pid + '-' + Date.now() + '.sqlite');
process.env.MYCOMIND_APPROVAL_DB = approvalDbPath;
const store = await import('./approval-store');
const manager = await import('./approval-manager');

beforeEach(() => {
  mocks.startWorkspaceCheck.mockReset();
  mocks.getWorkspaceCheckProcess.mockReset();
  mocks.cancelWorkspaceCheckProcess.mockReset();
  mocks.callPluginTool.mockReset();
  mocks.pressDesktopElement.mockReset();
  mocks.setDesktopElementValue.mockReset();
  mocks.sendDesktopInput.mockReset();
  mocks.browserAgentAct.mockReset();
});

describe('approval manager for native workspace checks', () => {
  it('executes a Stagehand browser action only after one-time owner approval', async () => {
    mocks.browserAgentAct.mockResolvedValue({ success: true, action: 'clicked' });
    const row = store.createToolApproval({
      toolName: 'mycomind_browser_agent_act',
      risk: 'high',
      description: 'Stagehand action on the exact inspected embedded-browser page.',
      reason: 'The owner approved this exact page interaction.',
      args: { instruction: 'Click the Continue button.', pageFingerprint: 'sha256-page-snapshot' }
    });
    const result = await manager.approveAndExecute(row.id);
    expect(mocks.browserAgentAct).toHaveBeenCalledTimes(1);
    expect(mocks.browserAgentAct).toHaveBeenCalledWith('Click the Continue button.', 'sha256-page-snapshot');
    expect(result.approval?.status).toBe('executed');
    await expect(manager.approveAndExecute(row.id)).rejects.toThrow('no longer pending');
    expect(mocks.browserAgentAct).toHaveBeenCalledTimes(1);
  });

  it('records a changed browser page as a failed approval instead of acting on a different page', async () => {
    mocks.browserAgentAct.mockRejectedValue(new Error('The browser page changed after approval was requested.'));
    const row = store.createToolApproval({
      toolName: 'mycomind_browser_agent_act',
      risk: 'high',
      description: 'Stagehand action on the exact inspected embedded-browser page.',
      reason: 'The owner approved this exact page interaction.',
      args: { instruction: 'Click the Continue button.', pageFingerprint: 'stale-page-snapshot' }
    });
    await expect(manager.approveAndExecute(row.id)).rejects.toThrow(/page changed after approval/);
    expect(mocks.browserAgentAct).toHaveBeenCalledTimes(1);
    expect(store.getToolApproval(row.id)?.status).toBe('failed');
  });

  it('executes one exact desktop accessibility press only after owner approval', async () => {
    mocks.pressDesktopElement.mockResolvedValue({ app: 'Finder', path: [0, 1], action: 'AXPress', performed: true });
    const fingerprint = { role: 'AXButton', title: 'Open', label: '', help: '', identifier: 'open-button', windowTitle: 'Finder', windowIdentifier: '' };
    const row = store.createToolApproval({
      toolName: 'mycomind_desktop_element_press',
      risk: 'high',
      description: 'Press one Finder toolbar control at [0, 1].',
      reason: 'The owner asked MycoMind to activate this exact Finder control.',
      args: { app: 'Finder', path: [0, 1], fingerprint }
    });
    const result = await manager.approveAndExecute(row.id);
    expect(mocks.pressDesktopElement).toHaveBeenCalledTimes(1);
    expect(mocks.pressDesktopElement).toHaveBeenCalledWith('Finder', [0, 1], fingerprint);
    expect(result.approval?.status).toBe('executed');
    expect(result.approval?.result_json).toContain('AXPress');
    await expect(manager.approveAndExecute(row.id)).rejects.toThrow('no longer pending');
    expect(mocks.pressDesktopElement).toHaveBeenCalledTimes(1);
  });

  it('executes one exact native keyboard or mouse action only after one-time owner approval', async () => {
    mocks.sendDesktopInput.mockResolvedValue({ app: 'TextEdit', windowTitle: 'Test Document', action: 'key', key: 'tab', performed: true });
    const row = store.createToolApproval({
      toolName: 'mycomind_desktop_input',
      risk: 'high',
      description: 'Press Tab in the inspected TextEdit test window.',
      reason: 'The owner approved this exact keyboard navigation action.',
      args: { app: 'TextEdit', windowIndex: 0, windowId: 4242, windowTitle: 'Test Document', windowIdentifier: '', action: 'key', arg1: 'tab', arg2: '' }
    });
    const result = await manager.approveAndExecute(row.id);
    expect(mocks.sendDesktopInput).toHaveBeenCalledTimes(1);
    expect(mocks.sendDesktopInput).toHaveBeenCalledWith('TextEdit', 0, 4242, 'Test Document', '', 'key', 'tab', '');
    expect(result.approval?.status).toBe('executed');
    await expect(manager.approveAndExecute(row.id)).rejects.toThrow('no longer pending');
    expect(mocks.sendDesktopInput).toHaveBeenCalledTimes(1);
  });

  it('executes exact native text entry only after one-time owner approval', async () => {
    mocks.setDesktopElementValue.mockResolvedValue({ app: 'TextEdit', path: [0, 1], action: 'AXValue', performed: true, textLength: 12 });
    const fingerprint = { role: 'AXTextField', title: '', label: 'Search', help: '', identifier: 'search-field', windowTitle: 'TextEdit', windowIdentifier: '', valueFingerprint: 'a'.repeat(64) };
    const row = store.createToolApproval({
      toolName: 'mycomind_desktop_text_enter',
      risk: 'high',
      description: 'Replace one exact inspected text field with the approved text.',
      reason: 'The owner approved this exact text and target field.',
      args: { app: 'TextEdit', path: [0, 1], fingerprint, text: 'Hello world!' }
    });
    const result = await manager.approveAndExecute(row.id);
    expect(mocks.setDesktopElementValue).toHaveBeenCalledTimes(1);
    expect(mocks.setDesktopElementValue).toHaveBeenCalledWith('TextEdit', [0, 1], fingerprint, 'Hello world!');
    expect(result.approval?.status).toBe('executed');
    await expect(manager.approveAndExecute(row.id)).rejects.toThrow('no longer pending');
    expect(mocks.setDesktopElementValue).toHaveBeenCalledTimes(1);
  });

  it('never executes a rejected desktop accessibility press', async () => {
    const row = store.createToolApproval({
      toolName: 'mycomind_desktop_element_press',
      risk: 'high',
      description: 'Press one Finder toolbar control.',
      reason: 'Verify rejected desktop controls never execute.',
      args: { app: 'Finder', path: [0, 1], fingerprint: { role: 'AXButton', title: 'Open', label: '', help: '', identifier: '', windowTitle: 'Finder', windowIdentifier: '' } }
    });
    store.transitionToolApproval(row.id, 'pending', 'rejected', true);
    await expect(manager.approveAndExecute(row.id)).rejects.toThrow('no longer pending');
    expect(mocks.pressDesktopElement).not.toHaveBeenCalled();
  });

  it('consumes a one-time approval before running the fixed workspace check', async () => {
    mocks.startWorkspaceCheck.mockImplementation(async (check: string, approvalId: string, onComplete: (result: { check: string; status: 'passed'|'failed'|'cancelled'; exitCode: number|null; durationMs: number; output: string }) => void) => {
      const result = { check, status: 'passed' as const, exitCode: 0, durationMs: 18, output: 'typecheck passed' };
      onComplete(result);
      return { approvalId, ...result, startedAt: new Date().toISOString() };
    });
    const row = store.createToolApproval({
      toolName: 'mycomind_workspace_run_check',
      risk: 'medium',
      description: 'Run the fixed TypeScript check.',
      reason: 'Verify the current MycoMind source changes.',
      args: { check: 'typecheck' }
    });

    const result = await manager.approveAndExecute(row.id);
    expect(mocks.startWorkspaceCheck).toHaveBeenCalledWith('typecheck', row.id, expect.any(Function));
    expect(mocks.callPluginTool).not.toHaveBeenCalled();
    expect(result.process).toMatchObject({ status: 'passed', exitCode: 0 });
    expect(result.approval?.status).toBe('executed');
    expect(result.approval?.result_json).toContain('typecheck passed');
  });

  it('records failed verification output without marking the approval successful', async () => {
    mocks.startWorkspaceCheck.mockImplementation(async (check: string, approvalId: string, onComplete: (result: { check: string; status: 'passed'|'failed'|'cancelled'; exitCode: number|null; durationMs: number; output: string }) => void) => {
      const result = { check, status: 'failed' as const, exitCode: 1, durationMs: 21, output: 'one test failed' };
      onComplete(result);
      return { approvalId, ...result, startedAt: new Date().toISOString() };
    });
    const row = store.createToolApproval({
      toolName: 'mycomind_workspace_run_check',
      risk: 'medium',
      description: 'Run focused agent tests.',
      reason: 'Verify the agent integration changes.',
      args: { check: 'agent-tests' }
    });

    const result = await manager.approveAndExecute(row.id);
    expect(mocks.startWorkspaceCheck).toHaveBeenCalledWith('agent-tests', row.id, expect.any(Function));
    expect(result.process).toMatchObject({ status: 'failed', exitCode: 1, output: 'one test failed' });
    expect(result.approval?.status).toBe('failed');
    expect(result.approval?.error).toContain('one test failed');
  });

  it('records cancellation separately from failure', async () => {
    mocks.startWorkspaceCheck.mockImplementation(async (check: string, approvalId: string, onComplete: (result: { check: string; status: 'cancelled'; exitCode: number; durationMs: number; output: string }) => void) => {
      const result = { check, status: 'cancelled' as const, exitCode: 143, durationMs: 20, output: 'Cancellation requested' };
      onComplete(result);
      return { approvalId, ...result, startedAt: new Date().toISOString() };
    });
    const row = store.createToolApproval({ toolName: 'mycomind_workspace_run_check', risk: 'medium',
      description: 'Run fixed tests.', reason: 'Verify cancellation.', args: { check: 'full-tests' } });
    const result = await manager.approveAndExecute(row.id);
    expect(result.approval?.status).toBe('cancelled');
    expect(JSON.parse(result.approval!.result_json!)).toMatchObject({ status: 'cancelled', exitCode: 143 });
    expect(manager.getApprovals('cancelled').some(item => item.id === row.id)).toBe(true);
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
    expect(mocks.startWorkspaceCheck).not.toHaveBeenCalled();
  });
});

afterAll(async () => {
  store.approvalDb.close();
  await Promise.all([rm(approvalDbPath, { force: true }), rm(approvalDbPath + '-wal', { force: true }), rm(approvalDbPath + '-shm', { force: true })]);
});
