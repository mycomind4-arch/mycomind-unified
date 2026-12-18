import { Codex, type ThreadEvent } from '@openai/codex-sdk';
import type { AdapterEvent } from './fake';
import { codexMcpServers } from '../plugin-manager';

export async function* runCodexAdapter(
  prompt: string,
  workingDirectory: string,
  existingThreadId: string | null,
  signal: AbortSignal,
  onThreadId: (threadId: string) => void,
  selectedModel?: string
): AsyncGenerator<AdapterEvent> {
  const previousProjectPath = process.env.MYCOMIND_PROJECT_PATH;
  process.env.MYCOMIND_PROJECT_PATH = workingDirectory;
  try {
    const mcpServers = codexMcpServers();
    const codexConfig = {
      skills: { max_context_tokens: 10000 },
      ...(Object.keys(mcpServers).length ? { mcp_servers: mcpServers } : {})
    };
    const codex = new Codex({ config: codexConfig as never });
    const options = {
      workingDirectory,
      model: selectedModel?.trim() || process.env.MYCOMIND_CODEX_MODEL?.trim() || undefined,
      sandboxMode: 'workspace-write' as const,
      approvalPolicy: 'on-request' as const,
      networkAccessEnabled: false,
      threadSource: 'mycomind-unified'
    };
    const thread = existingThreadId ? codex.resumeThread(existingThreadId, options) : codex.startThread(options);
    const pluginIds = Object.keys(mcpServers);
    const agentPrompt = pluginIds.length
      ? `MycoMind connected integrations are available through MCP tools: ${pluginIds.join(', ')}. For UI and engine work, search and inspect the MycoMind library before creating equivalents. Stage only the relevant library item into this project, preserve licenses, and do not execute imported code without inspecting its scripts and dependencies. Use Original MycoMind tools when their schemas fit the task; consult mycomind_original_tools_catalog for availability. Low-risk, non-blocked original tools are directly available. For a necessary medium/high-risk tool, inspect its catalog schema and submit the exact arguments plus a clear reason using mycomind_request_tool_approval. This only creates a pending request; it does not execute. The user must review and approve the exact request in MycoMind Approvals. Never request approval for blocked tools, never claim an action ran while it is pending, and never treat one approval as blanket permission. Never expose credentials.\\n\\nUser request: ${prompt}`
      : prompt;
    const { events } = await thread.runStreamed(agentPrompt, { signal });
    for await (const event of events) {
      if (event.type === 'thread.started') onThreadId(event.thread_id);
      const mapped = mapCodexEvent(event);
      if (mapped?.kind === 'error') throw new Error(mapped.payload.message);
      if (mapped) yield mapped;
    }
  } finally {
    if (previousProjectPath === undefined) delete process.env.MYCOMIND_PROJECT_PATH;
    else process.env.MYCOMIND_PROJECT_PATH = previousProjectPath;
  }
}

function mapCodexEvent(event: ThreadEvent): AdapterEvent | null {
  if (event.type === 'error') return { kind: 'error', payload: { message: event.message } };
  if (event.type === 'turn.failed') return { kind: 'error', payload: { message: event.error.message } };
  if (event.type === 'item.completed' || event.type === 'item.updated' || event.type === 'item.started') {
    const item = event.item;
    if (item.type === 'agent_message') return event.type === 'item.completed' ? { kind: 'message', payload: { text: item.text } } : null;
    if (item.type === 'command_execution') {
      return { kind: 'command', payload: { command: item.command, status: item.status === 'in_progress' ? 'started' : item.status, output: item.aggregated_output, exitCode: item.exit_code } };
    }
    if (item.type === 'file_change' && event.type === 'item.completed') {
      return { kind: 'file_change', payload: { changes: item.changes.map(change => ({ path: change.path, kind: change.kind })) } };
    }
    if (item.type === 'error') return { kind: 'error', payload: { message: item.message } };
  }
  return null;
}
