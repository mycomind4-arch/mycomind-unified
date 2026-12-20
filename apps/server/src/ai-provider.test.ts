import { afterEach, describe, expect, it, vi } from 'vitest';
import { app } from './app';

vi.mock('./agents/chat-agent', () => ({
  runConversationAgent: vi.fn(async (_conversationId: string, content: string, model: string) => `Reply from ${model}: ${content}`)
}));

afterEach(() => { vi.unstubAllGlobals(); });

describe('provider-independent main chat', () => {
  it('stores conversation history and uses the selected supported agent model on each turn', async () => {
    const created = await app.request('/api/conversations', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: 'New conversation' })
    });
    expect(created.status).toBe(201);
    const { conversation } = await created.json() as { conversation: { id: string } };

    const first = await app.request(`/api/conversations/${conversation.id}/messages`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ content: 'Remember this: the project is called MycoMind.', model: 'gpt-6-luna' })
    });
    expect(first.status).toBe(200);

    const second = await app.request(`/api/conversations/${conversation.id}/messages`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ content: 'What is the project called?', model: 'gpt-5.6-luna' })
    });
    expect(second.status).toBe(200);

    const transcript = await app.request(`/api/conversations/${conversation.id}/messages`);
    const data = await transcript.json() as { messages: Array<{ role: string; content: string; model: string | null }> };
    expect(data.messages).toHaveLength(4);
    expect(data.messages.map(message => message.role)).toEqual(['user', 'assistant', 'user', 'assistant']);
    expect(data.messages[0].content).toContain('MycoMind');
    expect(data.messages[1].model).toBe('gpt-6-luna');
    expect(data.messages[3].model).toBe('gpt-5.6-luna');

    const unsupported = await app.request(`/api/conversations/${conversation.id}/messages`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ content: 'Use an unsupported provider model.', model: 'openai/model-a' })
    });
    expect(unsupported.status).toBe(400);
  });
});
