import { afterEach, describe, expect, it, vi } from 'vitest';
import { app } from './app';

afterEach(() => { vi.unstubAllGlobals(); });

describe('provider-independent main chat', () => {
  it('stores a conversation and transfers its full text history when the next turn switches models', async () => {
    const requests: Array<{ model: string; messages: Array<{role:string;content:string}> }> = [];
    const mockFetch = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/auth/key')) return new Response(JSON.stringify({ data: { label: 'test' } }), { status: 200, headers: { 'content-type': 'application/json' } });
      if (url.endsWith('/chat/completions')) {
        const body = JSON.parse(String(init?.body)) as { model: string; messages: Array<{role:string;content:string}> };
        requests.push(body);
        return new Response(JSON.stringify({ choices: [{ message: { content: 'Reply ' + requests.length } }] }), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      return new Response('{}', { status: 404 });
    });
    vi.stubGlobal('fetch', mockFetch);
    await app.request('/api/ai/providers/openrouter/disconnect', { method: 'POST' });
    const connected = await app.request('/api/ai/providers/openrouter/connect', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ apiKey: 'test-key' }) });
    expect(connected.status).toBe(200);
    const created = await app.request('/api/conversations', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: 'New conversation' }) });
    const { conversation } = await created.json() as { conversation: { id: string } };
    const first = await app.request(`/api/conversations/${conversation.id}/messages`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ content: 'Remember this: the project is called MycoMind.', model: 'openai/model-a' }) });
    expect(first.status).toBe(200);
    const second = await app.request(`/api/conversations/${conversation.id}/messages`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ content: 'What is the project called?', model: 'anthropic/model-b' }) });
    expect(second.status).toBe(200);
    expect(requests[0].model).toBe('openai/model-a');
    expect(requests[1].model).toBe('anthropic/model-b');
    expect(requests[1].messages).toEqual([
      { role: 'user', content: 'Remember this: the project is called MycoMind.' },
      { role: 'assistant', content: 'Reply 1' },
      { role: 'user', content: 'What is the project called?' }
    ]);
    const transcript = await app.request(`/api/conversations/${conversation.id}/messages`);
    const data = await transcript.json() as { messages: Array<{role:string;model:string|null}> };
    expect(data.messages).toHaveLength(4);
    expect(data.messages[2].model).toBe('anthropic/model-b');
    await app.request('/api/ai/providers/openrouter/disconnect', { method: 'POST' });
  });
});
