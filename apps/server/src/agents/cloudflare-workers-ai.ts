import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { completeCloudflareWorkersAIChatTurn, providerStatus, type CloudflareToolDefinition } from '../ai-provider';
import { codexMcpServers, pluginProcessEnvironment } from '../plugin-manager';
import type { AdapterEvent } from './fake';

type McpTool = { name: string; description?: string; inputSchema?: unknown };
type GatewayConfig = { command: string; args: string[]; env_vars: string[] };

function selectTools(tools: McpTool[], prompt: string): McpTool[] {
  const tokens = [...new Set(prompt.toLowerCase().split(/[^a-z0-9]+/).filter(token => token.length > 2))];
  const core = /^(mycomind_(filesystem|local_process|browser|desktop|memory|workspace)_)/;
  const ranked = tools.filter(tool => /^[a-zA-Z0-9_-]{1,64}$/.test(tool.name) && tool.inputSchema && typeof tool.inputSchema === 'object')
    .map((tool, index) => {
      const name = tool.name.toLowerCase().replace(/[_-]+/g, ' ');
      const description = String(tool.description || '').toLowerCase();
      let score = core.test(tool.name) ? 20 : 0;
      for (const token of tokens) {
        if (name.split(/\s+/).includes(token)) score += 5;
        else if (description.includes(token)) score += 1;
      }
      return { tool, index, score };
    });
  return ranked.sort((a, b) => b.score - a.score || a.index - b.index).slice(0, 128).map(item => item.tool);
}

function toDefinitions(tools: McpTool[]): CloudflareToolDefinition[] {
  return tools.map(tool => ({
    type: 'function',
    function: {
      name: tool.name,
      description: String(tool.description || `MyCoMind capability: ${tool.name}`).slice(0, 1200),
      parameters: tool.inputSchema as Record<string, unknown>
    }
  }));
}

function toolOutput(result: { isError?: boolean; content?: Array<{ type?: string; text?: string }> }) {
  const content = (result.content || []).filter(item => item.type === 'text' || item.text).map(item => item.text || '').join('\n');
  return (result.isError ? 'Tool error: ' : '') + (content || JSON.stringify(result)).slice(0, 14000);
}

/** Cloudflare fallback uses the same authenticated, permission-aware native MCP gateway as Codex. */
export async function* runCloudflareWorkersAIAdapter(
  prompt: string,
  signal: AbortSignal,
  workspaceContext: string,
  taskHandoffId?: string
): AsyncGenerator<AdapterEvent> {
  if (!providerStatus().cloudflareWorkersAI.connected) throw new Error('Cloudflare Workers AI is not connected.');
  if (signal.aborted) throw new DOMException('Run cancelled', 'AbortError');

  const servers = codexMcpServers(workspaceContext, taskHandoffId);
  const gateway = servers.mycomind_local_gateway as GatewayConfig | undefined;
  if (!gateway) throw new Error('MyCoMind native tool gateway is unavailable for this workspace.');

  const transport = new StdioClientTransport({
    command: gateway.command,
    args: gateway.args,
    env: pluginProcessEnvironment(gateway.env_vars),
    stderr: 'pipe'
  });
  const client = new Client({ name: 'mycomind-cloudflare-agent', version: '1.0.0' });
  try {
    await client.connect(transport);
    const discovered = await client.listTools();
    const selectedTools = selectTools(discovered.tools as McpTool[], prompt);
    if (!selectedTools.length) throw new Error('The native tool gateway returned no usable tools; refusing to run a tool-less development fallback.');
    const definitions = toDefinitions(selectedTools);
    const toolMap = new Map(selectedTools.map(tool => [tool.name, tool]));
    const history: Array<Record<string, unknown>> = [
      {
        role: 'system',
        content: [
          'You are MyCoMind, continuing an interrupted development or work task after another AI provider became unavailable.',
          'You have the same MyCoMind native MCP gateway used by the primary coding agent. Use its filesystem, process, browser, desktop, memory, workspace and connected-plugin tools as needed.',
          'Inspect before changing anything. Preserve existing work. Use only the approved workspace roots and existing safety/approval controls.',
          'For consequential, destructive, external, publishing or deployment actions, rely on the gateway approval workflow. Never claim an action succeeded unless its tool result confirms success.',
          'Continue the supplied task; do not restart from scratch or invent prior progress. If a tool is unavailable or approval is required, explain that accurately.'
        ].join('\n')
      },
      { role: 'user', content: prompt.slice(0, 30000) }
    ];

    let toolCalls = 0;
    for (let turn = 0; turn < 6; turn++) {
      if (signal.aborted) throw new DOMException('Run cancelled', 'AbortError');
      const assistant = await completeCloudflareWorkersAIChatTurn(history as never, definitions, 'auto', signal);
      history.push(assistant as unknown as Record<string, unknown>);
      if (!assistant.tool_calls.length) {
        const answer = assistant.content.trim();
        if (!answer) throw new Error('Cloudflare Workers AI returned no final text.');
        yield { kind: 'message', payload: { text: answer } };
        return;
      }

      for (const call of assistant.tool_calls) {
        if (signal.aborted) throw new DOMException('Run cancelled', 'AbortError');
        toolCalls += 1;
        const name = call.function.name;
        const target = toolMap.get(name);
        if (!target) {
          history.push({ role: 'tool', tool_call_id: call.id, content: 'Tool unavailable: it was not exposed by the current native gateway.' });
          continue;
        }
        let args: Record<string, unknown>;
        try {
          const parsed = JSON.parse(call.function.arguments || '{}');
          if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Tool arguments must be a JSON object.');
          args = parsed as Record<string, unknown>;
        } catch (error) {
          history.push({ role: 'tool', tool_call_id: call.id, content: `Invalid tool arguments: ${error instanceof Error ? error.message : 'invalid JSON'}` });
          continue;
        }

        yield { kind: 'command', payload: { command: `MyCoMind tool: ${name}`, status: 'started' } };
        try {
          const result = await client.callTool({ name, arguments: args });
          const output = toolOutput(result as { isError?: boolean; content?: Array<{ type?: string; text?: string }> });
          history.push({ role: 'tool', tool_call_id: call.id, content: output });
          yield { kind: 'command', payload: { command: `MyCoMind tool: ${name}`, status: result.isError ? 'failed' : 'completed', output: output.slice(0, 5000) } };
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Tool execution failed.';
          history.push({ role: 'tool', tool_call_id: call.id, content: `Tool execution failed: ${message}` });
          yield { kind: 'command', payload: { command: `MyCoMind tool: ${name}`, status: 'failed', output: message.slice(0, 1000) } };
        }
      }
      if (toolCalls >= 18) break;
    }
    yield { kind: 'message', payload: { text: 'I reached the bounded tool-execution limit before producing a final answer. The completed tool results are preserved in this turn; tell me to continue to resume from them.' } };
  } finally {
    await client.close().catch(() => {});
    await transport.close().catch(() => {});
  }
}
