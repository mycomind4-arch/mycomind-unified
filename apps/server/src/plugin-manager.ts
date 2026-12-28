import './config/paths';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { getDefaultEnvironment } from '@modelcontextprotocol/sdk/client/stdio.js';
import { sqlite } from './db';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { homedir, tmpdir } from 'node:os';
import { clearGoogleDriveCredentials } from './google-drive-auth';

type PluginRow = { id: string; name: string; command: string; args_json: string; env_keys_json: string; enabled: number; created_at: string };
type PluginInput = { id?: string; name?: string; command?: string; args?: string[]; envKeys?: string[] };
type LiveConnection = { client: Client; transport: StdioClientTransport };
const live = new Map<string, LiveConnection>();
const projectRoot = process.cwd();
const tsxCli = resolve(projectRoot, 'node_modules/tsx/dist/cli.mjs');
const mycomindHome = resolve(process.env.MYCOMIND_HOME || resolve(homedir(), '.mycomind'));

process.env.MYCOMIND_LIBRARY_ROOT ||= projectRoot;
process.env.MYCOMIND_LIBRARY_INDEX ||= resolve(projectRoot, 'packages/component-foundry/library-index.json');
process.env.MYCOMIND_TOOLS_RUNTIME ||= resolve(projectRoot, 'third_party/mycomind-manus-runtime/mycomind_tool_runtime.py');
process.env.MYCOMIND_PYTHON ||= resolve(mycomindHome, 'venv/bin/python');
process.env.MYCOMIND_DATA_DIR ||= resolve(process.env.MYCOMIND_HOME || resolve(homedir(), '.mycomind'), 'original-tools-data');
process.env.MYCOMIND_APPROVAL_DB ||= resolve(process.env.MYCOMIND_HOME || resolve(homedir(), '.mycomind'), 'approvals.sqlite');
process.env.MYCOMIND_PUBLIC_DIR ||= resolve(process.env.MYCOMIND_HOME || resolve(homedir(), '.mycomind'), 'original-tools-public');
process.env.MYCOMIND_PROJECT_PATH ||= resolve(process.env.MYCOMIND_HOME || resolve(homedir(), '.mycomind'), 'tool-workspace');
process.env.MYCOMIND_PROJECTS_ROOT ||= resolve(projectRoot, 'workspace/projects');
export function ensureGitHubToken() {
  if (process.env.GITHUB_TOKEN) return;
  try {
    const token = execFileSync('gh', ['auth', 'token'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 5000 }).trim();
    if (token) process.env.GITHUB_TOKEN = token;
  } catch { /* GitHub tools remain unavailable until gh auth login. */ }
}

function rows(): PluginRow[] { return sqlite.prepare('SELECT * FROM plugins ORDER BY name COLLATE NOCASE').all() as PluginRow[]; }
export function pluginProcessEnvironment(keys: string[]): Record<string, string> {
  const base = getDefaultEnvironment();
  const env: Record<string, string> = {};
  const standardEnvironment = new Set(['PATH', 'HOME', 'TMPDIR', 'TEMP', 'TMP', 'LANG', 'LC_ALL', 'USER', 'LOGNAME', 'SHELL']);
  const optionalEnvironment = new Set(['TMPDIR', 'TEMP', 'TMP', 'LANG', 'LC_ALL', 'USER', 'LOGNAME', 'SHELL', 'GITHUB_TOKEN']);
  for (const key of standardEnvironment) {
    const value = process.env[key] || base[key] || (['TMPDIR', 'TEMP', 'TMP'].includes(key) ? tmpdir() : undefined);
    if (value) env[key] = value;
  }
  for (const key of keys) {
    if (!/^[A-Z_][A-Z0-9_]*$/i.test(key)) throw new Error(`Invalid environment variable name: ${key}`);
    // Never resurrect an intentionally absent credential from the SDK's cached
    // default environment. Plugin-specific secrets must exist in process.env.
    const value = process.env[key] || (standardEnvironment.has(key) ? base[key] : undefined) || (['TMPDIR', 'TEMP', 'TMP'].includes(key) ? tmpdir() : undefined);
    if (!value) {
      if (optionalEnvironment.has(key)) continue;
      throw new Error(`Environment variable ${key} is not set in MycoMind's server environment.`);
    }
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
  const transport = new StdioClientTransport({ command: row.command, args: JSON.parse(row.args_json) as string[], env: pluginProcessEnvironment(envKeys), stderr: 'pipe' });
  const client = new Client({ name: 'mycomind-unified', version: '0.1.0' });
  try {
    await client.connect(transport);
    live.set(id, { client, transport });
    sqlite.prepare('UPDATE plugins SET enabled=1 WHERE id=?').run(id);
    const tools = await client.listTools();
    return { plugin: publicRow(getPlugin(id)!), server: client.getServerVersion() || null, instructions: client.getInstructions() || null, tools: tools.tools.map(tool => ({ name: tool.name, description: tool.description || '', inputSchema: tool.inputSchema })) };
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
  return tools.tools.map(tool => ({ name: tool.name, description: tool.description || '', inputSchema: tool.inputSchema }));
}
export async function callPluginTool(id: string, name: string, args: Record<string, unknown>) {
  const connection = live.get(id); if (!connection) throw new Error('Connect this plugin before calling its tools.');
  const result = await connection.client.callTool({ name, arguments: args });
  return result;
}

export function getPluginRuntimeConfiguration(id: string) {
  const row = getPlugin(id);
  if (!row || !row.enabled) return null;
  const envKeys = JSON.parse(row.env_keys_json) as string[];
  return {
    id: row.id,
    name: row.name,
    command: row.command,
    args: JSON.parse(row.args_json) as string[],
    envKeys,
    env: pluginProcessEnvironment(envKeys)
  };
}

export function getEnabledPluginRuntimeConfigurations() {
  return rows().filter(row => row.enabled).map(row => getPluginRuntimeConfiguration(row.id)).filter((item): item is NonNullable<typeof item> => item !== null);
}

export async function getProjectMcpAccess(projectId: string) {
  const servers = [];
  for (const plugin of listPlugins()) {
    let tools: Array<{name:string;description:string;inputSchema:unknown}> = [];
    if (plugin.connected) {
      try { tools = await getPluginTools(plugin.id); } catch { tools = []; }
    }
    servers.push({ id: plugin.id, name: plugin.name, connected: plugin.connected, enabled: plugin.enabled, tools });
  }
  return { projectId, accessPolicy: 'shared-local-user', servers };
}

export async function callProjectMcpTool(projectId: string, serverId: string, toolName: string, args: Record<string, unknown>) {
  const started = Date.now();
  const row = getPlugin(serverId);
  if (!row || !row.enabled || !live.has(serverId)) throw new Error('Connect this MCP server in Plugins before using its tools.');
  const tools = await getPluginTools(serverId);
  if (!tools.some(tool => tool.name === toolName)) throw new Error('That tool is no longer exposed by its connected MCP server.');
  try {
    const result = await callPluginTool(serverId, toolName, args);
    sqlite.prepare(`INSERT INTO project_mcp_invocations (id, project_id, server_id, tool_name, status, duration_ms, error_code, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(randomUUID(), projectId, serverId, toolName, result.isError ? 'failed' : 'succeeded', Date.now() - started, result.isError ? 'UPSTREAM_TOOL_ERROR' : null, new Date().toISOString());
    return result;
  } catch (error) {
    sqlite.prepare(`INSERT INTO project_mcp_invocations (id, project_id, server_id, tool_name, status, duration_ms, error_code, created_at)
      VALUES (?, ?, ?, ?, 'failed', ?, 'UPSTREAM_UNAVAILABLE', ?)`).run(randomUUID(), projectId, serverId, toolName, Date.now() - started, new Date().toISOString());
    throw error;
  }
}

export async function removePlugin(id: string) { await disconnectPlugin(id); sqlite.prepare('DELETE FROM plugins WHERE id=?').run(id); }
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
export function registerMycoMindMediaPlugin() {
  return builtInPlugin('mycomind-media', 'MycoMind Media Studio', 'apps/server/src/providers/mycomind-media-mcp.ts', ['MYCOMIND_HOME']);
}
export function registerMycoMindPromptPacksPlugin() {
  return builtInPlugin('mycomind-prompt-packs', 'MycoMind Prompt Pack Library', 'apps/server/src/providers/mycomind-prompt-packs-mcp.ts', ['MYCOMIND_HOME']);
}
export async function removeBuiltInGoogleDrive() { await removePlugin('google-drive'); clearGoogleDriveCredentials(); }
export function codexMcpServers(workspaceContext: string, taskHandoffId?: string): Record<string, unknown> {
  if (!workspaceContext) return {};
  const connectedPlugins = rows().filter(item => item.enabled);
  const envVars = new Set(['PATH','HOME','TMPDIR','TEMP','TMP','LANG','LC_ALL','USER','LOGNAME','SHELL','MYCOMIND_HOME','MYCOMIND_SELF_WORKSPACE','MYCOMIND_DB_PATH','MYCOMIND_PROJECTS_ROOT','MYCOMIND_PROJECT_PATH','MYCOMIND_LIBRARY_ROOT','MYCOMIND_LIBRARY_INDEX','MYCOMIND_TOOLS_RUNTIME','MYCOMIND_PYTHON','MYCOMIND_DATA_DIR','MYCOMIND_APPROVAL_DB','MYCOMIND_PUBLIC_DIR']);
  for (const row of connectedPlugins) for (const key of JSON.parse(row.env_keys_json) as string[]) envVars.add(key);
  // A stale optional plugin credential must not prevent the native gateway from
  // starting. The gateway will attempt OS-keyring/CLI recovery itself; if a
  // plugin still lacks its required credential, that one upstream is reported
  // unavailable while native filesystem/process/browser/desktop tools remain live.
  const defaults = getDefaultEnvironment();
  const coreEnvironment = new Set(['PATH','HOME','TMPDIR','TEMP','TMP','LANG','LC_ALL','USER','LOGNAME','SHELL','MYCOMIND_HOME','MYCOMIND_SELF_WORKSPACE','MYCOMIND_DB_PATH','MYCOMIND_PROJECTS_ROOT','MYCOMIND_PROJECT_PATH','MYCOMIND_LIBRARY_ROOT','MYCOMIND_LIBRARY_INDEX','MYCOMIND_TOOLS_RUNTIME','MYCOMIND_PYTHON','MYCOMIND_DATA_DIR','MYCOMIND_APPROVAL_DB','MYCOMIND_PUBLIC_DIR']);
  const optionalStandard = new Set(['TMPDIR','TEMP','TMP','LANG','LC_ALL','USER','LOGNAME','SHELL']);
  const availableEnvVars = [...envVars].filter(key => Boolean(process.env[key] || (coreEnvironment.has(key) && defaults[key]) || optionalStandard.has(key)));
  const gatewayScript = resolve(projectRoot, 'apps/server/src/providers/project-mcp-gateway.ts');
  const gatewayWorkspaceContext = workspaceContext.startsWith('project:') ? workspaceContext.slice('project:'.length) : workspaceContext;
  return {
    mycomind_local_gateway: {
      command: process.execPath,
      args: [tsxCli, gatewayScript, gatewayWorkspaceContext, ...(taskHandoffId ? [taskHandoffId] : [])],
      env_vars: availableEnvVars
    }
  };
}
export async function initializePlugins() {
  registerOriginalToolsPlugin();
  registerMycoMindLibraryPlugin();
  registerMycoMindMediaPlugin();
  registerMycoMindPromptPacksPlugin();
  // Built-in MycoMind capabilities are core workspace infrastructure, not optional
  // per-project integrations. Restore them on every server start, even if an older
  // database row was left disabled by a previous version.
  for (const row of rows().filter(item => item.enabled && item.id !== 'original-tools' && item.id !== 'mycomind-library' && item.id !== 'mycomind-media' && item.id !== 'mycomind-prompt-packs')) {
    try { await connectPlugin(row.id); }
    catch (error) { console.warn(`[plugins] Could not restore ${row.id}:`, error instanceof Error ? error.message : error); }
  }
  for (const id of ['original-tools', 'mycomind-library', 'mycomind-media', 'mycomind-prompt-packs']) {
    try { await connectPlugin(id); }
    catch (error) { console.warn(`[plugins] Built-in ${id} unavailable:`, error instanceof Error ? error.message : error); }
  }
}
export async function closePluginConnections() {
  const connections = [...live.entries()]; live.clear();
  await Promise.all(connections.map(async ([, connection]) => {
    await connection.client.close().catch(() => {});
    await connection.transport.close().catch(() => {});
  }));
}
