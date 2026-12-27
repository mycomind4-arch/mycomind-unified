import { describe, expect, it } from 'vitest';
import { stagehandMessagesToOpenRouter } from './stagehand-llm';

describe('Stagehand model bridge', () => {
  it('converts Stagehand tool-use and tool-result blocks to OpenRouter chat messages', () => {
    const messages = stagehandMessagesToOpenRouter([
      { role: 'assistant', content: [{ type: 'text', text: 'I will inspect the page.' }, { type: 'tool_use', id: 'call-1', name: 'click', input: { selector: '#continue' } }] },
      { role: 'user', content: [{ type: 'tool_result', toolUseId: 'call-1', content: [{ type: 'text', text: 'Clicked.' }] }] },
    ] as any);
    expect(messages[0]).toMatchObject({
      role: 'assistant',
      tool_calls: [{ id: 'call-1', type: 'function', function: { name: 'click', arguments: '{"selector":"#continue"}' } }],
    });
    expect(messages[1]).toMatchObject({ role: 'tool', tool_call_id: 'call-1', content: 'Clicked.' });
  });

  it('converts supported screenshot images to data URLs', () => {
    const messages = stagehandMessagesToOpenRouter([
      { role: 'user', content: [{ type: 'image', data: 'aGVsbG8=', mimeType: 'image/png' }] },
    ] as any);
    expect(messages[0]).toMatchObject({
      role: 'user',
      content: [{ type: 'image_url', image_url: { url: 'data:image/png;base64,aGVsbG8=' } }],
    });
  });

  it('rejects malformed image payloads instead of forwarding them', () => {
    expect(() => stagehandMessagesToOpenRouter([
      { role: 'user', content: [{ type: 'image', data: 'not valid!', mimeType: 'image/png' }] },
    ] as any)).toThrow(/malformed image block/);
  });
});
