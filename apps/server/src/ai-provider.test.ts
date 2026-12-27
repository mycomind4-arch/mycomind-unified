import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import { rmSync } from 'node:fs';

const tempHome = vi.hoisted(() => {
  const base = (process.env.TMPDIR || '/tmp').replace(/\/$/, '');
  const dir = `${base}/mycomind-ai-provider-test-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  process.env.MYCOMIND_HOME = dir;
  process.env.MYCOMIND_DB_PATH = `${dir}/db.sqlite`;
  process.env.MYCOMIND_PROJECTS_ROOT = `${dir}/workspace/projects`;
  return dir;
});

import { app } from './app';
import { runConversationAgent } from './agents/chat-agent';

vi.mock('./agents/chat-agent', () => ({
  recoverInterruptedConversationAgents: vi.fn(() => 0),
  cancelConversationAgent: vi.fn(() => false),
  runConversationAgent: vi.fn(async (_conversationId: string, content: string, model: string) => ({
    answer: `Reply from ${model}: ${content}`,
    provider: 'codex' as const
  }))
}));

afterEach(() => { vi.unstubAllGlobals(); });
afterAll(() => { rmSync(tempHome, { recursive: true, force: true }); });

describe('provider-independent main chat', () => {
  it('stores conversation history and uses the selected supported agent model on each turn', async () => {
    const created = await app.request('/api/conversations', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: 'New conversation' })
    });
    expect(created.status).toBe(201);
    const { conversation } = await created.json() as { conversation: { id: string; agent_id: string; project_id: string } };
    expect(conversation.agent_id).toBe('mycomind-main');
    expect(conversation.project_id).toBe('mycomind-home');

    const scoped = await app.request('/api/conversations?projectId=mycomind-home');
    const scopedData = await scoped.json() as { conversations: Array<{ id: string; project_id: string }> };
    expect(scopedData.conversations.some(item => item.id === conversation.id && item.project_id === 'mycomind-home')).toBe(true);

    const first = await app.request(`/api/conversations/${conversation.id}/messages`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ content: 'Remember this: the project is called MycoMind.', model: 'gpt-6-luna' })
    });
    expect(first.status).toBe(200);

    vi.mocked(runConversationAgent).mockResolvedValueOnce({
      answer: 'It is called MycoMind.',
      provider: 'antigravity'
    });
    const second = await app.request(`/api/conversations/${conversation.id}/messages`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ content: 'What is the project called?', model: 'gpt-5.6-luna' })
    });
    expect(second.status).toBe(200);

    const transcript = await app.request(`/api/conversations/${conversation.id}/messages`);
    const data = await transcript.json() as { messages: Array<{ role: string; content: string; model: string | null; provider: string | null }> };
    expect(data.messages).toHaveLength(4);
    expect(data.messages.map(message => message.role)).toEqual(['user', 'assistant', 'user', 'assistant']);
    expect(data.messages[0].content).toContain('MycoMind');
    expect(data.messages[1].model).toBe('gpt-6-luna');
    expect(data.messages[1].provider).toBe('codex');
    expect(data.messages[3].model).toBe('gpt-5.6-luna');
    expect(data.messages[3].provider).toBe('antigravity');

    const unsupported = await app.request(`/api/conversations/${conversation.id}/messages`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ content: 'Use an unsupported provider model.', model: 'openai/model-a' })
    });
    expect(unsupported.status).toBe(400);
  });

  it('reports coding provider and local fallback status on /api/ai/providers', async () => {
    const response = await app.request('/api/ai/providers');
    expect(response.status).toBe(200);
    const body = await response.json() as { providers: Record<string, Record<string, unknown>> };
    expect(body.providers).toHaveProperty('openrouter');
    expect(body.providers.cloudflareWorkersAI).toMatchObject({ model: '@cf/zai-org/glm-4.7-flash' });
    expect(typeof body.providers.cloudflareWorkersAI.inferenceEnabled).toBe('boolean');
    expect(typeof body.providers.cloudflareWorkersAI.connected).toBe('boolean');
    expect(body.providers.codex).toMatchObject({ available: true, kind: 'cli' });
    expect(body.providers.antigravity).toMatchObject({ kind: 'cli' });
    expect(typeof body.providers.antigravity.binaryFound).toBe('boolean');
    expect(body.providers['gemini-cli']).toMatchObject({ kind: 'cli' });
    expect(body.providers.ollama).toMatchObject({ kind: 'local' });
  });
});
