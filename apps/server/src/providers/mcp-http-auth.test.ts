import { describe, expect, it } from 'vitest';
import { isValidBearerAuthorization } from './mcp-http-auth';

const token = 'test-token-with-at-least-thirty-two-characters';

describe('MycoCommander HTTP MCP authentication', () => {
  it('accepts the exact bearer token', () => {
    expect(isValidBearerAuthorization(`Bearer ${token}`, token)).toBe(true);
  });
  it('rejects missing, malformed, or incorrect authorization', () => {
    expect(isValidBearerAuthorization(undefined, token)).toBe(false);
    expect(isValidBearerAuthorization('Basic abc', token)).toBe(false);
    expect(isValidBearerAuthorization(`Bearer ${token}x`, token)).toBe(false);
    expect(isValidBearerAuthorization(`Bearer ${'x'.repeat(token.length)}`, token)).toBe(false);
  });
  it('rejects weak configured secrets', () => {
    expect(isValidBearerAuthorization('Bearer short', 'short')).toBe(false);
  });
});
