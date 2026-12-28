import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  connect: vi.fn(), listTools: vi.fn(), callTool: vi.fn(), clientClose: vi.fn(), transportClose: vi.fn(),
  complete: vi.fn(), transportOptions: vi.fn()
}));

vi.mock('@modelcontextprotocol/sdk/client/index.js', () => ({
  Client: class {
    connect = mocks.connect;
    listTools = mocks.listTools;
    callTool = mocks.callTool;
    close = mocks.clientClose;
    constructor(_options: unknown) {}
  }
}));
vi.mock('@modelcontextprotocol/sdk/client/stdio.js', () => ({
  StdioClientTransport: class {
    close = mocks.transportClose;
    constructor(options: unknown) { mocks.transportOptions(options); }
  }
}));
vi.mock('../ai-provider', () => ({
  providerStatus: () => ({ cloudflareWorkersAI: { connected: true } }),
  completeCloudflareWorkersAIChatTurn: mocks.complete
}));
vi.mock('../plugin-manager', () => ({
  codexMcpServers: (workspace: string, handoff?: string) => ({ mycomind_local_gateway: { command: 'node', args: ['gateway.js', workspace.startsWith('project:') ? workspace.slice('project:'.length) : workspace, handoff || ''], env_vars: ['HOME'] } }),
  pluginProcessEnvironment: () => ({ HOME: '/tmp/mycomind-test' })
}));

import { runCloudflareWorkersAIAdapter } from './cloudflare-workers-ai';

beforeEach(() => {
  vi.clearAllMocks();
  mocks.connect.mockResolvedValue(undefined);
  mocks.clientClose.mockResolvedValue(undefined);
  mocks.transportClose.mockResolvedValue(undefined);
  mocks.listTools.mockResolvedValue({ tools: [
    { name: 'mycomind_filesystem_list_roots', description: 'List approved local filesystem roots.', inputSchema: { type: 'object', properties: {} } },
    { name: 'mycomind_local_process_start', description: 'Run an approved local process.', inputSchema: { type: 'object', properties: { executable: { type: 'string' } } } },
    { name: 'mycomind_browser_inspect', description: 'Inspect the shared browser.', inputSchema: { type: 'object', properties: {} } },
    { name: 'mycomind_desktop_apps_list', description: 'List native desktop applications.', inputSchema: { type: 'object', properties: {} } }
  ] });
  mocks.callTool.mockResolvedValue({ isError: false, content: [{ type: 'text', text: 'Approved root: MyCoMind Unified' }] });
});

describe('Cloudflare Workers AI native-agent fallback', () => {
  it('uses the same MyCoMind MCP gateway and executes native filesystem tools', async () => {
    mocks.complete
      .mockResolvedValueOnce({ role: 'assistant', content: '', tool_calls: [{ id: 'call-1', type: 'function', function: { name: 'mycomind_filesystem_list_roots', arguments: '{}' } }] })
      .mockResolvedValueOnce({ role: 'assistant', content: 'I inspected the approved MyCoMind workspace.', tool_calls: [] });

    const events = [];
    for await (const event of runCloudflareWorkersAIAdapter('Inspect the project workspace.', new AbortController().signal, 'project:my-project', 'handoff-1')) events.push(event);

    expect(mocks.transportOptions).toHaveBeenCalledWith(expect.objectContaining({ command: 'node', args: ['gateway.js', 'my-project', 'handoff-1'], env: { HOME: '/tmp/mycomind-test' } }));
    expect(mocks.listTools).toHaveBeenCalledTimes(1);
    expect(mocks.complete).toHaveBeenCalledTimes(2);
    expect(mocks.complete.mock.calls[0][1].map((tool: any) => tool.function.name)).toContain('mycomind_filesystem_list_roots');
    expect(mocks.complete.mock.calls[0][1].map((tool: any) => tool.function.name)).toContain('mycomind_local_process_start');
    expect(mocks.callTool).toHaveBeenCalledWith({ name: 'mycomind_filesystem_list_roots', arguments: {} });
    expect(events).toEqual(expect.arrayContaining([
      expect.objectContaining({ kind: 'command', payload: expect.objectContaining({ status: 'started' }) }),
      expect.objectContaining({ kind: 'command', payload: expect.objectContaining({ status: 'completed', output: 'Approved root: MyCoMind Unified' }) }),
      expect.objectContaining({ kind: 'message', payload: { text: 'I inspected the approved MyCoMind workspace.' } })
    ]));
    expect(mocks.clientClose).toHaveBeenCalledTimes(1);
    expect(mocks.transportClose).toHaveBeenCalledTimes(1);
  });
});
