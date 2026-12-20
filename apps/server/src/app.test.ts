import { describe, expect, it } from 'vitest';
import { app, projectsRoot, slugify } from './app';
import { chmod, mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { simpleGit } from 'simple-git';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { db, schema } from './db';
import { eq } from 'drizzle-orm';
import { sqlite } from './db';
import { createConversation } from './ai-provider';
import { beginConversationActivity, finishConversationActivity, publishConversationActivity } from './conversation-activity';
describe('MycoMind local API', () => {
  it('reports local-only health', async () => { const response = await app.request('/health'); expect(response.status).toBe(200); await expect(response.json()).resolves.toMatchObject({ ok: true, localOnly: true }); });
  it('normalizes project names into safe slugs', () => { expect(slugify('My First Project!')).toBe('my-first-project'); expect(slugify('../../bad')).toBe('bad'); });
  it('blocks cross-origin browser requests while allowing the configured local UI', async () => {
    const blocked = await app.request('/health', { headers: { origin: 'https://attacker.example' } });
    expect(blocked.status).toBe(403);
    const fetchBlocked = await app.request('/health', { headers: { 'sec-fetch-site': 'cross-site' } });
    expect(fetchBlocked.status).toBe(403);
    const trustedOrigin = process.env.MYCOMIND_WEB_ORIGIN || 'http://127.0.0.1:5174';
    const allowed = await app.request('/health', { headers: { origin: trustedOrigin } });
    expect(allowed.status).toBe(200);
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
  it('lists projects as a collection', async () => { const response = await app.request('/api/projects'); expect(response.status).toBe(200); await expect(response.json()).resolves.toHaveProperty('projects'); });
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
