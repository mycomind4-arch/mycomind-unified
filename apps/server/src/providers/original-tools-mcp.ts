import '../config/paths';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { createInterface } from 'node:readline';
import { appendFile, mkdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { createToolApproval, finishToolApproval, getToolApproval, transitionToolApproval } from '../approval-store';

type ToolSpec = { name: string; description: string; inputSchema: Record<string, unknown>; annotations?: Record<string, unknown> };
const blocked = new Set([
  'bash','python','run_shell','shell_kill','http_request','fetch_url','research',
  'browser_click','browser_close','browser_console_exec','browser_navigate','browser_press_key',
  'browser_screenshot','browser_scroll','browser_type','browser_view','notify_user','save_memory','shell_list','shell_output','build_project','build_app',
  'lint_project','run_tests','launch_app','stop_app','dev_server','preview_app','task','delegate'
]);
const server = new Server({ name: 'mycomind-original-tools', version: '1.0.0' }, { capabilities: { tools: {} } });
const runtimePath = process.env.MYCOMIND_TOOLS_RUNTIME || resolve(process.cwd(), 'third_party/mycomind-manus-runtime/mycomind_tool_runtime.py');
const python = process.env.MYCOMIND_PYTHON || 'python3';
const dataDir = process.env.MYCOMIND_DATA_DIR || resolve(process.env.MYCOMIND_HOME || resolve(homedir(), '.mycomind'), 'original-tools-data');
const workspace = process.env.MYCOMIND_PROJECT_PATH || resolve(process.env.MYCOMIND_HOME || resolve(homedir(), '.mycomind'), 'tool-workspace');
let child: ChildProcessWithoutNullStreams | undefined;
let sequence = 0;
let tools: ToolSpec[] = [];
const pending = new Map<number, { resolve: (value: any) => void; reject: (error: Error) => void }>();

function startRuntime() {
  if (child && child.exitCode === null) return;
  child = spawn(python, [runtimePath], {
    cwd: dirname(runtimePath),
    env: {
      ...process.env,
      WORKSPACE: workspace,
      DATA_DIR: dataDir,
      PUBLIC_DIR: process.env.MYCOMIND_PUBLIC_DIR || resolve(process.env.MYCOMIND_HOME || resolve(homedir(), '.mycomind'), 'original-tools-public'),
      AGENT_MODE: 'ask',
      GATED_RISKS: 'medium,high',
      PYTHONPATH: dirname(runtimePath)
    },
    stdio: ['pipe', 'pipe', 'pipe']
  });
  const lines = createInterface({ input: child.stdout });
  lines.on('line', line => {
    try {
      const message = JSON.parse(line);
      const waiter = pending.get(Number(message.id));
      if (!waiter) return;
      pending.delete(Number(message.id));
      if (message.error) waiter.reject(new Error(message.error.message || 'Original tool runtime failed.'));
      else waiter.resolve(message.result || {});
    } catch { /* Ignore malformed worker output; the request will time out. */ }
  });
  child.stderr.on('data', data => process.stderr.write(data));
  child.on('exit', code => {
    for (const waiter of pending.values()) waiter.reject(new Error('Original MycoMind tool worker exited (' + code + ').'));
    pending.clear();
    child = undefined;
  });
}
function runtimeCall(method: string, params: Record<string, unknown> = {}, timeoutMs = 180000): Promise<any> {
  startRuntime();
  const id = ++sequence;
  return new Promise((resolvePromise, rejectPromise) => {
    const timer = setTimeout(() => { pending.delete(id); rejectPromise(new Error('Original MycoMind tool timed out.')); }, timeoutMs);
    pending.set(id, {
      resolve: value => { clearTimeout(timer); resolvePromise(value); },
      reject: error => { clearTimeout(timer); rejectPromise(error); }
    });
    child!.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
  });
}
function riskOf(spec: ToolSpec) {
  return /risk=(low|medium|high)/.exec(spec.description)?.[1] || 'high';
}
function callable(spec: ToolSpec) { return riskOf(spec) === 'low' && !blocked.has(spec.name) && (!spec.name.startsWith('github_') || !!process.env.GITHUB_TOKEN); }
async function initialize() {
  await mkdir(dataDir, { recursive: true });
  await mkdir(workspace, { recursive: true });
  await runtimeCall('initialize');
  await runtimeCall('notifications/initialized');
  const result = await runtimeCall('tools/list');
  tools = Array.isArray(result.tools) ? result.tools as ToolSpec[] : [];
}
function catalog(query = '', includeRestricted = true) {
  const needle = query.trim().toLowerCase();
  return tools.filter(item => includeRestricted || callable(item))
    .filter(item => !needle || [item.name, item.description, riskOf(item)].join(' ').toLowerCase().includes(needle))
    .map(item => ({
      name: item.name,
      category: /category=([a-z0-9_-]+)/i.exec(item.description)?.[1] || 'general',
      risk: riskOf(item),
      status: blocked.has(item.name) ? 'blocked' : item.name.startsWith('github_') && !process.env.GITHUB_TOKEN ? 'requires-github-auth' : riskOf(item) === 'low' ? 'available' : 'approval-required',
      description: item.description.replace(/^\[.*?\]\s*/, ''),
      inputSchema: item.inputSchema
    }));
}
const requestApprovalTool: ToolSpec = {
  name: 'mycomind_request_tool_approval',
  description: 'Request one-time human approval to execute a specific medium- or high-risk original MycoMind tool. This only queues the exact tool name and arguments; it does not execute anything. The user must review and approve it in MycoMind Approvals. Never request approval for blocked tools.',
  inputSchema: { type: 'object', properties: {
    toolName: { type: 'string', description: 'Exact original MycoMind tool name from the catalog.' },
    arguments: { type: 'object', description: 'Exact JSON arguments matching the selected tool input schema.' },
    reason: { type: 'string', description: 'Plain-language explanation of why this action is needed and what it will do.' }
  }, required: ['toolName','arguments','reason'], additionalProperties: false }
};
const executeApprovedTool = 'mycomind_execute_approved_tool';
const catalogTool: ToolSpec = {
  name: 'mycomind_original_tools_catalog',
  description: `Search the original MycoMind tool inventory. Returns each matching tool's risk, availability and argument schema. Medium/high-risk tools can be submitted for one-time human approval; blocked tools remain unavailable.`,
  inputSchema: { type: 'object', properties: { query: { type: 'string', description: 'Optional search text.' }, includeRestricted: { type: 'boolean', description: 'Include blocked and approval-gated tools. Defaults to true.' } }, additionalProperties: false }
};
await initialize();
server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [...tools.filter(callable), catalogTool, requestApprovalTool].map(item => ({
    name: item.name, description: item.description, inputSchema: item.inputSchema,
    annotations: callable(item) ? { readOnlyHint: true, destructiveHint: false, openWorldHint: false } : item.name === requestApprovalTool.name ? { readOnlyHint: false, destructiveHint: true, openWorldHint: true } : undefined
  }))
}));
server.setRequestHandler(CallToolRequestSchema, async request => {
  const name = request.params.name;
  const args = (request.params.arguments || {}) as Record<string, unknown>;
  if (name === catalogTool.name) {
    const query = typeof args.query === 'string' ? args.query : '';
    const includeRestricted = args.includeRestricted !== false;
    return { content: [{ type: 'text', text: JSON.stringify({ total: tools.length, available: tools.filter(callable).length, blocked: tools.filter(t => blocked.has(t.name)).length, approvalGated: tools.filter(t => !blocked.has(t.name) && (riskOf(t) === 'medium' || riskOf(t) === 'high')).length, withheld: 0, tools: catalog(query, includeRestricted) }, null, 2) }] };
  }
  if (name === requestApprovalTool.name) {
    const toolName = typeof args.toolName === 'string' ? args.toolName : '';
    const spec = tools.find(item => item.name === toolName);
    if (!spec) throw new Error('Unknown original MycoMind tool. Search the catalog first.');
    if (blocked.has(toolName)) throw new Error('This tool is blocked in MycoMind Unified and cannot be approved.');
    const risk = riskOf(spec);
    if (risk !== 'medium' && risk !== 'high') throw new Error('Only medium- and high-risk tools use this approval queue.');
    if (!args.arguments || typeof args.arguments !== 'object' || Array.isArray(args.arguments)) throw new Error('Tool arguments must be a JSON object.');
    const reason = typeof args.reason === 'string' ? args.reason.trim() : '';
    if (reason.length < 12) throw new Error('Explain the requested action in at least 12 characters.');
    const approval = createToolApproval({ toolName, risk, description: spec.description.replace(/^\[.*?\]\s*/, ''), reason, args: args.arguments as Record<string, unknown> });
    return { content: [{ type: 'text', text: JSON.stringify({ status: 'pending_approval', approvalId: approval.id, tool: toolName, risk, expiresAt: approval.expires_at, message: 'Nothing has been executed. The user must review and approve this exact request in MycoMind Approvals.' }) }] };
  }
  if (name === executeApprovedTool) {
    const approvalId = typeof args.approvalId === 'string' ? args.approvalId : '';
    const approval = getToolApproval(approvalId);
    if (!approval || approval.status !== 'approved') throw new Error('This approval is missing, expired, or not approved.');
    if (approval.expires_at <= new Date().toISOString()) throw new Error('This approval has expired.');
    const spec = tools.find(item => item.name === approval.tool_name);
    if (!spec || blocked.has(approval.tool_name) || riskOf(spec) !== approval.risk) throw new Error('The requested tool is no longer eligible for execution.');
    if (!transitionToolApproval(approvalId, 'approved', 'executing')) throw new Error('This approval has already been consumed.');
    try {
      const result = await runtimeCall('tools/call', { name: approval.tool_name, arguments: JSON.parse(approval.args_json) });
      if (result?.isError) finishToolApproval(approvalId, 'failed', result, 'The original tool runtime returned an error.');
      else finishToolApproval(approvalId, 'executed', result);
      return result;
    } catch (error) {
      finishToolApproval(approvalId, 'failed', null, error instanceof Error ? error.message : 'Tool execution failed.');
      throw error;
    }
  }
  const spec = tools.find(item => item.name === name);
  if (!spec || !callable(spec)) throw new Error('This original MycoMind tool is not available in MycoMind Unified. Use mycomind_original_tools_catalog to see its status. Medium/high-risk tools require the approval workflow; blocked tools remain unavailable.');
  const started = Date.now();
  try {
    const result = await runtimeCall('tools/call', { name, arguments: args });
    await appendFile(resolve(dataDir, 'tool-runs.jsonl'), JSON.stringify({ tool: name, status: result.isError ? 'error' : 'success', durationMs: Date.now() - started, at: new Date().toISOString() }) + '\n');
    return result;
  } catch (error) {
    await appendFile(resolve(dataDir, 'tool-runs.jsonl'), JSON.stringify({ tool: name, status: 'error', durationMs: Date.now() - started, at: new Date().toISOString() }) + '\n').catch(() => {});
    throw error;
  }
});
const transport = new StdioServerTransport();
await server.connect(transport);
process.once('SIGINT', () => { child?.kill('SIGTERM'); process.exit(0); });
process.once('SIGTERM', () => { child?.kill('SIGTERM'); process.exit(0); });
