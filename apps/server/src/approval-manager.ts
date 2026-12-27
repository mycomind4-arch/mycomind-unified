import { executeApprovedDeletion, inspectApprovedDeletion } from './providers/local-filesystem';
import { callPluginTool, callProjectMcpTool, getPluginTools } from './plugin-manager';
import { classifyConnectedToolRisk, toolSchemaFingerprint } from './tool-risk';
import { expireToolApproval, failApprovedToolApproval, finishToolApproval, getToolApproval, listToolApprovals, transitionToolApproval } from './approval-store';
import { cancelWorkspaceCheckProcess, getWorkspaceCheckProcess, startApprovedWorkspaceCheck } from './workspace-checks';
import { executeApprovedDocumentRemoteApproval } from './providers/document-tools';
import { getLocalProcessByApprovalId, startApprovedLocalProcess, stopLocalProcess } from './providers/local-process-manager';
import { pressNativeDesktopElement, sendNativeDesktopInput, setNativeDesktopElementValue } from './providers/native-desktop-control';
import { browserAgentAct } from './providers/embedded-browser';

export function getApprovals(status = 'pending') {
  if (status !== 'all' && !['pending','approved','rejected','executing','executed','failed','cancelled','expired'].includes(status)) throw new Error('Invalid approval status.');
  const rows = listToolApprovals(status);
  for (const row of rows) if (row.status === 'pending' && row.expires_at <= new Date().toISOString()) expireToolApproval(row.id);
  return listToolApprovals(status).map(row => {
    if (row.tool_name === 'mycomind_workspace_run_check') return { ...row, process: getWorkspaceCheckProcess(row.id) };
    if (row.tool_name === 'mycomind_local_process_start') {
      const process = getLocalProcessByApprovalId(row.id);
      return { ...(getToolApproval(row.id) || row), process };
    }
    return row;
  });
}
export function rejectApproval(id: string) {
  const row = getToolApproval(id);
  if (!row) throw new Error('Approval request not found.');
  if (row.status !== 'pending') throw new Error('This approval is no longer pending.');
  if (!transitionToolApproval(id, 'pending', 'rejected', true)) throw new Error('This approval expired or was already decided.');
  return getToolApproval(id);
}
export function cancelApprovedWorkspaceCheck(id: string) {
  const row = getToolApproval(id);
  if (!row || row.tool_name !== 'mycomind_workspace_run_check') throw new Error('Workspace check approval not found.');
  if (row.status !== 'executing') throw new Error('This workspace check is not running.');
  const process = cancelWorkspaceCheckProcess(id);
  if (!process || process.status !== 'running') throw new Error('Workspace check is no longer active.');
  return process;
}
export function cancelApprovedProcess(id: string) {
  const row = getToolApproval(id);
  if (!row || row.status !== 'executing') throw new Error('This approved process is not running.');
  if (row.tool_name === 'mycomind_workspace_run_check') {
    const process = cancelWorkspaceCheckProcess(id);
    if (!process || process.status !== 'running') throw new Error('Workspace check is no longer active.');
    return process;
  }
  if (row.tool_name === 'mycomind_local_process_start') {
    const process = getLocalProcessByApprovalId(id);
    if (!process || process.status !== 'running') throw new Error('Local process is no longer active.');
    return stopLocalProcess(process.processId);
  }
  throw new Error('This approval does not represent a cancellable process.');
}

export async function approveAndExecute(id: string) {
  const row = getToolApproval(id);
  if (!row) throw new Error('Approval request not found.');
  if (row.status !== 'pending') throw new Error('This approval is no longer pending.');
  if (row.expires_at <= new Date().toISOString()) { expireToolApproval(id); throw new Error('This approval request expired. Ask the agent to submit it again.'); }
  if (!transitionToolApproval(id, 'pending', 'approved', true)) throw new Error('This approval expired or was already decided.');
  if (row.tool_name === 'mycomind_filesystem_delete_file') {
    if (!transitionToolApproval(id, 'approved', 'executing')) throw new Error('Deletion approval could not be consumed.');
    try {
      const snapshot = JSON.parse(row.args_json) as Awaited<ReturnType<typeof inspectApprovedDeletion>>;
      const result = await executeApprovedDeletion(snapshot);
      finishToolApproval(id, 'executed', result);
      return { approval: getToolApproval(id), result };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Deletion failed.';
      finishToolApproval(id, 'failed', null, message);
      throw new Error(message);
    }
  }
  if (row.tool_name === 'mycomind_browser_agent_act') {
    if (!transitionToolApproval(id, 'approved', 'executing')) throw new Error('This Stagehand browser approval could not be consumed.');
    try {
      const args = JSON.parse(row.args_json) as { instruction: string; pageFingerprint: string };
      const result = await browserAgentAct(args.instruction, args.pageFingerprint);
      finishToolApproval(id, 'executed', result);
      return { approval: getToolApproval(id), result };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Approved Stagehand browser action failed.';
      finishToolApproval(id, 'failed', null, message);
      throw new Error(message);
    }
  }
  if (row.tool_name === 'mycomind_desktop_input') {
    if (!transitionToolApproval(id, 'approved', 'executing')) throw new Error('This desktop-input approval could not be consumed.');
    try {
      const args = JSON.parse(row.args_json) as { app: string; windowIndex: number; windowId: number; windowTitle: string; windowIdentifier: string; action: string; arg1: string; arg2: string };
      const result = await sendNativeDesktopInput(args.app, args.windowIndex, args.windowId, args.windowTitle, args.windowIdentifier, args.action, args.arg1, args.arg2);
      finishToolApproval(id, 'executed', result);
      return { approval: getToolApproval(id), result };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Approved native desktop input failed.';
      finishToolApproval(id, 'failed', null, message);
      throw new Error(message);
    }
  }
  if (row.tool_name === 'mycomind_desktop_text_enter') {
    if (!transitionToolApproval(id, 'approved', 'executing')) throw new Error('This desktop text-entry approval could not be consumed.');
    try {
      const args = JSON.parse(row.args_json) as { app: string; path: number[]; fingerprint: Record<string, string>; text: string };
      const result = await setNativeDesktopElementValue(args.app, args.path, args.fingerprint, args.text);
      finishToolApproval(id, 'executed', result);
      return { approval: getToolApproval(id), result };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Approved desktop text entry failed.';
      finishToolApproval(id, 'failed', null, message);
      throw new Error(message);
    }
  }
  if (row.tool_name === 'mycomind_desktop_element_press') {
    if (!transitionToolApproval(id, 'approved', 'executing')) throw new Error('This desktop-control approval could not be consumed.');
    try {
      const args = JSON.parse(row.args_json) as { app: string; path: number[]; fingerprint: Record<string, string> };
      const result = await pressNativeDesktopElement(args.app, args.path, args.fingerprint);
      finishToolApproval(id, 'executed', result);
      return { approval: getToolApproval(id), result };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Approved desktop control failed.';
      finishToolApproval(id, 'failed', null, message);
      throw new Error(message);
    }
  }
  if (row.tool_name === 'mycomind_workspace_run_check') {
    if (!transitionToolApproval(id, 'approved', 'executing')) throw new Error('This workspace check approval could not be consumed.');
    try {
      const args = JSON.parse(row.args_json) as Record<string, unknown>;
      const process = await startApprovedWorkspaceCheck(String(args.check || ''), id, result => {
        finishToolApproval(id, result.status === 'passed' ? 'executed' : result.status === 'cancelled' ? 'cancelled' : 'failed', result, result.status === 'failed' || result.status === 'cancelled' ? result.output : undefined);
      });
      return { approval: getToolApproval(id), process };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Approved workspace check failed.';
      finishToolApproval(id, 'failed', null, message);
      throw new Error(message);
    }
  }
  if (row.tool_name === 'mycomind_local_process_start') {
    if (!transitionToolApproval(id, 'approved', 'executing')) throw new Error('This local process approval could not be consumed.');
    try {
      const args = JSON.parse(row.args_json) as import('./providers/local-process-manager').LocalProcessRequest;
      const process = await startApprovedLocalProcess(args, id, result => {
        finishToolApproval(id, result.status === 'succeeded' ? 'executed' : result.status === 'cancelled' ? 'cancelled' : 'failed', result, result.status === 'failed' || result.status === 'timed_out' || result.status === 'interrupted' ? result.output : undefined);
      });
      return { approval: getToolApproval(id), process };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Approved local process failed to start.';
      finishToolApproval(id, 'failed', null, message);
      throw new Error(message);
    }
  }
  if (row.plugin_id && row.plugin_tool_name) {
    if (!transitionToolApproval(id, 'approved', 'executing')) throw new Error('This connected-plugin approval could not be consumed.');
    try {
      const tools = await getPluginTools(row.plugin_id) as Array<{ name: string; description: string; inputSchema: unknown }>;
      const spec = tools.find(tool => tool.name === row.plugin_tool_name);
      if (!spec) throw new Error('The connected plugin no longer exposes the approved tool.');
      if (row.tool_schema_hash && toolSchemaFingerprint(spec.inputSchema) !== row.tool_schema_hash) throw new Error('The connected tool schema changed after approval; request a new approval.');
      const currentRisk = classifyConnectedToolRisk(spec.name, spec.description);
      const riskRank = { low: 0, medium: 1, high: 2 } as const;
      if (riskRank[currentRisk] > riskRank[row.risk]) throw new Error('The connected tool risk increased after approval; request a new approval.');
      const args = JSON.parse(row.args_json) as Record<string, unknown>;
      const result = (row.project_id && row.project_id !== 'global'
        ? await callProjectMcpTool(row.project_id, row.plugin_id, row.plugin_tool_name, args)
        : await callPluginTool(row.plugin_id, row.plugin_tool_name, args)) as { isError?: boolean; content?: Array<{ text?: string }> };
      if (result?.isError) throw new Error(result.content?.map(item => item.text || '').join('\n') || 'Connected plugin returned an error.');
      finishToolApproval(id, 'executed', result);
      return { approval: getToolApproval(id), result };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Approved connected-plugin action failed.';
      finishToolApproval(id, 'failed', null, message);
      throw new Error(message);
    }
  }
  if (row.tool_name === 'mycomind_document_remote_extract' || row.tool_name === 'mycomind_document_remote_visual_analyze') {
    if (!transitionToolApproval(id, 'approved', 'executing')) throw new Error('This remote document approval could not be consumed.');
    try {
      const result = await executeApprovedDocumentRemoteApproval(id);
      finishToolApproval(id, 'executed', result);
      return { approval: getToolApproval(id), result };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Approved remote document processing failed.';
      finishToolApproval(id, 'failed', null, message);
      throw new Error(message);
    }
  }
  try {
    const result = await callPluginTool('original-tools', 'mycomind_execute_approved_tool', { approvalId: id }) as { isError?: boolean; content?: { type: string; text?: string }[] };
    if (result?.isError) throw new Error(result.content?.map(item => item.text || '').join('\n') || 'Approved tool execution failed.');
    return { approval: getToolApproval(id), result };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Approved tool execution failed.';
    failApprovedToolApproval(id, message);
    throw new Error(message);
  }
}
