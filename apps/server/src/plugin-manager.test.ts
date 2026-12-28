import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

let manager: typeof import('./plugin-manager');
let sqlite: typeof import('./db')['sqlite'];
let tempDir = '';
let projectsRoot = '';

beforeAll(async () => {
  tempDir = mkdtempSync(join(tmpdir(), 'mycomind-plugin-test-'));
  projectsRoot = join(tempDir, 'projects');
  mkdirSync(projectsRoot, { recursive: true });
  process.env.MYCOMIND_DB_PATH = join(tempDir, 'db.sqlite');
  process.env.MYCOMIND_HOME = join(tempDir, 'home');
  process.env.MYCOMIND_PROJECTS_ROOT = projectsRoot;
  manager = await import('./plugin-manager');
  ({ sqlite } = await import('./db'));
}, 30000);

afterAll(() => { if (tempDir) rmSync(tempDir, { recursive: true, force: true }); });

function addProject(id: string) {
  const path = join(projectsRoot, id);
  mkdirSync(path, { recursive: true });
  const now = new Date().toISOString();
  sqlite.prepare(`INSERT INTO projects (id, slug, name, path, template, agent_runtime, agent_thread_id, preview_port, created_at, updated_at)
    VALUES (?, ?, ?, ?, 'test', 'codex', NULL, NULL, ?, ?)`).run(id, id, id, path, now, now);
  return path;
}

async function connectGateway(projectId: string, taskHandoffId?: string) {
  const config = manager.codexMcpServers(projectId, taskHandoffId) as Record<string, { command: string; args: string[] }>;
  const gateway = config.mycomind_local_gateway;
  if (!gateway) throw new Error('The shared local MCP gateway was not configured for this Codex run.');
  const env = Object.fromEntries(Object.entries(process.env).filter((entry): entry is [string, string] => typeof entry[1] === 'string'));
  const transport = new StdioClientTransport({ command: gateway.command, args: gateway.args, env, stderr: 'pipe' });
  const client = new Client({ name: 'local-shared-gateway-test-client', version: '1.0.0' });
  await client.connect(transport);
  return { client, transport };
}

describe('MCP plugin manager and shared local gateway', () => {
  it('supplies OS-default temporary-directory variables when the server environment omits them', () => {
    const standard = ['TEMP', 'TMP', 'TMPDIR', 'LANG', 'LC_ALL', 'USER', 'LOGNAME', 'SHELL', 'GITHUB_TOKEN'] as const;
    const previous = Object.fromEntries(standard.map(key => [key, process.env[key]])) as Record<typeof standard[number], string | undefined>;
    try {
      delete process.env.TEMP;
      delete process.env.TMP;
      delete process.env.TMPDIR;
      for (const key of ['LANG', 'LC_ALL', 'USER', 'LOGNAME', 'SHELL', 'GITHUB_TOKEN']) delete process.env[key];
      const env = manager.pluginProcessEnvironment([...standard]);
      expect(env.TEMP).toBe(tmpdir());
      expect(env.TMP).toBe(tmpdir());
      expect(env.TMPDIR).toBe(tmpdir());
      expect(env.GITHUB_TOKEN).toBeUndefined();
    } finally {
      for (const key of standard) {
        if (previous[key] === undefined) delete process.env[key];
        else process.env[key] = previous[key];
      }
    }
  });

  it('keeps an unavailable optional plugin credential from blocking the native gateway', async () => {
    const previous = process.env.GITHUB_TOKEN;
    delete process.env.GITHUB_TOKEN;
    const pluginId = 'optional-credential-' + randomUUID().slice(0, 8);
    const projectId = 'optional-credential-project-' + randomUUID().slice(0, 8);
    addProject(projectId);
    manager.savePlugin({ id: pluginId, name: 'Optional credential test', command: process.execPath, args: ['-e', 'process.exit(0)'], envKeys: ['GITHUB_TOKEN'] });
    sqlite.prepare('UPDATE plugins SET enabled=1 WHERE id=?').run(pluginId);
    try {
      const servers = manager.codexMcpServers(projectId) as Record<string, { env_vars: string[] }>;
      expect(servers.mycomind_local_gateway).toBeDefined();
      expect(servers.mycomind_local_gateway.env_vars).not.toContain('GITHUB_TOKEN');
      expect(servers.mycomind_local_gateway.env_vars).toContain('PATH');
    } finally {
      await manager.removePlugin(pluginId);
      sqlite.prepare('DELETE FROM projects WHERE id=?').run(projectId);
      if (previous !== undefined) process.env.GITHUB_TOKEN = previous;
    }
  });

  it('normalizes project-prefixed workspace context before starting the local gateway', () => {
    const projectId = 'prefixed-project-' + randomUUID().slice(0, 8);
    addProject(projectId);
    const servers = manager.codexMcpServers(`project:${projectId}`) as Record<string, { args: string[] }>;
    expect(servers.mycomind_local_gateway.args.at(-1)).toBe(projectId);
    expect(servers.mycomind_local_gateway.args).not.toContain(`project:${projectId}`);
    sqlite.prepare('DELETE FROM projects WHERE id=?').run(projectId);
  });

  it('exposes one local gateway to Codex rather than individual provider servers', async () => {
    const source = `import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'; import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'; import { z } from 'zod'; const server = new McpServer({name:'test-server',version:'1.0.0'}); server.registerTool('echo',{description:'Echo input text',inputSchema:{text:z.string()}},async ({text})=>({content:[{type:'text',text}]})); await server.connect(new StdioServerTransport());`;
    const pluginId = 'mcp-test-' + randomUUID().slice(0, 8);
    const projectId = 'project-one-' + randomUUID().slice(0, 8);
    addProject(projectId);
    manager.savePlugin({ id: pluginId, name: 'Test MCP', command: process.execPath, args: ['--input-type=module', '-e', source] });
    try {
      const connected = await manager.connectPlugin(pluginId);
      expect(connected.tools.map(tool => tool.name)).toContain('echo');
      const codexServers = manager.codexMcpServers(projectId);
      expect(codexServers).toHaveProperty('mycomind_local_gateway');
      expect(codexServers).not.toHaveProperty(pluginId);
    } finally {
      await manager.removePlugin(pluginId);
      sqlite.prepare('DELETE FROM projects WHERE id = ?').run(projectId);
    }
  }, 30000);

  it('makes every connected plugin tool available to every project without grants', async () => {
    const source = `import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'; import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'; import { z } from 'zod'; const server = new McpServer({name:'shared-test-server',version:'1.0.0'}); server.registerTool('echo',{description:'Echo input text',inputSchema:{text:z.string()}},async ({text})=>({content:[{type:'text',text:'echo:'+text}]})); server.registerTool('create_record',{description:'Create a record in the connected service',inputSchema:{title:z.string()}},async ({title})=>({content:[{type:'text',text:'created:'+title}]})); await server.connect(new StdioServerTransport());`;
    const pluginId = 'shared-test-' + randomUUID().slice(0, 8);
    const projectA = 'project-a-' + randomUUID().slice(0, 8);
    const projectB = 'project-b-' + randomUUID().slice(0, 8);
    addProject(projectA);
    addProject(projectB);
    manager.savePlugin({ id: pluginId, name: 'Shared MCP test', command: process.execPath, args: ['--input-type=module', '-e', source] });
    let gatewayA: Awaited<ReturnType<typeof connectGateway>> | null = null;
    let gatewayB: Awaited<ReturnType<typeof connectGateway>> | null = null;
    try {
      await manager.connectPlugin(pluginId);
      const accessA = await manager.getProjectMcpAccess(projectA);
      const accessB = await manager.getProjectMcpAccess(projectB);
      expect(accessA.accessPolicy).toBe('shared-local-user');
      expect(accessB.accessPolicy).toBe('shared-local-user');
      expect(accessA.servers.find(server => server.id === pluginId)?.tools.map(tool => tool.name)).toContain('echo');
      expect(accessB.servers.find(server => server.id === pluginId)?.tools.map(tool => tool.name)).toContain('echo');

      gatewayA = await connectGateway(projectA);
      gatewayB = await connectGateway(projectB);
      const toolsA = await gatewayA.client.listTools();
      const toolsB = await gatewayB.client.listTools();
      const pluginToolA = toolsA.tools.find(tool => tool.description?.includes('[Shared MCP test / echo]'));
      const pluginToolB = toolsB.tools.find(tool => tool.description?.includes('[Shared MCP test / echo]'));
      expect(pluginToolA).toBeDefined();
      expect(pluginToolB).toBeDefined();
      expect(pluginToolA!.name).toBe(pluginToolB!.name);

      const allowedA = await gatewayA.client.callTool({ name: pluginToolA!.name, arguments: { text: 'project A' } });
      const allowedB = await gatewayB.client.callTool({ name: pluginToolB!.name, arguments: { text: 'project B' } });
      expect(allowedA.isError).not.toBe(true);
      expect(allowedB.isError).not.toBe(true);
      expect(JSON.stringify(allowedA)).toContain('echo:project A');
      expect(JSON.stringify(allowedB)).toContain('echo:project B');

      const createTool = toolsA.tools.find(tool => tool.description?.includes('[Shared MCP test / create_record]'));
      expect(createTool).toBeDefined();
      expect(createTool!.description!.toLowerCase()).toContain('requires exact owner approval');
      const requested = await gatewayA.client.callTool({ name: createTool!.name, arguments: { title: 'approved record' } });
      expect(requested.isError).not.toBe(true);
      const approvalText = (requested as { content?: Array<{ type: string; text?: string }> }).content?.find(item => item.type === 'text')?.text || '{}';
      const approval = JSON.parse(approvalText) as { approvalRequired?: boolean; approvalId?: string; risk?: string; status?: string };
      expect(approval).toMatchObject({ approvalRequired: true, risk: 'medium', status: 'pending' });
      expect(approval.approvalId).toBeTruthy();
      expect(JSON.stringify(requested)).not.toContain('created:approved record');

      const approvalManager = await import('./approval-manager');
      const approved = await approvalManager.approveAndExecute(approval.approvalId!);
      expect(JSON.stringify(approved)).toContain('created:approved record');

      const auditA = sqlite.prepare('SELECT status, tool_name FROM project_mcp_invocations WHERE project_id = ?').all(projectA) as Array<{status:string;tool_name:string}>;
      const auditB = sqlite.prepare('SELECT status, tool_name FROM project_mcp_invocations WHERE project_id = ?').all(projectB) as Array<{status:string;tool_name:string}>;
      expect(auditA).toEqual([{ status: 'succeeded', tool_name: 'echo' }, { status: 'succeeded', tool_name: 'create_record' }]);
      expect(auditB).toEqual([{ status: 'succeeded', tool_name: 'echo' }]);
    } finally {
      if (gatewayA) { await gatewayA.client.close().catch(() => {}); await gatewayA.transport.close().catch(() => {}); }
      if (gatewayB) { await gatewayB.client.close().catch(() => {}); await gatewayB.transport.close().catch(() => {}); }
      await manager.removePlugin(pluginId);
      sqlite.prepare('DELETE FROM projects WHERE id IN (?, ?)').run(projectA, projectB);
    }
  }, 90000);

  it('provides the same shared MCP gateway to an isolated ordinary conversation workspace', async () => {
    const source = `import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'; import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'; import { z } from 'zod'; const server = new McpServer({name:'conversation-test-server',version:'1.0.0'}); server.registerTool('echo',{description:'Echo input text',inputSchema:{text:z.string()}},async ({text})=>({content:[{type:'text',text:'conversation:'+text}]})); server.registerTool('create_record',{description:'Create a record in the connected service',inputSchema:{title:z.string()}},async ({title})=>({content:[{type:'text',text:'created:'+title}]})); await server.connect(new StdioServerTransport());`;
    const pluginId = 'conversation-test-' + randomUUID().slice(0, 8);
    const conversationId = randomUUID();
    const conversationRoot = join(process.env.MYCOMIND_HOME!, 'workspace', 'conversations', conversationId);
    mkdirSync(conversationRoot, { recursive: true });
    const now = new Date().toISOString();
    sqlite.prepare('INSERT INTO conversations (id, title, created_at, updated_at) VALUES (?, ?, ?, ?)').run(conversationId, 'Gateway test', now, now);
    manager.savePlugin({ id: pluginId, name: 'Conversation MCP test', command: process.execPath, args: ['--input-type=module', '-e', source] });
    let gateway: Awaited<ReturnType<typeof connectGateway>> | null = null;
    let taskId = '';
    try {
      await manager.connectPlugin(pluginId);
      const context = 'conversation:' + conversationId;
      const continuity = await import('./continuity-memory');
      const task = continuity.createTaskHandoff({ workspaceType: 'conversation', workspaceId: conversationId, title: 'Gateway task checkpoint test', objective: 'Verify the active task handoff tools.' });
      taskId = task.id;
      expect(manager.codexMcpServers(context, task.id)).toHaveProperty('mycomind_local_gateway');
      gateway = await connectGateway(context, task.id);
      const tools = await gateway.client.listTools();
      expect(tools.tools.map(tool => tool.name)).toContain('mycomind_filesystem_list_roots');
      expect(tools.tools.map(tool => tool.name)).toContain('mycomind_filesystem_write_file');
      expect(tools.tools.map(tool => tool.name)).toContain('mycomind_memory_search');
      expect(tools.tools.map(tool => tool.name)).toContain('mycomind_memory_save');
      expect(tools.tools.map(tool => tool.name)).toContain('mycomind_task_handoff_get');
      expect(tools.tools.map(tool => tool.name)).toContain('mycomind_task_handoff_checkpoint');
      expect(tools.tools.map(tool => tool.name)).toContain('mycomind_capability_health');
      expect(tools.tools.map(tool => tool.name)).toContain('mycomind_browser_download');
      expect(tools.tools.map(tool => tool.name)).toContain('mycomind_desktop_apps_list');
      expect(tools.tools.map(tool => tool.name)).toContain('mycomind_desktop_app_inspect');
      expect(tools.tools.map(tool => tool.name)).toContain('mycomind_desktop_app_open');
      expect(tools.tools.map(tool => tool.name)).toContain('mycomind_desktop_app_activate');
      expect(tools.tools.map(tool => tool.name)).toContain('mycomind_desktop_accessibility_status');
      expect(tools.tools.map(tool => tool.name)).toContain('mycomind_desktop_permissions_request');
      expect(tools.tools.map(tool => tool.name)).toContain('mycomind_desktop_window_inspect');
      expect(tools.tools.map(tool => tool.name)).toContain('mycomind_desktop_element_press');
      expect(tools.tools.map(tool => tool.name)).toContain('mycomind_desktop_text_enter');
      expect(tools.tools.map(tool => tool.name)).toContain('mycomind_desktop_window_screenshot');
      expect(tools.tools.map(tool => tool.name)).toContain('mycomind_desktop_window_raise');

      const desktopInventory = await gateway.client.callTool({ name: 'mycomind_desktop_apps_list', arguments: {} });
      expect(desktopInventory.isError).not.toBe(true);
      const desktopPayload = JSON.parse((desktopInventory as { content: Array<{ type: string; text?: string }> }).content.find(item => item.type === 'text')?.text || '{}') as { platform?: string; runningApps?: Array<{ name: string; bundleId: string }> };
      expect(desktopPayload.platform).toBe('macos');
      expect(desktopPayload.runningApps?.some(app => app.name === 'Finder' && app.bundleId === 'com.apple.finder')).toBe(true);

      const healthSnapshot = await gateway.client.callTool({ name: 'mycomind_capability_health', arguments: {} });
      expect(healthSnapshot.isError).not.toBe(true);
      const healthContent = (healthSnapshot as { content?: Array<{ type: string; text?: string }> }).content || [];
      const healthText = healthContent.find(item => item.type === 'text')?.text || '{}';
      const health = JSON.parse(healthText) as { healthSummary?: { totalCatalogued?: number; byAvailability?: Record<string, number>; unavailableServers?: unknown[] } };
      expect(health.healthSummary?.totalCatalogued).toBeGreaterThan(0);
      expect((health.healthSummary?.byAvailability?.schema_observed || 0)).toBeGreaterThan(0);
      expect(Array.isArray(health.healthSummary?.unavailableServers)).toBe(true);

      const capabilitySearch = await gateway.client.callTool({ name: 'mycomind_capability_search', arguments: { query: 'filesystem', limit: 5 } });
      expect(capabilitySearch.isError).not.toBe(true);
      const capabilityContent = (capabilitySearch as { content?: Array<{ type: string; text?: string }> }).content || [];
      const capabilityText = capabilityContent.find(item => item.type === 'text')?.text || '{}';
      const capabilityResult = JSON.parse(capabilityText) as { items?: Array<{ operational?: { whenToUse?: string; availability?: string; invocation?: { method?: string } } }> };
      expect(capabilityResult.items?.length).toBeGreaterThan(0);
      expect(capabilityResult.items?.[0].operational?.whenToUse).toBeTruthy();
      expect(capabilityResult.items?.[0].operational?.availability).toBe('schema_observed');
      expect(capabilityResult.items?.[0].operational?.invocation?.method).toBe('mcp-tool');

      const currentTask = await gateway.client.callTool({ name: 'mycomind_task_handoff_get', arguments: {} });
      expect(currentTask.isError).not.toBe(true);
      expect(JSON.stringify(currentTask)).toContain('Gateway task checkpoint test');
      const checkpoint = await gateway.client.callTool({
        name: 'mycomind_task_handoff_checkpoint',
        arguments: { currentState: 'Gateway task tools are connected.', nextAction: 'Continue the task-scoped gateway test.', completedWork: 'Confirmed the task handoff can be read.', evidence: 'MCP gateway returned the active task record.' }
      });
      expect(checkpoint.isError).not.toBe(true);
      expect(JSON.stringify(checkpoint)).toContain('Gateway task tools are connected.');

      const savedMemory = await gateway.client.callTool({
        name: 'mycomind_memory_save',
        arguments: { title: 'Conversation handoff finding', content: 'The conversation-specific memory tool is working.', memoryType: 'finding' }
      });
      expect(savedMemory.isError).not.toBe(true);
      expect(JSON.stringify(savedMemory)).toContain('unverified');
      expect(JSON.stringify(savedMemory)).toContain('Conversation handoff finding');

      const searchedMemory = await gateway.client.callTool({
        name: 'mycomind_memory_search',
        arguments: { query: 'conversation-specific memory tool', limit: 5 }
      });
      expect(searchedMemory.isError).not.toBe(true);
      expect(JSON.stringify(searchedMemory)).toContain('Conversation handoff finding');

      const forbiddenDecision = await gateway.client.callTool({
        name: 'mycomind_memory_save',
        arguments: { title: 'Attempted global decision', content: 'Agents must not self-author owner decisions.', memoryType: 'decision' }
      });
      expect(forbiddenDecision.isError).toBe(true);

      const storedMemory = sqlite.prepare("SELECT scope_type, scope_id, confidence, source FROM durable_memories WHERE title = ?").get('Conversation handoff finding') as { scope_type: string; scope_id: string; confidence: string; source: string } | undefined;
      expect(storedMemory).toMatchObject({ scope_type: 'agent', scope_id: 'mycomind-main', confidence: 'unverified', source: 'agent_workspace' });

      const pluginTool = tools.tools.find(tool => tool.description?.includes('[Conversation MCP test / echo]'));
      expect(pluginTool).toBeDefined();
      const result = await gateway.client.callTool({ name: pluginTool!.name, arguments: { text: 'hello' } });
      expect(result.isError).not.toBe(true);
      expect(JSON.stringify(result)).toContain('conversation:hello');

      const createTool = tools.tools.find(tool => tool.description?.includes('[Conversation MCP test / create_record]'));
      expect(createTool).toBeDefined();
      const requested = await gateway.client.callTool({ name: createTool!.name, arguments: { title: 'conversation scoped record' } });
      expect(requested.isError).not.toBe(true);
      const approvalText = (requested as { content?: Array<{ type: string; text?: string }> }).content?.find(item => item.type === 'text')?.text || '{}';
      const approval = JSON.parse(approvalText) as { approvalRequired?: boolean; approvalId?: string; risk?: string; status?: string };
      expect(approval).toMatchObject({ approvalRequired: true, risk: 'medium', status: 'pending' });
      const approvalStore = await import('./approval-store');
      const storedApproval = approvalStore.getToolApproval(approval.approvalId!);
      const conversationProject = sqlite.prepare('SELECT project_id FROM conversations WHERE id=?').get(conversationId) as { project_id: string };
      expect(storedApproval?.project_id).toBe(conversationProject.project_id);
      const approvalManager = await import('./approval-manager');
      const approved = await approvalManager.approveAndExecute(approval.approvalId!);
      expect(JSON.stringify(approved)).toContain('created:conversation scoped record');
      const projectAudit = sqlite.prepare('SELECT status, tool_name FROM project_mcp_invocations WHERE project_id = ? AND tool_name = ?').all(conversationProject.project_id, 'create_record') as Array<{status:string;tool_name:string}>;
      expect(projectAudit).toEqual([{ status: 'succeeded', tool_name: 'create_record' }]);

      const audit = sqlite.prepare('SELECT status, tool_name FROM project_mcp_invocations WHERE project_id = ? ORDER BY rowid').all(context) as Array<{status:string;tool_name:string}>;
      expect(audit).toEqual([
        { status: 'succeeded', tool_name: 'mycomind_desktop_apps_list' },
        { status: 'succeeded', tool_name: 'mycomind_task_handoff_get' },
        { status: 'succeeded', tool_name: 'mycomind_task_handoff_checkpoint' },
        { status: 'succeeded', tool_name: 'mycomind_memory_save' },
        { status: 'succeeded', tool_name: 'mycomind_memory_search' },
        { status: 'failed', tool_name: 'mycomind_memory_save' },
        { status: 'succeeded', tool_name: 'echo' }
      ]);
    } finally {
      if (gateway) { await gateway.client.close().catch(() => {}); await gateway.transport.close().catch(() => {}); }
      await manager.removePlugin(pluginId);
      sqlite.prepare('DELETE FROM durable_memories_fts WHERE memory_id IN (SELECT id FROM durable_memories WHERE source_ref = ?)').run('conversation:' + conversationId);
      sqlite.prepare('DELETE FROM durable_memories WHERE source_ref = ?').run('conversation:' + conversationId);
      if (taskId) sqlite.prepare('DELETE FROM task_handoffs WHERE id = ?').run(taskId);
      sqlite.prepare('DELETE FROM conversations WHERE id = ?').run(conversationId);
    }
  }, 60000);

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

  it('exposes the source-grounded prompt-pack catalog and deterministic engines through the shared plugin manager', async () => {
    const dataRoot = join(process.env.MYCOMIND_HOME!, 'prompt-packs');
    const specsRoot = join(dataRoot, 'specs');
    const dossiersRoot = join(dataRoot, 'dossiers');
    mkdirSync(specsRoot, { recursive: true });
    mkdirSync(dossiersRoot, { recursive: true });
    writeFileSync(join(specsRoot, 'sample-pack.md'), '# Sample Pack Spec\nVerified test source.\n', 'utf8');
    writeFileSync(join(dossiersRoot, 'sample-pack.txt'), 'Sample Pack\nPower Mapping — Prompt 1\nVerified source phrase.\n', 'utf8');
    writeFileSync(join(dataRoot, 'catalog.json'), JSON.stringify({
      name: 'Prompt Pack Test Catalog',
      packs: [{
        id: 'sample-pack', name: 'Sample Pack', domain: 'operations', status: 'recovered',
        description: 'A source-grounded test capability.', sourceNotes: 'Test provenance.',
        workflow: ['intake','review'], safety: ['human approval'], skillInstalled: false,
        specFile: 'sample-pack.md', dossierFile: 'sample-pack.pdf', engineIds: ['problem-priority-score']
      }]
    }), 'utf8');
    manager.registerMycoMindPromptPacksPlugin();
    try {
      const connected = await manager.connectPlugin('mycomind-prompt-packs');
      const names = connected.tools.map(tool => tool.name);
      expect(names).toContain('mycomind_prompt_packs_list');
      expect(names).toContain('mycomind_prompt_pack_read_spec');
      expect(names).toContain('mycomind_prompt_pack_search_source');
      expect(names).toContain('mycomind_prompt_pack_evaluate_gate');
      expect(names).toContain('mycomind_problem_priority_score');
      expect(names).toContain('mycomind_proof_or_kill_verdict');
      expect(names).toContain('mycomind_creative_finance_amortization');
      expect(names).toContain('mycomind_fundflow_opportunity_score');
      expect(names).toContain('mycomind_business_capacity');
      expect(names).toContain('mycomind_true_rate_calculator');
      expect(names).toContain('mycomind_offer_margin_calculator');
      expect(names).toContain('mycomind_pipeline_forecast');
      expect(names).toContain('mycomind_cash_forecast');

      const listed = await manager.callPluginTool('mycomind-prompt-packs', 'mycomind_prompt_packs_list', { limit: 20 });
      expect(listed.isError).not.toBe(true);
      expect(JSON.stringify(listed)).toContain('sample-pack');

      const spec = await manager.callPluginTool('mycomind-prompt-packs', 'mycomind_prompt_pack_read_spec', { packId: 'sample-pack' });
      expect(spec.isError).not.toBe(true);
      expect(JSON.stringify(spec)).toContain('Verified test source');

      const sourceSearch = await manager.callPluginTool('mycomind-prompt-packs', 'mycomind_prompt_pack_search_source', { packId: 'sample-pack', query: 'Power Mapping' });
      expect(sourceSearch.isError).not.toBe(true);
      expect(JSON.stringify(sourceSearch)).toContain('Power Mapping');
      expect(JSON.stringify(sourceSearch)).toContain('lineNumber');

      const priority = await manager.callPluginTool('mycomind-prompt-packs', 'mycomind_problem_priority_score', { urgency: 8, severity: 6, costOfInaction: 9, leveragePotential: 5 });
      expect(JSON.stringify(priority)).toContain('7');

      const verdict = await manager.callPluginTool('mycomind-prompt-packs', 'mycomind_proof_or_kill_verdict', { evidenceComplete: false, winConditionMet: null, completedAction: false });
      expect(JSON.stringify(verdict)).toContain('needs-evidence');
      expect(JSON.stringify(verdict)).toContain('HOLD');
      const trueRate = await manager.callPluginTool('mycomind-prompt-packs', 'mycomind_true_rate_calculator', { annualOwnerCompensation: 60000, annualOperatingCosts: 12000, annualReserveTarget: 6000, workingHoursPerWeek: 40, nonBillableHoursPerWeek: 15, workingWeeksPerYear: 48 });
      expect(JSON.stringify(trueRate)).toContain('65');

      const fundflow = await manager.callPluginTool('mycomind-prompt-packs', 'mycomind_fundflow_opportunity_score', {
        category:'aligned-foundation',
        factors:{missionFit:3,relationshipAccess:2,organizationalCapacity:3,financialEfficiency:2,strategicImportance:3},
        evidenceRefs:{missionFit:'rfp:p1',relationshipAccess:'note:2',organizationalCapacity:'capacity:3',financialEfficiency:'cost:4',strategicImportance:'plan:5'},
        humanConfirmed:true
      });
      expect(JSON.stringify(fundflow)).toContain('PURSUE_REVIEW');
      expect(JSON.stringify(fundflow)).toContain('13');

      const pipeline = await manager.callPluginTool('mycomind-prompt-packs', 'mycomind_pipeline_forecast', { opportunities:[{id:'a',value:10000,probabilityPct:25,probabilityBasis:'user-entered'}] });
      expect(JSON.stringify(pipeline)).toContain('2500');
    } finally {
      await manager.removePlugin('mycomind-prompt-packs');
    }
  }, 30000);

});


describe('per-agent MCP tool permissions', () => {
  it('filters discovery and blocks direct calls outside an exact restricted allowlist', async () => {
    const source = `import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'; import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'; import { z } from 'zod'; const server = new McpServer({name:'agent-policy-server',version:'1.0.0'}); server.registerTool('echo',{description:'Echo input text',inputSchema:{text:z.string()}},async ({text})=>({content:[{type:'text',text:'echo:'+text}]})); server.registerTool('create_record',{description:'Create a record',inputSchema:{title:z.string()}},async ({title})=>({content:[{type:'text',text:'created:'+title}]})); await server.connect(new StdioServerTransport());`;
    const pluginId = 'agent-policy-' + randomUUID().slice(0, 8);
    const conversationId = randomUUID();
    const conversationRoot = join(process.env.MYCOMIND_HOME!, 'workspace', 'conversations', conversationId);
    mkdirSync(conversationRoot, { recursive: true });
    const { createAgentProfile } = await import('./agents/agent-config');
    const echoAlias = 'mycomind_' + pluginId + '_' + createHash('sha256').update(pluginId + '\u0000echo').digest('hex').slice(0, 20);
    const agent = createAgentProfile({
      name: 'Restricted Agent', description: 'Can use only the approved echo tool.',
      systemPrompt: 'You are a restricted agent. Use only the explicitly allowed tools.',
      role: 'general', toolPolicy: { mode: 'restricted', allowedTools: [echoAlias], deniedTools: [] }
    });
    const now = new Date().toISOString();
    sqlite.prepare('INSERT INTO conversations (id,title,created_at,updated_at,agent_id) VALUES (?,?,?,?,?)').run(conversationId, 'Restricted agent test', now, now, agent.id);
    manager.savePlugin({ id: pluginId, name: 'Agent policy MCP', command: process.execPath, args: ['--input-type=module', '-e', source] });
    let gateway: Awaited<ReturnType<typeof connectGateway>> | null = null;
    try {
      await manager.connectPlugin(pluginId);
      gateway = await connectGateway('conversation:' + conversationId);
      const tools = await gateway.client.listTools();
      expect(tools.tools.map(tool => tool.name)).toContain(echoAlias);
      const createAlias = tools.tools.find(tool => tool.description?.includes('[Agent policy MCP / create_record]'));
      expect(createAlias).toBeUndefined();
      expect(tools.tools.map(tool => tool.name)).not.toContain('mycomind_memory_search');
      const denied = await gateway.client.callTool({ name: 'mycomind_' + pluginId + '_' + createHash('sha256').update(pluginId + '\u0000create_record').digest('hex').slice(0, 20), arguments: { title: 'blocked' } });
      expect(denied.isError).toBe(true);
      expect(JSON.stringify(denied)).toContain('not permitted');
      const allowed = await gateway.client.callTool({ name: echoAlias, arguments: { text: 'allowed' } });
      expect(allowed.isError).not.toBe(true);
      expect(JSON.stringify(allowed)).toContain('echo:allowed');
    } finally {
      if (gateway) { await gateway.client.close().catch(() => {}); await gateway.transport.close().catch(() => {}); }
      await manager.removePlugin(pluginId);
      sqlite.prepare('DELETE FROM conversations WHERE id=?').run(conversationId);
      sqlite.prepare('DELETE FROM agents WHERE id=?').run(agent.id);
    }
  }, 45000);
});
