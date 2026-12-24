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
const server = new Server({ name: 'mycomind-original-tools', version: '1.0.0' }, { capabilities: { tools: {} } });
const runtimePath = process.env.MYCOMIND_TOOLS_RUNTIME || resolve(process.cwd(), 'third_party/mycomind-manus-runtime/mycomind_tool_runtime.py');
const python = process.env.MYCOMIND_PYTHON || 'python3';
const dataDir = process.env.MYCOMIND_DATA_DIR || resolve(process.env.MYCOMIND_HOME || resolve(homedir(), '.mycomind'), 'original-tools-data');
const workspace = process.env.MYCOMIND_PROJECT_PATH || resolve(process.env.MYCOMIND_HOME || resolve(homedir(), '.mycomind'), 'tool-workspace');
let child: ChildProcessWithoutNullStreams | undefined;
let sequence = 0;
let tools: ToolSpec[] = [];
const pending = new Map<number, { resolve: (value: any) => void; reject: (error: Error) => void }>();

let shutdownPromise: Promise<void> | undefined;
async function shutdownRuntime() {
  shutdownPromise ??= (async () => {
    const worker = child;
    child = undefined;
    for (const waiter of pending.values()) waiter.reject(new Error('Original MycoMind tool server is shutting down.'));
    pending.clear();
    if (!worker || worker.exitCode !== null) return;
    await new Promise<void>(resolveShutdown => {
      const timer = setTimeout(() => {
        if (worker.exitCode === null) worker.kill('SIGKILL');
        resolveShutdown();
      }, 1500);
      timer.unref();
      worker.once('exit', () => { clearTimeout(timer); resolveShutdown(); });
      worker.kill('SIGTERM');
    });
  })();
  return shutdownPromise;
}
const exitAfterShutdown = () => { void shutdownRuntime().finally(() => process.exit(0)); };
process.once('SIGINT', exitAfterShutdown);
process.once('SIGTERM', exitAfterShutdown);
// The MCP SDK's StdioServerTransport listens for data/error but not stdin EOF.
// Without this handler the Python worker keeps this MCP server alive after its client exits.
process.stdin.once('end', exitAfterShutdown);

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
function callable(spec: ToolSpec) { return riskOf(spec) === 'low' && (!spec.name.startsWith('github_') || !!process.env.GITHUB_TOKEN); }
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
      status: item.name.startsWith('github_') && !process.env.GITHUB_TOKEN ? 'requires-github-auth' : riskOf(item) === 'low' ? 'available' : 'approval-required',
      description: item.description.replace(/^\[.*?\]\s*/, ''),
      inputSchema: item.inputSchema
    }));
}
const requestApprovalTool: ToolSpec = {
  name: 'mycomind_request_tool_approval',
  description: 'Request one-time owner approval to execute any imported medium- or high-risk original MycoMind tool. This queues the exact tool name and arguments; it does not execute anything. The owner reviews and approves it in MycoMind Approvals.',
  inputSchema: { type: 'object', properties: {
    toolName: { type: 'string', description: 'Exact original MycoMind tool name from the catalog.' },
    arguments: { type: 'object', description: 'Exact JSON arguments matching the selected tool input schema.' },
    reason: { type: 'string', description: 'Plain-language explanation of why this action is needed and what it will do.' }
  }, required: ['toolName','arguments','reason'], additionalProperties: false }
};
const executeApprovedTool = 'mycomind_execute_approved_tool';
const catalogTool: ToolSpec = {
  name: 'mycomind_original_tools_catalog',
  description: `Search the complete original MycoMind tool inventory. Returns all imported tool definitions, risk, availability and argument schemas. Every imported tool is discoverable; medium/high-risk execution uses one-time owner approval.`,
  inputSchema: { type: 'object', properties: { query: { type: 'string', description: 'Optional search text.' }, includeRestricted: { type: 'boolean', description: 'Include approval-gated tools. Defaults to true.' } }, additionalProperties: false }
};
try { await initialize(); } catch (error) { await shutdownRuntime(); throw error; }
server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [...tools.map(item => ({
    ...item,
    description: `${item.description}${riskOf(item) === 'low' ? '' : ' [Requires one-time owner approval. To run it, call mycomind_request_tool_approval with this exact tool name, its arguments, and a plain-language reason.]'}`
  })), catalogTool, requestApprovalTool].map(item => ({
    name: item.name, description: item.description, inputSchema: item.inputSchema
  }))
}));
server.setRequestHandler(CallToolRequestSchema, async request => {
  const name = request.params.name;
  const args = (request.params.arguments || {}) as Record<string, unknown>;
  if (name === catalogTool.name) {
    const query = typeof args.query === 'string' ? args.query : '';
    const includeRestricted = args.includeRestricted !== false;
    return { content: [{ type: 'text', text: JSON.stringify({ total: tools.length, available: tools.filter(callable).length, blocked: 0, approvalGated: tools.filter(t => riskOf(t) === 'medium' || riskOf(t) === 'high').length, requiresGithubAuth: tools.filter(t => t.name.startsWith('github_') && !process.env.GITHUB_TOKEN).length, withheld: 0, tools: catalog(query, includeRestricted) }, null, 2) }] };
  }
  if (name === requestApprovalTool.name) {
    const toolName = typeof args.toolName === 'string' ? args.toolName : '';
    const spec = tools.find(item => item.name === toolName);
    if (!spec) throw new Error('Unknown original MycoMind tool. Search the catalog first.');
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
    if (!spec || riskOf(spec) !== approval.risk) throw new Error('The requested tool is no longer eligible for execution.');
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
  if (!spec) throw new Error('Unknown original MycoMind tool. Refresh the catalog and try again.');
  if (riskOf(spec) !== 'low') throw new Error(`The ${riskOf(spec)}-risk tool ${name} is imported and available, but requires one-time owner approval. Call mycomind_request_tool_approval with toolName=${name}, the exact arguments, and a plain-language reason.`);
  if (name.startsWith('github_') && !process.env.GITHUB_TOKEN) throw new Error('GitHub authentication is not configured. Connect GitHub in MycoMind Plugins first.');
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
