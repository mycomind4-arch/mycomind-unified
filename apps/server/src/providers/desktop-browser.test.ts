import { describe, expect, it } from 'vitest';
import { browserTarget } from './desktop-browser';
describe('desktop browser target', () => {
  it('allows an empty target and web URLs', () => {
    expect(browserTarget(undefined)).toBeUndefined();
    expect(browserTarget('https://example.com')).toBe('https://example.com/');
  });
  it('rejects non-web schemes and credentials', () => {
    for (const value of ['file:///etc/passwd','javascript:alert(1)','https://user:pass@example.com',42]) expect(() => browserTarget(value)).toThrow();
  });
});
