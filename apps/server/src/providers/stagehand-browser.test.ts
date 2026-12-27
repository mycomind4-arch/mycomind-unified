import { describe, expect, it } from 'vitest';
import { validateLoopbackCdpEndpoint } from './embedded-browser';

describe('Stagehand CDP endpoint isolation', () => {
  it('accepts only local HTTP debugging endpoints with an explicit port', () => {
    expect(validateLoopbackCdpEndpoint('http://127.0.0.1:9222/')).toBe('http://127.0.0.1:9222');
    expect(validateLoopbackCdpEndpoint('http://localhost:9222/')).toBe('http://localhost:9222');
    expect(validateLoopbackCdpEndpoint('http://[::1]:9222/')).toBe('http://[::1]:9222');
  });

  it('rejects public, wildcard, credentialed, websocket and malformed endpoints', () => {
    for (const endpoint of [
      'http://0.0.0.0:9222/',
      'http://192.168.1.10:9222/',
      'http://example.com:9222/',
      'https://127.0.0.1:9222/',
      'ws://127.0.0.1:9222/devtools/browser/id',
      'http://user:pass@127.0.0.1:9222/',
      'http://127.0.0.1/',
      'http://127.0.0.1:9222/json/version',
      'http://127.0.0.1:9222/?token=secret',
    ]) expect(() => validateLoopbackCdpEndpoint(endpoint)).toThrow(/loopback only/);
  });

  it('rejects missing and excessively long endpoints', () => {
    expect(() => validateLoopbackCdpEndpoint(undefined)).toThrow(/did not provide/);
    expect(() => validateLoopbackCdpEndpoint('x'.repeat(513))).toThrow(/did not provide/);
  });
});
