import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport, getDefaultEnvironment } from '@modelcontextprotocol/sdk/client/stdio.js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { dirname, resolve } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { bookEditorProjectStoragePath } from '../book-editor-policy';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../../../');
const projectId = process.argv[2];
if (!projectId) throw new Error('A valid MycoMind project ID is required for Book Editor access.');
// Each project receives a physically separate Book Editor data directory.
// The gateway never falls back to the shared global Book Editor library.
process.env.MYCOMIND_BOOKS_DIR = bookEditorProjectStoragePath(process.env.MYCOMIND_HOME || resolve(homedir(), '.mycomind'), projectId);
const tsxCli = resolve(root, 'node_modules/tsx/dist/cli.mjs');
const entry = resolve(root, 'apps/book-editor-mcp/src/index.ts');
const env = { ...getDefaultEnvironment(), MYCOMIND_BOOKS_DIR: process.env.MYCOMIND_BOOKS_DIR! };
const childTransport = new StdioClientTransport({
  command: process.execPath,
  args: [tsxCli, entry],
  env,
  stderr: 'pipe',
});
const client = new Client({ name: 'mycomind-book-editor-readonly-proxy', version: '0.1.0' });
const proxy = new McpServer({ name: 'mycomind-book-editor-project-gateway', version: '0.1.0' });

await client.connect(childTransport);

const bookId = z.string().uuid();
const sectionId = z.string().uuid();
proxy.registerTool('book.list', {
  title: 'List imported books',
  description: 'List manuscripts available to the authorized Book Studio project.',
  inputSchema: {},
}, async () => client.callTool({ name: 'book.list', arguments: {} }));

proxy.registerTool('book.get_outline', {
  title: 'Read book outline',
  description: 'Read manuscript metadata and ordered section outline.',
  inputSchema: { bookId },
}, async ({ bookId }) => client.callTool({ name: 'book.get_outline', arguments: { bookId } }));

proxy.registerTool('book.read_section', {
  title: 'Read manuscript section',
  description: 'Read the complete editable content of one manuscript section.',
  inputSchema: { bookId, sectionId },
}, async ({ bookId, sectionId }) => client.callTool({ name: 'book.read_section', arguments: { bookId, sectionId } }));

proxy.registerTool('book.list_revisions', {
  title: 'List book revisions',
  description: 'List saved reversible manuscript snapshots.',
  inputSchema: { bookId },
}, async ({ bookId }) => client.callTool({ name: 'book.list_revisions', arguments: { bookId } }));

proxy.registerTool('book.export_djbook', {
  title: 'Export Book Studio manuscript',
  description: 'Export a read-only native .djbook copy.',
  inputSchema: { bookId },
}, async ({ bookId }) => client.callTool({ name: 'book.export_djbook', arguments: { bookId } }));

proxy.registerTool('book.export_markdown', {
  title: 'Export manuscript as Markdown',
  description: 'Export a read-only Markdown copy of the current manuscript.',
  inputSchema: { bookId },
}, async ({ bookId }) => client.callTool({ name: 'book.export_markdown', arguments: { bookId } }));

// The gateway must expose its own MCP server over stdio; connecting only the
// upstream client leaves Codex with no tools to discover.
await proxy.connect(new StdioServerTransport());

const shutdown = async () => {
  await proxy.close().catch(() => {});
  await client.close().catch(() => {});
  await childTransport.close().catch(() => {});
};
process.once('SIGINT', () => { void shutdown().finally(() => process.exit(0)); });
process.once('SIGTERM', () => { void shutdown().finally(() => process.exit(0)); });
