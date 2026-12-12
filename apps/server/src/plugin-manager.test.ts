import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';

let manager: typeof import('./plugin-manager');
let tempDir = '';
beforeAll(async () => {
  tempDir = mkdtempSync(join(tmpdir(), 'mycomind-plugin-test-'));
  process.env.MYCOMIND_DB_PATH = join(tempDir, 'db.sqlite');
  manager = await import('./plugin-manager');
}, 30000);
afterAll(() => { if (tempDir) rmSync(tempDir, { recursive: true, force: true }); });

describe('MCP plugin manager', () => {
  it('connects to a local MCP server, discovers tools and invokes one', async () => {
    const source = `import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'; import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'; import { z } from 'zod'; const server = new McpServer({name:'test-server',version:'1.0.0'}); server.registerTool('echo',{description:'Echo input text',inputSchema:{text:z.string()}},async ({text})=>({content:[{type:'text',text}]})); await server.connect(new StdioServerTransport());`;
    const id = 'mcp-test-' + randomUUID().slice(0, 8);
    manager.savePlugin({ id, name: 'Test MCP', command: process.execPath, args: ['--input-type=module', '-e', source] });
    try {
      const connected = await manager.connectPlugin(id);
      expect(connected.tools.map(tool => tool.name)).toContain('echo');
      expect(manager.codexMcpServers()).toHaveProperty(id);
      const result = await manager.callPluginTool(id, 'echo', { text: 'MCP invocation passed' });
      expect(JSON.stringify(result)).toContain('MCP invocation passed');
      await manager.disconnectPlugin(id);
      expect(manager.codexMcpServers()).not.toHaveProperty(id);
    } finally { await manager.removePlugin(id); }
  }, 30000);

  it('connects to the Google Drive MCP bridge and discovers read-only tools without credentials', async () => {
    const id = 'drive-test-' + randomUUID().slice(0, 8);
    const cli = join(process.cwd(), 'node_modules/tsx/dist/cli.mjs');
    const script = join(process.cwd(), 'apps/server/src/providers/google-drive-mcp.ts');
    manager.savePlugin({ id, name: 'Drive MCP test', command: process.execPath, args: [cli, script], envKeys: ['PATH', 'HOME'] });
    try {
      const connected = await manager.connectPlugin(id);
      const names = connected.tools.map(tool => tool.name);
      expect(names).toContain('search_files');
      expect(names).toContain('list_recent_files');
      expect(names).toContain('read_file_content');
    } finally { await manager.removePlugin(id); }
  }, 30000);
});
