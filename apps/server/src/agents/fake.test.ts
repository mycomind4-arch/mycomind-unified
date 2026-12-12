import { describe, expect, it } from 'vitest';
import { runFakeAdapter } from './fake';

describe('deterministic fake agent adapter', () => {
  it('emits clearly labelled test events without command or file changes', async () => {
    const events = [];
    for await (const event of runFakeAdapter('build a notes app', new AbortController().signal)) events.push(event);
    const messages = events.filter(event => event.kind === 'message').map(event => event.kind === 'message' ? event.payload.text : '');
    expect(events).toHaveLength(2);
    expect(events.every(event => event.kind === 'message')).toBe(true);
    expect(messages.join(' ')).toContain('[FAKE TEST]');
    expect(messages.join(' ')).toContain('no project files were changed');
  });

  it('stops when its abort signal is triggered', async () => {
    const controller = new AbortController();
    const iterator = runFakeAdapter('cancel me', controller.signal);
    await iterator.next();
    controller.abort();
    await expect(iterator.next()).rejects.toMatchObject({ name: 'AbortError' });
  });
});
