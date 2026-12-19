import { describe, expect, it } from 'vitest';
import { app, slugify } from './app';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { db, schema } from './db';
import { eq } from 'drizzle-orm';
describe('MycoMind local API', () => {
  it('reports local-only health', async () => { const response = await app.request('/health'); expect(response.status).toBe(200); await expect(response.json()).resolves.toMatchObject({ ok: true, localOnly: true }); });
  it('normalizes project names into safe slugs', () => { expect(slugify('My First Project!')).toBe('my-first-project'); expect(slugify('../../bad')).toBe('bad'); });
  it('keeps Book Studio AI disabled until an explicit local provider adapter is added', async () => {
    const response = await app.request('/api/ai/text', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt: 'Write a paragraph.' }) });
    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({ error: expect.stringContaining('not connected in this local build') });
  });
  it('lists projects as a collection', async () => { const response = await app.request('/api/projects'); expect(response.status).toBe(200); await expect(response.json()).resolves.toHaveProperty('projects'); });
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
