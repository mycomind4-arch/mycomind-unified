import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { app, projectsRoot, slugify } from './app';
import { chmod, mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { simpleGit } from 'simple-git';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { db, schema } from './db';
import { eq } from 'drizzle-orm';
import { sqlite } from './db';
import { createConversation, listConversationMessages, saveConversationMessage } from './ai-provider';
import { finishAgentRun, startAgentRun } from './agent-performance';
import { createWorkspaceMission } from './workspace-mission-orchestrator';
import { beginConversationActivity, finishConversationActivity, publishConversationActivity } from './conversation-activity';
describe('MycoMind local API', () => {
  it('reports local-only health', async () => { const response = await app.request('/health'); expect(response.status).toBe(200); await expect(response.json()).resolves.toMatchObject({ ok: true, localOnly: true }); });
  it('exposes the canonical workspace registry and contract version', async () => {
    const response = await app.request('/api/workspaces');
    expect(response.status).toBe(200);
    const payload = await response.json() as { contractVersion: number; workspaces: Array<{ id: string; launch: { kind: string } }> };
    expect(payload.contractVersion).toBe(1);
    expect(payload.workspaces.map((workspace) => workspace.id)).toEqual(expect.arrayContaining(['browser', 'book-studio', 'media-studio', 'marketing', 'soundscape', 'web-research', 'component-library', 'development', 'security-workbench', 'live-preview']));
    expect(payload.workspaces.every((workspace) => ['section', 'preview'].includes(workspace.launch.kind))).toBe(true);
  });
  it('exposes persisted cross-workspace mission state and ordered task progress', async () => {
    const id = 'api-mission-' + randomUUID();
    const mission = createWorkspaceMission({
      id, runId: 'api-run-' + id, projectId: 'api-project-' + id, conversationId: 'api-conversation-' + id,
      objective: 'Prepare and verify a book',
      tasks: [
        { workspaceId: 'web-research', title: 'Research', objective: 'Find requirements.' },
        { workspaceId: 'book-studio', title: 'Prepare', objective: 'Apply requirements.', dependsOn: [0] }
      ]
    });
    try {
      const list = await app.request('/api/workspace-missions?projectId=' + mission.projectId);
      expect(list.status).toBe(200);
      await expect(list.json()).resolves.toMatchObject({ missions: [{ id, status: 'active', tasks: [{ title: 'Research' }, { title: 'Prepare', dependsOn: [id + ':task:1'] }] }] });
      const detail = await app.request('/api/workspace-missions/' + id);
      expect(detail.status).toBe(200);
      await expect(detail.json()).resolves.toMatchObject({ mission: { id, objective: 'Prepare and verify a book', verificationStatus: 'unverified' } });
      expect((await app.request('/api/workspace-missions')).status).toBe(400);
    } finally {
      sqlite.prepare('DELETE FROM workspace_missions WHERE id=?').run(id);
    }
  });

  it('creates and retrieves cross-workspace mission handoffs through the local API', async () => {
    const projectId = 'workspace-api-' + randomUUID();
    const conversationId = 'workspace-conversation-' + randomUUID();
    const created = await app.request('/api/workspace-handoffs', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ sourceWorkspace: 'web-research', targetWorkspace: 'book-studio', context: {
        contractVersion: 1, workspaceId: 'book-studio', missionId: randomUUID(),
        projectId, conversationId, objective: 'Prepare a sourced manuscript',
        lifecycle: 'active', artifacts: [{ id: 'research-brief', kind: 'document', name: 'Research brief' }],
        decisions: ['Carry cited research into the manuscript'], updatedAt: new Date().toISOString()
      } })
    });
    expect(created.status).toBe(201);
    const listed = await app.request('/api/workspace-handoffs?projectId=' + projectId + '&conversationId=' + conversationId);
    expect(listed.status).toBe(200);
    const payload = await listed.json() as { handoffs: Array<{ sourceWorkspace: string; targetWorkspace: string; context: { artifacts: Array<{ id: string }> } }> };
    expect(payload.handoffs).toHaveLength(1);
    expect(payload.handoffs[0]).toMatchObject({ sourceWorkspace: 'web-research', targetWorkspace: 'book-studio' });
    expect(payload.handoffs[0].context.artifacts[0].id).toBe('research-brief');
    const invalid = await app.request('/api/workspace-handoffs', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ sourceWorkspace: 'book-studio', targetWorkspace: 'book-studio', context: { contractVersion: 1 } })
    });
    expect(invalid.status).toBe(400);
  });
  it('normalizes project names into safe slugs', () => { expect(slugify('My First Project!')).toBe('my-first-project'); expect(slugify('../../bad')).toBe('bad'); });
  it('blocks cross-origin browser requests while allowing the configured local UI', async () => {
    const blocked = await app.request('/health', { headers: { origin: 'https://attacker.example' } });
    expect(blocked.status).toBe(403);
    const fetchBlocked = await app.request('/health', { headers: { 'sec-fetch-site': 'cross-site' } });
    expect(fetchBlocked.status).toBe(403);
    const trustedOrigin = process.env.MYCOMIND_WEB_ORIGIN || 'http://127.0.0.1:5174';
    const allowed = await app.request('/health', { headers: { origin: trustedOrigin } });
    expect(allowed.status).toBe(200);
    for (const localOrigin of ['http://127.0.0.1:5174', 'http://127.0.0.1:5275']) {
      const previewAllowed = await app.request('/api/conversations', {
        method: 'POST', headers: { origin: localOrigin, 'content-type': 'application/json' },
        body: JSON.stringify({ title: 'Trusted local UI origin test' })
      });
      expect(previewAllowed.status).toBe(201);
    }
  });
  it('streams buffered ordinary-conversation agent activity as server-sent events', async () => {
    const conversation = createConversation('Conversation SSE test');
    try {
      beginConversationActivity(conversation.id);
      publishConversationActivity(conversation.id, { kind: 'agent_activity', payload: { action: 'spawn', agents: [{ id: 'specialist-1', name: 'Developer', role: 'developer', status: 'working' }] } });
      publishConversationActivity(conversation.id, { kind: 'command', payload: { command: 'npm test', status: 'started' } });
      finishConversationActivity(conversation.id, { status: 'completed' });
      const response = await app.request('/api/conversations/' + conversation.id + '/events');
      expect(response.status).toBe(200);
      const body = await response.text();
      expect(body).toContain('event: agent_activity');
      expect(body).toContain('event: command');
      expect(body).toContain('event: conversation.finished');
      expect(body).toContain('Developer');
    } finally {
      sqlite.prepare('DELETE FROM conversations WHERE id=?').run(conversation.id);
    }
  });
  it('requires a connected provider for Book Studio AI', async () => {
    const response = await app.request('/api/ai/text', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt: 'Write a paragraph.' }) });
    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({ error: expect.stringContaining('Connect OpenRouter') });
  });
  it('creates, configures and disables independent agent identities through the local API', async () => {
    const created = await app.request('/api/agents', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'API Researcher', description: 'Researches a task and checks evidence.',
        systemPrompt: 'You are an independent research specialist. Cite sources and report uncertainty.',
        role: 'research', preferredProvider: 'antigravity', maxConcurrentAgents: 2, maxSpecialists: 1
      })
    });
    expect(created.status).toBe(201);
    const payload = await created.json() as { agent: { id: string; version: number; role: string } };
    expect(payload.agent).toMatchObject({ version: 1, role: 'research' });
    const detail = await app.request('/api/agents/' + payload.agent.id);
    expect(detail.status).toBe(200);
    const updated = await app.request('/api/agents/' + payload.agent.id, {
      method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ enabled: false })
    });
    expect(updated.status).toBe(200);
    await expect(updated.json()).resolves.toMatchObject({ agent: { enabled: false, version: 2 } });
    const blockedConversation = await app.request('/api/conversations', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: 'Disabled agent', agentId: payload.agent.id })
    });
    expect(blockedConversation.status).toBe(404);
    const invalid = await app.request('/api/agents', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Bad', description: 'Bad profile', systemPrompt: 'Too short', role: 'root' })
    });
    expect(invalid.status).toBe(400);
    sqlite.prepare('DELETE FROM agents WHERE id=?').run(payload.agent.id);
  });
  it('exposes a disabled-by-default autonomous business operator with explicit daily-cycle activation', async () => {
    const agentId = 'autonomous-entrepreneur';
    const initial = await app.request('/api/agents/' + agentId + '/operator');
    expect(initial.status).toBe(200);
    await expect(initial.json()).resolves.toMatchObject({ settings: { enabled: 0, timezone: 'America/Los_Angeles', max_cycle_minutes: 15 } });

    const blockedEnable = await app.request('/api/agents/' + agentId + '/operator', {
      method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ enabled: true })
    });
    expect(blockedEnable.status).toBe(400);

    const enabled = await app.request('/api/agents/' + agentId + '/operator', {
      method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ enabled: true, confirmEnable: true })
    });
    expect(enabled.status).toBe(200);
    await expect(enabled.json()).resolves.toMatchObject({ settings: { enabled: 1 } });

    const objective = await app.request('/api/agents/' + agentId + '/operator/objectives', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: 'Find evidence-backed revenue opportunities', priority: 5 })
    });
    expect(objective.status).toBe(201);
    await expect(objective.json()).resolves.toMatchObject({ objective: { status: 'active', priority: 5 } });

    const paused = await app.request('/api/agents/' + agentId + '/operator', {
      method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ enabled: false })
    });
    expect(paused.status).toBe(200);
    sqlite.prepare('DELETE FROM business_operator_objectives WHERE agent_id=?').run(agentId);
    sqlite.prepare('DELETE FROM business_operator_cycles WHERE agent_id=?').run(agentId);
    sqlite.prepare('DELETE FROM business_operator_settings WHERE agent_id=?').run(agentId);
  });

  it('keeps agent conversations and owner-confirmed agent memories isolated by identity', async () => {
    const one = await app.request('/api/agents', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Private Researcher', description: 'Maintains research continuity.', systemPrompt: 'You are a private research agent. Keep its memories scoped to this identity.' }) });
    const two = await app.request('/api/agents', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Private Builder', description: 'Maintains build continuity.', systemPrompt: 'You are a private build agent. Keep its memories scoped to this identity.' }) });
    const a = (await one.json() as any).agent;
    const b = (await two.json() as any).agent;
    try {
      const saved = await app.request('/api/agents/' + a.id + '/memories', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: 'Research preference', content: 'Prioritize primary sources and preserve citations.', memoryType: 'preference' }) });
      expect(saved.status).toBe(201);
      const memory = (await saved.json() as any).memory;
      expect(memory).toMatchObject({ scope_type: 'agent', scope_id: a.id, confidence: 'confirmed', source: 'owner_agent_memory' });
      const listA = await app.request('/api/agents/' + a.id + '/memories');
      const listB = await app.request('/api/agents/' + b.id + '/memories');
      expect((await listA.json() as any).memories.map((item: any) => item.id)).toContain(memory.id);
      expect((await listB.json() as any).memories.map((item: any) => item.id)).not.toContain(memory.id);
      const blockedDelete = await app.request('/api/agents/' + b.id + '/memories/' + memory.id, { method: 'DELETE' });
      expect(blockedDelete.status).toBe(404);
      const deleted = await app.request('/api/agents/' + a.id + '/memories/' + memory.id, { method: 'DELETE' });
      expect(deleted.status).toBe(200);
      const threadA = createConversation('Research thread', a.id);
      const threadB = createConversation('Build thread', b.id);
      saveConversationMessage(threadA.id, 'user', 'Research-only prompt', null, null);
      expect(listConversationMessages(threadB.id)).toHaveLength(0);
      expect(listConversationMessages(threadA.id)).toHaveLength(1);
      sqlite.prepare('DELETE FROM conversations WHERE id IN (?,?)').run(threadA.id, threadB.id);
    } finally {
      sqlite.prepare('DELETE FROM agents WHERE id IN (?,?)').run(a.id, b.id);
    }
  });
  it('exposes agent performance, owner feedback and improvement signals through the local API', async () => {
    const created = await app.request('/api/agents', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Performance Agent', description: 'Tracks its task quality and execution.', systemPrompt: 'You are a performance test agent. Record accurate outcomes and explain uncertainty.', role: 'general' }) });
    const agent = (await created.json() as any).agent;
    try {
      const conversation = createConversation('Performance API thread', agent.id);
      const runId = startAgentRun({ agentId: agent.id, conversationId: conversation.id, provider: 'codex', model: 'gpt-6-luna', taskClass: 'general', maxConcurrentAgents: 1, maxSpecialists: 0 });
      finishAgentRun(runId, { status: 'succeeded', provider: 'codex', model: 'gpt-6-luna', durationMs: 1250 });
      const metrics = await app.request('/api/agents/' + agent.id + '/metrics?days=30');
      expect(metrics.status).toBe(200);
      await expect(metrics.json()).resolves.toMatchObject({ summary: { totalRuns: 1, successfulRuns: 1 } });
      const invalidRunFeedback = await app.request('/api/agents/' + agent.id + '/feedback', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ runId: 'another-agents-run', rating: 5, category: 'quality' }) });
      expect(invalidRunFeedback.status).toBe(404);
      const feedback = await app.request('/api/agents/' + agent.id + '/feedback', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ runId, rating: 5, category: 'quality', note: 'Clear and accurate.' }) });
      expect(feedback.status).toBe(201);
      const improvements = await app.request('/api/agents/' + agent.id + '/improvements?days=30');
      expect(improvements.status).toBe(200);
      await expect(improvements.json()).resolves.toHaveProperty('signals');
      const summary = await app.request('/api/agent-performance?days=30');
      expect(summary.status).toBe(200);
      expect((await summary.json() as any).agents.some((row: any) => row.id === agent.id)).toBe(true);
      sqlite.prepare('DELETE FROM conversations WHERE id=?').run(conversation.id);
      sqlite.prepare('DELETE FROM agent_feedback WHERE run_id=?').run(runId);
      sqlite.prepare('DELETE FROM agent_runs WHERE id=?').run(runId);
    } finally {
      sqlite.prepare('DELETE FROM agent_feedback WHERE agent_id=?').run(agent.id);
      sqlite.prepare('DELETE FROM agents WHERE id=?').run(agent.id);
    }
  });
  it('lists projects as a collection', async () => { const response = await app.request('/api/projects'); expect(response.status).toBe(200); await expect(response.json()).resolves.toHaveProperty('projects'); });
  it('creates a project folder, persists its record and initializes a Git checkpoint', async () => {
    const name = 'Project Creation API Test ' + Date.now();
    let projectId = '';
    let projectPath = '';
    try {
      const response = await app.request('/api/projects', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name })
      });
      expect(response.status).toBe(201);
      const payload = await response.json() as { project: { id: string; name: string; path: string; template: string } };
      projectId = payload.project.id;
      projectPath = payload.project.path;
      expect(payload.project).toMatchObject({ name, template: 'react-vite-tailwind' });
      expect(projectPath.startsWith(projectsRoot + '/')).toBe(true);
      expect(await readFile(join(projectPath, 'package.json'), 'utf8')).toContain('"scripts"');
      const git = simpleGit(projectPath);
      expect(await git.checkIsRepo()).toBe(true);
      expect((await git.log()).latest?.message).toBe('mycomind: initial project');
      const listed = await app.request('/api/projects');
      expect((await listed.json() as { projects: Array<{ id: string }> }).projects.some(project => project.id === projectId)).toBe(true);
    } finally {
      if (projectId) await db.delete(schema.projects).where(eq(schema.projects.id, projectId));
      if (projectPath) await rm(projectPath, { recursive: true, force: true });
    }
  }, 15000);
  it('returns shared local-user MCP access for every project without per-project grants', async () => {
    const projectId = 'mcp-access-route-' + Date.now();
    const now = new Date().toISOString();
    try {
      await db.insert(schema.projects).values({ id: projectId, slug: projectId, name: 'MCP access route test', path: tmpdir(), template: 'test', agentRuntime: 'codex', agentThreadId: null, previewPort: null, createdAt: now, updatedAt: now });
      const access = await app.request('/api/projects/' + projectId + '/mcp-access');
      expect(access.status).toBe(200);
      await expect(access.json()).resolves.toMatchObject({ projectId, accessPolicy: 'shared-local-user', servers: expect.any(Array) });
      const activity = await app.request('/api/projects/' + projectId + '/mcp-invocations');
      expect(activity.status).toBe(200);
      await expect(activity.json()).resolves.toMatchObject({ invocations: [] });
    } finally { await db.delete(schema.projects).where(eq(schema.projects.id, projectId)); }
  });
  it('rejects malformed GitHub repository identifiers before attempting a clone', async () => {
    const response = await app.request('/api/projects/import-github', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ repository: '--help' }) });
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({ error: expect.stringContaining('owner/repository') });
  });
  it('clones a GitHub repository into the managed workspace and preserves its origin and Git history', async () => {
    const mockBin = await mkdtemp(join(tmpdir(), 'mycomind-gh-cli-'));
    const mockGh = join(mockBin, 'gh');
    const previousPath = process.env.PATH;
    const projectName = 'GitHub Import Test ' + Date.now();
    let importedPath = '';
    let projectId = '';
    const script = `#!/bin/sh\nif [ "$1" = "repo" ] && [ "$2" = "view" ]; then\n  printf '%s\\n' '{"nameWithOwner":"mycomind4-arch/demo-repo","url":"https://github.com/mycomind4-arch/demo-repo","defaultBranchRef":{"name":"main"}}'\n  exit 0\nfi\nif [ "$1" = "repo" ] && [ "$2" = "clone" ]; then\n  repo="$3"; dest="$4"; mkdir -p "$dest" || exit 1\n  git -C "$dest" init -q || exit 1\n  git -C "$dest" config user.name Test || exit 1\n  git -C "$dest" config user.email test@example.invalid || exit 1\n  printf '# Imported repository\\n' > "$dest/README.md"\n  git -C "$dest" add README.md || exit 1\n  git -C "$dest" commit -qm 'Initial repository commit' || exit 1\n  git -C "$dest" remote add origin "https://github.com/$repo.git" || exit 1\n  exit 0\nfi\nexit 2\n`;
    try {
      await writeFile(mockGh, script, 'utf8');
      await chmod(mockGh, 0o755);
      process.env.PATH = mockBin + ':' + (previousPath || '');
      const response = await app.request('/api/projects/import-github', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ repository: 'mycomind4-arch/demo-repo', name: projectName })
      });
      expect(response.status).toBe(201);
      const data = await response.json() as { project: { id: string; path: string }; sourceRepository: string; defaultBranch: string; gitHistoryPreserved: boolean };
      projectId = data.project.id;
      importedPath = data.project.path;
      expect(data.sourceRepository).toBe('mycomind4-arch/demo-repo');
      expect(data.defaultBranch).toBe('main');
      expect(data.gitHistoryPreserved).toBe(true);
      expect(importedPath.startsWith(projectsRoot + '/')).toBe(true);
      const git = simpleGit(importedPath);
      expect(await git.checkIsRepo()).toBe(true);
      expect((await git.getRemotes(true)).find(remote => remote.name === 'origin')?.refs.fetch).toBe('https://github.com/mycomind4-arch/demo-repo.git');
      expect((await git.log()).total).toBe(1);
      expect(await readFile(join(importedPath, 'README.md'), 'utf8')).toContain('Imported repository');
    } finally {
      if (projectId) await db.delete(schema.projects).where(eq(schema.projects.id, projectId));
      if (importedPath) await rm(importedPath, { recursive: true, force: true });
      if (previousPath === undefined) delete process.env.PATH; else process.env.PATH = previousPath;
      await rm(mockBin, { recursive: true, force: true });
    }
  }, 15000);
  it('lists saved marketing research and requires a real connected search tool', async () => {
    const projectId = 'marketing-research-test-' + Date.now();
    const empty = await app.request('/api/marketing/research?projectId=' + projectId);
    await expect(empty.json()).resolves.toMatchObject({ research: [] });
    const tools = await app.request('/api/marketing/research-tools');
    expect(tools.status).toBe(200);
    await expect(tools.json()).resolves.toHaveProperty('tools');
    const missingQuery = await app.request('/api/marketing/research', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ projectId, pluginId: 'missing', toolName: 'web_search', query: '' }) });
    expect(missingQuery.status).toBe(400);
  });
  it('saves and reloads isolated marketing profiles per workspace', async () => {
    const projectId = 'marketing-test-' + Date.now();
    try {
      const saved = await app.request('/api/marketing/profile', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ projectId, brief: { product: 'Local test product', audience: 'Independent retailers', market: 'United States', goal: 'Acquire paying customers' }, strategy: 'Test strategy' }) });
      expect(saved.status).toBe(200);
      await expect(saved.json()).resolves.toMatchObject({ ok: true, profile: { brief: { product: 'Local test product', audience: 'Independent retailers' }, strategy: 'Test strategy' } });
      const loaded = await app.request('/api/marketing/profile?projectId=' + projectId);
      await expect(loaded.json()).resolves.toMatchObject({ profile: { brief: { product: 'Local test product' }, strategy: 'Test strategy' } });
      const invalid = await app.request('/api/marketing/profile?projectId=../private');
      expect(invalid.status).toBe(400);
    } finally {
      const { sqlite } = await import('./db');
      sqlite.prepare('DELETE FROM settings WHERE key = ?').run('marketing:' + projectId);
    }
  });

  it('imports a project, exposes editable files and rejects path traversal', async () => {
    const source = await mkdtemp(join(tmpdir(), 'mycomind-import-source-'));
    await mkdir(join(source, 'src'));
    await writeFile(join(source, 'index.html'), '<h1>Imported app</h1>');
    await writeFile(join(source, 'src', 'main.js'), 'export const value = 1;');
    await writeFile(join(source, '.env'), 'TOKEN=private');
    let importedPath = '';
    let projectId = '';
    try {
      const response = await app.request('/api/projects/import', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ path: source, name: 'Import API Test' }) });
      expect(response.status).toBe(201);
      const data = await response.json() as { project: { id: string; path: string } };
      importedPath = data.project.path; projectId = data.project.id;
      const filesResponse = await app.request('/api/projects/' + projectId + '/files');
      const files = (await filesResponse.json() as { files: { path: string }[] }).files.map(file => file.path);
      expect(files).toContain('index.html');
      expect(files).toContain('src/main.js');
      expect(files).not.toContain('.env');
      const read = await app.request('/api/projects/' + projectId + '/file?path=' + encodeURIComponent('src/main.js'));
      expect((await read.json() as { content: string }).content).toContain('value = 1');
      const saved = await app.request('/api/projects/' + projectId + '/file', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ path: 'src/main.js', content: 'export const value = 2;' }) });
      expect(saved.status).toBe(200);
      expect(await readFile(join(importedPath, 'src/main.js'), 'utf8')).toContain('value = 2');
      const traversal = await app.request('/api/projects/' + projectId + '/file?path=' + encodeURIComponent('../../package.json'));
      expect(traversal.status).toBe(400);
      const created = await app.request('/api/projects/' + projectId + '/file', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ path: 'NewComponent.jsx' }) });
      expect(created.status).toBe(201);
      expect(await readFile(join(importedPath, 'NewComponent.jsx'), 'utf8')).toBe('');
      const previewStart = await app.request('/api/projects/' + projectId + '/preview', { method: 'POST' });
      expect(previewStart.status).toBe(202);
      let previewStatus = 'starting';
      for (let attempt = 0; attempt < 40 && previewStatus !== 'ready' && previewStatus !== 'failed'; attempt++) {
        await new Promise(resolve => setTimeout(resolve, 250));
        const previewResponse = await app.request('/api/projects/' + projectId + '/preview');
        previewStatus = ((await previewResponse.json()) as { preview: { status: string } }).preview.status;
      }
      expect(previewStatus).toBe('ready');
      await app.request('/api/projects/' + projectId + '/preview', { method: 'DELETE' });
    } finally {
      if (projectId) await app.request('/api/projects/' + projectId + '/preview', { method: 'DELETE' });
      if (projectId) await db.delete(schema.projects).where(eq(schema.projects.id, projectId));
      if (importedPath) await rm(importedPath, { recursive: true, force: true });
      await rm(source, { recursive: true, force: true });
    }
  }, 20000);
});
