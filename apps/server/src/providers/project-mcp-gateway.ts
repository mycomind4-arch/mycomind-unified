import '../config/paths';
import { createHash, randomUUID } from 'node:crypto';
import { realpath } from 'node:fs/promises';
import { homedir } from 'node:os';
import { resolve, sep } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { sqlite } from '../db';
import { getEnabledPluginRuntimeConfigurations, getPluginRuntimeConfiguration } from '../plugin-manager';
import { listApprovedFilesystemRoots, listApprovedDirectory, readApprovedFile, writeApprovedFile, createApprovedFile, createApprovedDirectory, moveApprovedFile } from './local-filesystem';
import { saveDurableMemory, searchDurableMemory, getTaskHandoff, updateTaskHandoff } from '../continuity-memory';

type GatewayTool = { serverId: string; toolName: string };
type Upstream = { client: Client; transport: StdioClientTransport };

// A gateway is scoped to exactly one managed project or one private conversation.
const workspaceContext = String(process.argv[2] || '').trim();
const taskHandoffId = String(process.argv[3] || '').trim();
const projectsRoot = resolve(process.env.MYCOMIND_PROJECTS_ROOT || resolve(homedir(), '.mycomind/workspace/projects'));
const conversationsRoot = resolve(process.env.MYCOMIND_HOME || resolve(homedir(), '.mycomind'), 'workspace', 'conversations');
const upstreams = new Map<string, Upstream>();
const aliases = new Map<string, GatewayTool>();


const filesystemTools = [
  { name: 'mycomind_filesystem_list_roots', description: 'List local folders the owner has explicitly approved for MycoMind. These are local-only grants.', inputSchema: { type: 'object', properties: {}, additionalProperties: false } },
  { name: 'mycomind_filesystem_list_directory', description: 'List files and folders inside an owner-approved root. Symlinks are reported but never followed.', inputSchema: { type: 'object', properties: { rootId: { type: 'string' }, path: { type: 'string' } }, required: ['rootId'], additionalProperties: false } },
  { name: 'mycomind_filesystem_read_file', description: 'Read a UTF-8 text file (maximum 2 MB) inside an approved root.', inputSchema: { type: 'object', properties: { rootId: { type: 'string' }, path: { type: 'string' } }, required: ['rootId','path'], additionalProperties: false } },
  { name: 'mycomind_filesystem_write_file', description: 'Edit an existing regular text file (maximum 1 MB) inside a root explicitly granted read-write access. No symlinks or credential paths.', inputSchema: { type: 'object', properties: { rootId: { type: 'string' }, path: { type: 'string' }, content: { type: 'string' } }, required: ['rootId','path','content'], additionalProperties: false } },
  { name: 'mycomind_filesystem_create_file', description: 'Create a new text file inside a root explicitly granted read-write access. Does not overwrite existing files.', inputSchema: { type: 'object', properties: { rootId: { type: 'string' }, path: { type: 'string' }, content: { type: 'string' } }, required: ['rootId','path'], additionalProperties: false } },
  { name: 'mycomind_filesystem_create_directory', description: 'Create one directory level inside a root explicitly granted read-write access.', inputSchema: { type: 'object', properties: { rootId: { type: 'string' }, path: { type: 'string' } }, required: ['rootId','path'], additionalProperties: false } },
  { name: 'mycomind_filesystem_move_file', description: 'Move a regular file within the same approved read-write root. Destination must not already exist.', inputSchema: { type: 'object', properties: { rootId: { type: 'string' }, fromPath: { type: 'string' }, toPath: { type: 'string' } }, required: ['rootId','fromPath','toPath'], additionalProperties: false } }
];

// Agents may search shared global memory and their current workspace scope.
// Agent-created records are always tentative; only owner APIs can create confirmed decisions.
const memoryTools = [
  { name: 'mycomind_memory_search', description: 'Search MycoMind persistent memory. Results include source and confidence; older superseded records are excluded. Searches global memory plus only this project or conversation.', inputSchema: { type: 'object', properties: { query: { type: 'string', minLength: 1, maxLength: 300 }, limit: { type: 'integer', minimum: 1, maximum: 20 } }, required: ['query'], additionalProperties: false } },
  { name: 'mycomind_memory_save', description: 'Save a tentative project/conversation finding, fact, checkpoint or handoff to MycoMind local persistent memory. Agent-created entries are always marked unverified and cannot replace owner-confirmed global decisions.', inputSchema: { type: 'object', properties: { title: { type: 'string', minLength: 1, maxLength: 240 }, content: { type: 'string', minLength: 1, maxLength: 12000 }, memoryType: { type: 'string', enum: ['project_fact','finding','checkpoint','handoff','observation'] } }, required: ['title','content','memoryType'], additionalProperties: false } }
];

const taskHandoffTools = [
  { name: 'mycomind_task_handoff_get', description: 'Read the durable handoff for the current task, including status, completed work, blockers, evidence and next action. This tool is scoped to the active run and cannot access another task.', inputSchema: { type: 'object', properties: {}, additionalProperties: false } },
  { name: 'mycomind_task_handoff_checkpoint', description: 'Write a durable progress checkpoint for the current task. Record meaningful progress, evidence, blockers and the next action. Do not claim verification unless independent verification actually passed.', inputSchema: { type: 'object', properties: { currentState: { type: 'string', minLength: 1, maxLength: 3000 }, nextAction: { type: 'string', minLength: 1, maxLength: 1200 }, completedWork: { type: 'string', maxLength: 1200 }, evidence: { type: 'string', maxLength: 1200 }, blocker: { type: 'string', maxLength: 1200 }, clearBlockers: { type: 'boolean' } }, required: ['currentState','nextAction'], additionalProperties: false } }
];

async function callMemoryTool(name: string, args: Record<string, unknown>) {
  const isConversation = workspaceContext.startsWith('conversation:');
  const scopeType = isConversation ? 'conversation' : 'project';
  const scopeId = isConversation ? workspaceContext.slice('conversation:'.length) : workspaceContext;
  if (name === 'mycomind_memory_search') {
    const query = String(args.query || '').trim();
    if (!query) throw new Error('Enter a memory search query.');
    return searchDurableMemory(query, {
      projectId: isConversation ? undefined : scopeId,
      conversationId: isConversation ? scopeId : undefined,
      limit: Number(args.limit || 12)
    });
  }
  if (name === 'mycomind_memory_save') {
    const memoryType = String(args.memoryType || '');
    if (!['project_fact','finding','checkpoint','handoff','observation'].includes(memoryType)) {
      throw new Error('Agents may save only project facts, findings, checkpoints, handoffs or observations.');
    }
    return saveDurableMemory({
      scopeType,
      scopeId,
      memoryType: memoryType as 'project_fact' | 'finding' | 'checkpoint' | 'handoff' | 'observation',
      title: String(args.title || ''),
      content: String(args.content || ''),
      confidence: 'unverified',
      source: 'agent_workspace',
      sourceRef: workspaceContext
    });
  }
  throw new Error('Unknown MycoMind memory tool.');
}

async function callTaskHandoffTool(name: string, args: Record<string, unknown>) {
  if (!taskHandoffId) throw new Error('No active task handoff is attached to this run.');
  const task = getTaskHandoff(taskHandoffId);
  if (!task) throw new Error('The active task handoff no longer exists.');
  const isConversation = workspaceContext.startsWith('conversation:');
  const expectedType = isConversation ? 'conversation' : 'project';
  const expectedId = isConversation ? workspaceContext.slice('conversation:'.length) : workspaceContext;
  if (task.workspace_type !== expectedType || task.workspace_id !== expectedId) throw new Error('The task handoff is outside this gateway workspace.');
  if (name === 'mycomind_task_handoff_get') {
    const runEvents = task.source_run_id
      ? sqlite.prepare('SELECT seq,ts,kind,payload_json FROM events WHERE run_id=? ORDER BY seq DESC LIMIT 50').all(task.source_run_id).reverse().map((event: any) => ({ seq: event.seq, ts: event.ts, kind: event.kind, payload: JSON.parse(event.payload_json) }))
      : [];
    const conversationMessages = isConversation
      ? sqlite.prepare('SELECT role,content,created_at FROM conversation_messages WHERE conversation_id=? ORDER BY created_at DESC LIMIT 20').all(expectedId).reverse()
      : [];
    return {
      ...task,
      completedWork: JSON.parse(task.completed_work_json || '[]'),
      blockers: JSON.parse(task.blockers_json || '[]'),
      evidence: JSON.parse(task.evidence_json || '[]'),
      sourceRunEvents: runEvents,
      recentConversationMessages: conversationMessages
    };
  }
  if (name === 'mycomind_task_handoff_checkpoint') {
    const blocker = String(args.blocker || '').trim();
    const clearBlockers = args.clearBlockers === true;
    return updateTaskHandoff(taskHandoffId, {
      currentState: String(args.currentState || ''),
      nextAction: String(args.nextAction || ''),
      completedWork: String(args.completedWork || ''),
      evidence: String(args.evidence || ''),
      blocker,
      clearBlockers,
      status: blocker ? 'blocked' : (clearBlockers && ['blocked','failed','paused'].includes(task.status) ? 'active' : task.status)
    });
  }
  throw new Error('Unknown MycoMind task handoff tool.');
}

async function callFilesystemTool(name: string, args: Record<string, unknown>) {
  switch (name) {
    case 'mycomind_filesystem_list_roots': return listApprovedFilesystemRoots();
    case 'mycomind_filesystem_list_directory': return listApprovedDirectory(String(args.rootId || ''), String(args.path || ''));
    case 'mycomind_filesystem_read_file': return await readApprovedFile(String(args.rootId || ''), String(args.path || ''));
    case 'mycomind_filesystem_write_file': return writeApprovedFile(String(args.rootId || ''), String(args.path || ''), String(args.content ?? ''));
    case 'mycomind_filesystem_create_file': return createApprovedFile(String(args.rootId || ''), String(args.path || ''), String(args.content ?? ''));
    case 'mycomind_filesystem_create_directory': return createApprovedDirectory(String(args.rootId || ''), String(args.path || ''));
    case 'mycomind_filesystem_move_file': return moveApprovedFile(String(args.rootId || ''), String(args.fromPath || ''), String(args.toPath || ''));
    default: throw new Error('Unknown MycoMind filesystem tool.');
  }
}

function toolAlias(serverId: string, toolName: string): string {
  const digest = createHash('sha256').update(`${serverId}\u0000${toolName}`).digest('hex').slice(0, 20);
  return `mycomind_${serverId}_${digest}`;
}

function audit(serverId: string, toolName: string, status: 'succeeded' | 'failed', durationMs: number, errorCode: string | null = null) {
  sqlite.prepare(`INSERT INTO project_mcp_invocations (id, project_id, server_id, tool_name, status, duration_ms, error_code, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(randomUUID(), workspaceContext, serverId, toolName, status, Math.max(0, Math.round(durationMs)), errorCode, new Date().toISOString());
}

async function assertWorkspaceContext(): Promise<void> {
  if (workspaceContext.startsWith('conversation:')) {
    const conversationId = workspaceContext.slice('conversation:'.length);
    if (!/^[a-f0-9-]{36}$/i.test(conversationId)) throw new Error('The local MCP gateway requires a valid conversation ID.');
    const row = sqlite.prepare('SELECT id FROM conversations WHERE id = ?').get(conversationId) as { id: string } | undefined;
    if (!row) throw new Error('The MCP gateway conversation no longer exists.');
    const realRoot = await realpath(conversationsRoot);
    const expectedWorkspace = resolve(realRoot, conversationId);
    const realWorkspace = await realpath(resolve(conversationsRoot, conversationId));
    if (realWorkspace !== expectedWorkspace) throw new Error('The MCP gateway conversation path must be its own private, non-symlinked workspace.');
    process.env.MYCOMIND_PROJECT_PATH = realWorkspace;
    process.env.MYCOMIND_PROJECTS_ROOT = await realpath(projectsRoot);
    return;
  }

  if (!/^[a-zA-Z0-9-]{8,80}$/.test(workspaceContext)) throw new Error('The local MCP gateway requires a valid project or conversation context.');
  const row = sqlite.prepare('SELECT path FROM projects WHERE id = ?').get(workspaceContext) as { path: string } | undefined;
  if (!row) throw new Error('The MCP gateway project no longer exists.');
  const realRoot = await realpath(projectsRoot);
  const realProject = await realpath(row.path);
  if (realProject === realRoot || !realProject.startsWith(realRoot + sep)) throw new Error('The MCP gateway project path is outside the managed workspace.');
  process.env.MYCOMIND_PROJECT_PATH = realProject;
  process.env.MYCOMIND_PROJECTS_ROOT = realRoot;
}

async function upstream(serverId: string): Promise<Client> {
  const existing = upstreams.get(serverId);
  if (existing) return existing.client;
  const config = getPluginRuntimeConfiguration(serverId);
  if (!config) throw new Error('The MCP server is not enabled in the local plugin registry.');
  const transport = new StdioClientTransport({ command: config.command, args: config.args, env: config.env, stderr: 'pipe' });
  const client = new Client({ name: `mycomind-local-gateway-${workspaceContext.slice(0, 32)}`, version: '1.0.0' });
  try {
    await client.connect(transport);
    upstreams.set(serverId, { client, transport });
    return client;
  } catch (error) {
    await transport.close().catch(() => {});
    throw error;
  }
}

async function main() {
  await assertWorkspaceContext();
  const server = new Server(
    { name: 'mycomind-local-plugin-gateway', version: '1.0.0' },
    { capabilities: { tools: { listChanged: true } } }
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => {
    aliases.clear();
    const tools: Array<{ name: string; description: string; inputSchema: any }> = [...filesystemTools, ...memoryTools, ...(taskHandoffId ? taskHandoffTools : [])];
    // MycoMind's native filesystem tools are always available; operations are constrained by owner-approved roots.
    // Every enabled/connected local plugin is included. There are no per-project grants.
    for (const plugin of getEnabledPluginRuntimeConfigurations()) {
      try {
        const client = await upstream(plugin.id);
        const listed = await client.listTools();
        for (const tool of listed.tools) {
          const alias = toolAlias(plugin.id, tool.name);
          aliases.set(alias, { serverId: plugin.id, toolName: tool.name });
          tools.push({
            name: alias,
            description: `[${plugin.name} / ${tool.name}] ${tool.description || 'Connected local MCP tool.'}`,
            inputSchema: tool.inputSchema
          });
        }
      } catch (error) {
        console.error(`[mycomind-local-gateway] ${plugin.id} unavailable:`, error instanceof Error ? error.message : 'connection failed');
      }
    }
    return { tools };
  });

  server.setRequestHandler(CallToolRequestSchema, async request => {
    if (request.params.name.startsWith('mycomind_memory_')) {
      const started = Date.now();
      try {
        const result = await callMemoryTool(request.params.name, (request.params.arguments || {}) as Record<string, unknown>);
        audit('mycomind-memory', request.params.name, 'succeeded', Date.now() - started);
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
      } catch (error) {
        audit('mycomind-memory', request.params.name, 'failed', Date.now() - started, 'MEMORY_OPERATION_REJECTED');
        return { content: [{ type: 'text', text: error instanceof Error ? error.message : 'Memory operation failed.' }], isError: true };
      }
    }
    if (request.params.name.startsWith('mycomind_task_handoff_')) {
      const started = Date.now();
      try {
        const result = await callTaskHandoffTool(request.params.name, (request.params.arguments || {}) as Record<string, unknown>);
        audit('mycomind-task-handoff', request.params.name, 'succeeded', Date.now() - started);
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
      } catch (error) {
        audit('mycomind-task-handoff', request.params.name, 'failed', Date.now() - started, 'TASK_HANDOFF_REJECTED');
        return { content: [{ type: 'text', text: error instanceof Error ? error.message : 'Task handoff operation failed.' }], isError: true };
      }
    }
    if (request.params.name.startsWith('mycomind_filesystem_')) {
      const started = Date.now();
      try {
        const result = await callFilesystemTool(request.params.name, (request.params.arguments || {}) as Record<string, unknown>);
        audit('mycomind-filesystem', request.params.name, 'succeeded', Date.now() - started);
        return { content: [{ type: 'text', text: typeof result === 'string' ? result : JSON.stringify(result, null, 2) }] };
      } catch (error) {
        audit('mycomind-filesystem', request.params.name, 'failed', Date.now() - started, 'FILESYSTEM_OPERATION_REJECTED');
        return { content: [{ type: 'text', text: error instanceof Error ? error.message : 'Filesystem operation failed.' }], isError: true };
      }
    }
    const entry = aliases.get(request.params.name);
    if (!entry) return { content: [{ type: 'text', text: 'This tool is not exposed by a currently connected MycoMind plugin. Refresh the tool list and try again.' }], isError: true };
    const started = Date.now();
    try {
      const client = await upstream(entry.serverId);
      const listed = await client.listTools();
      if (!listed.tools.some(tool => tool.name === entry.toolName)) {
        audit(entry.serverId, entry.toolName, 'failed', Date.now() - started, 'UPSTREAM_TOOL_REMOVED');
        return { content: [{ type: 'text', text: 'The connected plugin no longer exposes this tool. Refresh the tool list.' }], isError: true };
      }
      const result = await client.callTool({ name: entry.toolName, arguments: (request.params.arguments || {}) as Record<string, unknown> });
      audit(entry.serverId, entry.toolName, result.isError ? 'failed' : 'succeeded', Date.now() - started, result.isError ? 'UPSTREAM_TOOL_ERROR' : null);
      return result;
    } catch {
      audit(entry.serverId, entry.toolName, 'failed', Date.now() - started, 'UPSTREAM_UNAVAILABLE');
      return { content: [{ type: 'text', text: 'The connected local MCP plugin could not complete this tool call.' }], isError: true };
    }
  });

  await server.connect(new StdioServerTransport());
}

void main().catch(error => {
  console.error('[mycomind-local-gateway] startup failed:', error instanceof Error ? error.message : 'unknown error');
  process.exitCode = 1;
});

async function shutdown() {
  await Promise.all([...upstreams.values()].map(async connection => {
    await connection.client.close().catch(() => {});
    await connection.transport.close().catch(() => {});
  }));
  upstreams.clear();
}
process.once('SIGINT', () => { void shutdown().finally(() => process.exit(0)); });
process.once('SIGTERM', () => { void shutdown().finally(() => process.exit(0)); });
