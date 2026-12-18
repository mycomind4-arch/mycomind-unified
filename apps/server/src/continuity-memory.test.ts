import { afterEach, describe, expect, it } from 'vitest';
import { importChatGPTExport, normalizeChatGPTExport, searchMemory, getMemoryThread, memoryStatus } from './continuity-memory';
import { sqlite } from './db';
import { app } from './app';

const fixture = [{
  id: 'fixture-chat-001',
  title: 'QuoteCheck pricing decision',
  create_time: 1730000000,
  update_time: 1730000100,
  current_node: 'a2',
  mapping: {
    a0: { id: 'a0', parent: null, message: { id: 'm0', author: { role: 'user' }, create_time: 1730000000, content: { parts: ['We should test a paid QuoteCheck report.'] } } },
    a1: { id: 'a1', parent: 'a0', message: { id: 'm1', author: { role: 'assistant' }, create_time: 1730000050, content: { parts: ['Start with a one-time price and validate demand.'] } } },
    a2: { id: 'a2', parent: 'a1', message: { id: 'm2', author: { role: 'user' }, create_time: 1730000100, content: { parts: ['Do not invent market prices.'] } } }
  }
}];

describe('continuity memory archive', () => {
  it('normalizes active ChatGPT conversation branches in chronological order', () => {
    const normalized = normalizeChatGPTExport(fixture);
    expect(normalized).toHaveLength(1);
    expect(normalized[0].messages.map(m => m.id)).toEqual(['m0', 'm1', 'm2']);
  });
  it('exposes a local API for archive status, import and search', async () => {
    const imported = await app.request('/api/continuity/import/chatgpt', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(fixture)
    });
    expect(imported.status).toBe(201);
    const status = await app.request('/api/continuity/status');
    expect(status.status).toBe(200);
    expect(await status.json()).toMatchObject({ privacy: 'local-only' });
    const search = await app.request('/api/continuity/search?q=' + encodeURIComponent('QuoteCheck pricing'));
    expect(search.status).toBe(200);
    expect((await search.json() as { results: unknown[] }).results.length).toBeGreaterThan(0);
  });
  it('imports idempotently and supports full-text retrieval with source metadata', () => {
    const first = importChatGPTExport(fixture);
    expect(first.importedThreads).toBe(1);
    expect(first.importedMessages).toBe(3);
    const second = importChatGPTExport(fixture);
    expect(second.importedThreads).toBe(0);
    expect(second.skippedExistingThreads).toBe(1);
    const hits = searchMemory('QuoteCheck pricing');
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0]).toMatchObject({ title: 'QuoteCheck pricing decision', source: 'chatgpt', source_thread_id: 'fixture-chat-001' });
    const threadId = String((hits[0] as any).thread_id);
    expect(getMemoryThread(threadId)?.messages).toHaveLength(3);
    expect((memoryStatus() as any).messages).toBeGreaterThanOrEqual(3);
  });
});

afterEach(() => {
  sqlite.prepare("DELETE FROM memory_messages_fts WHERE thread_id IN (SELECT id FROM memory_threads WHERE source_thread_id='fixture-chat-001')").run();
  sqlite.prepare("DELETE FROM memory_threads WHERE source_thread_id='fixture-chat-001'").run();
});
