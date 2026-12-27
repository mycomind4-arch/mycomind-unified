import { describe, expect, it } from 'vitest';
import { buildLiteLLMChatCompletionRequest } from './litellm-gateway';

describe('LiteLLM gateway adapter', () => {
  it('builds a bounded OpenAI-compatible chat request with tools and structured output', () => {
    const request = buildLiteLLMChatCompletionRequest({
      model: 'local-coder',
      messages: [{ role: 'user', content: 'Inspect this page.' }],
      tools: [{ type: 'function', function: { name: 'click', parameters: { type: 'object' } } }],
      toolChoice: 'required',
      responseFormat: { type: 'json_object' },
      temperature: 0,
      stop: ['END']
    });
    expect(request).toMatchObject({
      model: 'local-coder',
      tool_choice: 'required',
      response_format: { type: 'json_object' },
      temperature: 0,
      stop: ['END'],
      stream: false
    });
    expect(request.tools).toHaveLength(1);
  });

  it('rejects empty or oversized model conversations', () => {
    expect(() => buildLiteLLMChatCompletionRequest({ model: 'x', messages: [] })).toThrow(/between 1 and 40/);
    expect(() => buildLiteLLMChatCompletionRequest({ model: 'x', messages: Array.from({ length: 41 }, () => ({ role: 'user' })) })).toThrow(/between 1 and 40/);
  });

  it('rejects malformed model names', () => {
    expect(() => buildLiteLLMChatCompletionRequest({ model: 'bad model name', messages: [{ role: 'user' }] })).toThrow(/model name/);
  });
});
