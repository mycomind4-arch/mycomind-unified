import { describe, expect, it } from 'vitest';
import { resolveSseCursor } from './sse-cursor';

describe('SSE reconnect cursor', () => {
  it('resumes from the latest valid query or Last-Event-ID cursor', () => {
    expect(resolveSseCursor('4', '9')).toBe(9);
    expect(resolveSseCursor('12', '8')).toBe(12);
    expect(resolveSseCursor(null, '27')).toBe(27);
  });

  it('ignores malformed, negative, fractional and unsafe cursors', () => {
    expect(resolveSseCursor('-1', '1.5')).toBe(0);
    expect(resolveSseCursor('1e6', 'not-a-number')).toBe(0);
    expect(resolveSseCursor('9007199254740992', null)).toBe(0);
    expect(resolveSseCursor('3', '9007199254740992')).toBe(3);
  });
});
