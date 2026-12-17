import './config/paths';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { getDefaultEnvironment } from '@modelcontextprotocol/sdk/client/stdio.js';
import { sqlite } from './db';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { homedir } from 'node:os';
import { clearGoogleDriveCredentials } from './google-drive-auth';
import { canExposePluginToProject, isBookEditorReadOnlyTool } from './book-editor-policy';

type PluginRow = { id: string; name: string; command: string; args_json: string; env_keys_json: string; enabled: number; created_at: string };
type PluginInput = { id?: string; name?: string; command?: string; args?: string[]; envKeys?: string[] };
type LiveConnection = { client: Client; transport: StdioClientTransport };
const live = new Map<string, LiveConnection>();
const projectRoot = process.cwd();
const tsxCli = resolve(projectRoot, 'node_modules/tsx/dist/cli.mjs');
const originalRoot = resolve(process.env.MYCOMIND_ORIGINAL_ROOT || resolve(homedir(), 'Standalone'));

process.env.MYCOMIND_LIBRARY_ROOT ||= resolve(originalRoot, 'library');
process.env.MYCOMIND_LIBRARY_INDEX ||= resolve(projectRoot, 'packages/component-foundry/library-index.json');
process.env.MYCOMIND_TOOLS_RUNTIME ||= resolve(projectRoot, 'third_party/mycomind-manus-runtime/mycomind_tool_runtime.py');
process.env.MYCOMIND_PYTHON ||= resolve(originalRoot, '.venv/bin/python');
process.env.MYCOMIND_DATA_DIR ||= resolve(process.env.MYCOMIND_HOME || resolve(homedir(), '.mycomind'), 'original-tools-data');
process.env.MYCOMIND_APPROVAL_DB ||= resolve(process.env.MYCOMIND_HOME || resolve(homedir(), '.mycomind'), 'approvals.sqlite');
process.env.MYCOMIND_PUBLIC_DIR ||= resolve(process.env.MYCOMIND_HOME || resolve(homedir(), '.mycomind'), 'original-tools-public');
process.env.MYCOMIND_PROJECT_PATH ||= resolve(process.env.MYCOMIND_HOME || resolve(homedir(), '.mycomind'), 'tool-workspace');
process.env.MYCOMIND_PROJECTS_ROOT ||= resolve(projectRoot, 'workspace/projects');
function ensureGitHubToken() {
  if (process.env.GITHUB_TOKEN) return;
  try {
    const token = execFileSync('gh', ['auth', 'token'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 5000 }).trim();
    if (token) process.env.GITHUB_TOKEN = token;
  } catch { /* GitHub tools remain unavailable until gh auth login. */ }
}

function rows(): PluginRow[] { return sqlite.prepare('SELECT * FROM plugins ORDER BY name COLLATE NOCASE').all() as PluginRow[]; }
function envFor(keys: string[]): Record<string, string> {
  const base = getDefaultEnvironment();
  const env: Record<string, string> = {};
  for (const key of ['PATH', 'HOME', 'TMPDIR', 'TEMP', 'TMP', 'LANG', 'LC_ALL', 'USER', 'LOGNAME', 'SHELL']) if (process.env[key]) env[key] = process.env[key]!;
  for (const key of keys) {
    if (!/^[A-Z_][A-Z0-9_]*$/i.test(key)) throw new Error(`Invalid environment variable name: ${key}`);
    const value = process.env[key];
    if (!value) throw new Error(`Environment variable ${key} is not set in MycoMind's server environment.`);
    env[key] = value;
  }
  return { ...base, ...env };
}
function publicRow(row: PluginRow) {
  return { id: row.id, name: row.name, command: row.command, args: JSON.parse(row.args_json) as string[], envKeys: JSON.parse(row.env_keys_json) as string[], enabled: !!row.enabled, connected: live.has(row.id), createdAt: row.created_at };
}
export function listPlugins() { return rows().map(publicRow); }
export function getPlugin(id: string): PluginRow | undefined { return rows().find(row => row.id === id); }
export function savePlugin(input: PluginInput) {
  const name = String(input.name || '').trim().slice(0, 80);
  const command = String(input.command || '').trim().slice(0, 300);
  const args = Array.isArray(input.args) ? input.args.filter(x => typeof x === 'string').slice(0, 40).map(x => x.slice(0, 1000)) : [];
  const envKeys = Array.isArray(input.envKeys) ? [...new Set(input.envKeys.filter(x => typeof x === 'string').map(x => x.trim()))].slice(0, 20) : [];
  if (!name || !command) throw new Error('Plugin name and executable command are required.');
  if (/[\n\r\0]/.test(command) || args.some(x => /\0/.test(x))) throw new Error('Plugin command contains an invalid character.');
  const id = String(input.id || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')).slice(0, 64);
  if (!/^[a-z0-9][a-z0-9_-]*$/.test(id)) throw new Error('Plugin ID must use lowercase letters, numbers, hyphens or underscores.');
  sqlite.prepare(`INSERT INTO plugins (id,name,command,args_json,env_keys_json,enabled,created_at) VALUES (?,?,?,?,?,0,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,command=excluded.command,args_json=excluded.args_json,env_keys_json=excluded.env_keys_json`).run(id, name, command, JSON.stringify(args), JSON.stringify(envKeys), new Date().toISOString());
  return publicRow(getPlugin(id)!);
}
export async function connectPlugin(id: string) {
  const row = getPlugin(id); if (!row) throw new Error('Plugin not found.');
  await disconnectPlugin(id);
  const envKeys = JSON.parse(row.env_keys_json) as string[];
  const transport = new StdioClientTransport({ command: row.command, args: JSON.parse(row.args_json) as string[], env: envFor(envKeys), stderr: 'pipe' });
  const client = new Client({ name: 'mycomind-xx1', version: '0.1.0' });
  try {
    await client.connect(transport);
    live.set(id, { client, transport });
    sqlite.prepare('UPDATE plugins SET enabled=1 WHERE id=?').run(id);
    const tools = await client.listTools();
    return { plugin: publicRow(getPlugin(id)!), server: client.getServerVersion() || null, instructions: client.getInstructions() || null, tools: tools.tools.filter(tool => id !== 'book-editor' || isBookEditorReadOnlyTool(tool.name)).map(tool => ({ name: tool.name, description: tool.description || '', inputSchema: tool.inputSchema })) };
  } catch (error) { await transport.close().catch(() => {}); throw error; }
}
export async function disconnectPlugin(id: string) {
  const connection = live.get(id); if (connection) { live.delete(id); await connection.client.close().catch(() => {}); await connection.transport.close().catch(() => {}); }
  sqlite.prepare('UPDATE plugins SET enabled=0 WHERE id=?').run(id);
  return { id, connected: false };
}
export async function getPluginTools(id: string) {
  const connection = live.get(id); if (!connection) throw new Error('Connect this plugin before listing its tools.');
  const tools = await connection.client.listTools();
  return tools.tools.filter(tool => id !== 'book-editor' || isBookEditorReadOnlyTool(tool.name)).map(tool => ({ name: tool.name, description: tool.description || '', inputSchema: tool.inputSchema }));
}
export async function callPluginTool(id: string, name: string, args: Record<string, unknown>) {
  const connection = live.get(id); if (!connection) throw new Error('Connect this plugin before calling its tools.');
  if (id === 'book-editor' && !isBookEditorReadOnlyTool(name)) throw new Error('Book Editor write tools are disabled until the approval gateway is implemented.');
  const result = await connection.client.callTool({ name, arguments: args });
  return result;
}
export async function removePlugin(id: string) {
  await disconnectPlugin(id);
  sqlite.prepare('DELETE FROM project_plugin_grants WHERE plugin_id=?').run(id);
  sqlite.prepare('DELETE FROM plugins WHERE id=?').run(id);
}
export function registerBookEditorPlugin() {
  return builtInPlugin('book-editor', 'MycoMind Book Editor', 'apps/book-editor-mcp/src/index.ts', ['MYCOMIND_HOME']);
}
export function grantProjectPlugin(projectId: string, pluginId: string) {
  if (pluginId !== 'book-editor') throw new Error('Project-scoped grants are only supported for Book Editor in this pilot.');
  if (!sqlite.prepare('SELECT 1 FROM projects WHERE id=?').get(projectId)) throw new Error('Project not found.');
  const plugin = getPlugin(pluginId);
  if (!plugin || !plugin.enabled || !live.has(pluginId)) throw new Error('Connect the registered MCP server before granting project access.');
  sqlite.prepare('INSERT INTO project_plugin_grants (project_id,plugin_id,granted_at) VALUES (?,?,?) ON CONFLICT(project_id,plugin_id) DO UPDATE SET granted_at=excluded.granted_at').run(projectId, pluginId, new Date().toISOString());
  return { projectId, pluginId, granted: true };
}
export function revokeProjectPlugin(projectId: string, pluginId: string) {
  if (pluginId !== 'book-editor') throw new Error('Project-scoped grants are only supported for Book Editor in this pilot.');
  sqlite.prepare('DELETE FROM project_plugin_grants WHERE project_id=? AND plugin_id=?').run(projectId, pluginId);
  return { projectId, pluginId, granted: false };
}
export function isProjectPluginGranted(projectId: string, pluginId: string): boolean {
  return !!sqlite.prepare('SELECT 1 FROM project_plugin_grants WHERE project_id=? AND plugin_id=?').get(projectId, pluginId);
}
export function listProjectPluginGrants(projectId: string) {
  return sqlite.prepare('SELECT g.plugin_id, g.granted_at, p.name, p.enabled FROM project_plugin_grants g LEFT JOIN plugins p ON p.id=g.plugin_id WHERE g.project_id=? ORDER BY p.name').all(projectId);
}
function builtInPlugin(id: string, name: string, script: string, extraEnv: string[] = []) {
  return savePlugin({ id, name, command: process.execPath, args: [tsxCli, resolve(projectRoot, script)], envKeys: ['PATH', 'HOME', ...extraEnv] });
}
export function registerGitHubPlugin() {
  try { execFileSync('gh', ['auth', 'status'], { stdio: 'ignore', timeout: 10000 }); }
  catch { throw new Error('GitHub CLI is not authenticated. Run `gh auth login` in Terminal, then reconnect.'); }
  return builtInPlugin('github', 'GitHub', 'apps/server/src/providers/github-mcp.ts');
}
export function registerGoogleDrivePlugin() {
  return builtInPlugin('google-drive', 'Google Drive', 'apps/server/src/providers/google-drive-mcp.ts');
}
export function registerOriginalToolsPlugin() {
  ensureGitHubToken();
  return builtInPlugin('original-tools', 'Original MycoMind Tools', 'apps/server/src/providers/original-tools-mcp.ts', [
    'MYCOMIND_TOOLS_RUNTIME','MYCOMIND_PYTHON','MYCOMIND_DATA_DIR','MYCOMIND_PUBLIC_DIR','MYCOMIND_PROJECT_PATH','MYCOMIND_APPROVAL_DB', ...(process.env.GITHUB_TOKEN ? ['GITHUB_TOKEN'] : [])
  ]);
}
export function registerMycoMindLibraryPlugin() {
  return builtInPlugin('mycomind-library', 'MycoMind Component & Engine Library', 'apps/server/src/providers/mycomind-library-mcp.ts', [
    'MYCOMIND_LIBRARY_ROOT','MYCOMIND_LIBRARY_INDEX','MYCOMIND_PROJECT_PATH','MYCOMIND_PROJECTS_ROOT'
  ]);
}
export async function removeBuiltInGoogleDrive() { await removePlugin('google-drive'); clearGoogleDriveCredentials(); }
export function codexMcpServers(projectPath?: string): Record<string, unknown> {
  const servers: Record<string, unknown> = {};
  const project = projectPath
    ? sqlite.prepare('SELECT id FROM projects WHERE path=?').get(resolve(projectPath)) as { id: string } | undefined
    : undefined;
  for (const row of rows().filter(item => item.enabled)) {
    // Book Editor is the first project-scoped pilot. No project or no grant means no exposure.
    if (!canExposePluginToProject(row.id, project?.id, project ? isProjectPluginGranted(project.id, row.id) : false)) continue;
    const envKeys = JSON.parse(row.env_keys_json) as string[];
    servers[row.id] = row.id === 'book-editor'
      ? { command: process.execPath, args: [tsxCli, resolve(projectRoot, 'apps/server/src/providers/book-editor-readonly-gateway.ts'), project!.id], env_vars: [...new Set(['PATH', 'HOME', ...envKeys])] }
      : { command: row.command, args: JSON.parse(row.args_json), env_vars: [...new Set(['PATH', 'HOME', ...envKeys])] };
  }
  return servers;
}
export async function initializePlugins() {
  const hadOriginalTools = !!getPlugin('original-tools');
  const hadLibrary = !!getPlugin('mycomind-library');
  registerOriginalToolsPlugin();
  registerMycoMindLibraryPlugin();
  for (const row of rows().filter(item => item.enabled)) {
    try { await connectPlugin(row.id); }
    catch (error) { console.warn(`[plugins] Could not restore ${row.id}:`, error instanceof Error ? error.message : error); }
  }
  if (!hadOriginalTools) {
    try { await connectPlugin('original-tools'); }
    catch (error) { console.warn('[plugins] Original MycoMind tools unavailable:', error instanceof Error ? error.message : error); }
  }
  if (!hadLibrary) {
    try { await connectPlugin('mycomind-library'); }
    catch (error) { console.warn('[plugins] MycoMind library unavailable:', error instanceof Error ? error.message : error); }
  }
}
export async function closePluginConnections() {
  const connections = [...live.entries()]; live.clear();
  await Promise.all(connections.map(async ([, connection]) => {
    await connection.client.close().catch(() => {});
    await connection.transport.close().catch(() => {});
  }));
}
