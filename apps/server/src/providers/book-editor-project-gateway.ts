import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport, getDefaultEnvironment } from '@modelcontextprotocol/sdk/client/stdio.js';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { homedir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bookEditorProjectStoragePath, isBookEditorProjectTool } from '../book-editor-policy';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../../../');
const projectId = process.argv[2];
if (!projectId) throw new Error('A valid MycoMind project ID is required for Book Editor access.');

// Every project gets a separate manuscript directory. The gateway never falls
// back to the shared Book Studio library.
const booksDir = bookEditorProjectStoragePath(
  process.env.MYCOMIND_HOME || resolve(homedir(), '.mycomind'),
  projectId,
);
const tsxCli = resolve(root, 'node_modules/tsx/dist/cli.mjs');
const entry = resolve(root, 'apps/book-editor-mcp/src/index.ts');
const childTransport = new StdioClientTransport({
  command: process.execPath,
  args: [tsxCli, entry],
  env: {
    ...getDefaultEnvironment(),
    MYCOMIND_BOOKS_DIR: booksDir,
    ...(process.env.MYCOMIND_ALLOWED_FILE_HOSTS ? { MYCOMIND_ALLOWED_FILE_HOSTS: process.env.MYCOMIND_ALLOWED_FILE_HOSTS } : {}),
  },
  stderr: 'pipe',
});
const client = new Client({ name: 'mycomind-book-editor-project-client', version: '0.2.0' });
const gateway = new Server(
  { name: 'mycomind-book-editor-project-gateway', version: '0.2.0' },
  { capabilities: { tools: { listChanged: false } } },
);

await client.connect(childTransport);
const upstream = await client.listTools();
const tools = upstream.tools.filter(tool => isBookEditorProjectTool(tool.name));
const allowedNames = new Set(tools.map(tool => tool.name));

gateway.setRequestHandler(ListToolsRequestSchema, async () => ({ tools }));
gateway.setRequestHandler(CallToolRequestSchema, async request => {
  const { name, arguments: args } = request.params;
  if (!allowedNames.has(name)) {
    return {
      isError: true,
      content: [{ type: 'text', text: 'This Book Editor tool is not enabled for the current MycoMind project.' }],
    };
  }
  return client.callTool({ name, arguments: args ?? {} });
});

// Forward descriptors unchanged, including openai/fileParams on the chat-PDF
// import tool. Hosts that support this extension can pass an authorized file.
await gateway.connect(new StdioServerTransport());

const shutdown = async () => {
  await gateway.close().catch(() => {});
  await client.close().catch(() => {});
  await childTransport.close().catch(() => {});
};
process.once('SIGINT', () => { void shutdown().finally(() => process.exit(0)); });
process.once('SIGTERM', () => { void shutdown().finally(() => process.exit(0)); });
