import { describe, expect, it } from 'vitest';
import { canonicalUrl, fuseWebResults, searchWeb } from './web-search';
describe('web search', () => {
  it('normalizes tracking links and rejects non-web URLs', () => {
    expect(canonicalUrl('https://example.com/a?utm_source=x#part')).toBe('https://example.com/a');
    expect(canonicalUrl('javascript:alert(1)')).toBeNull();
  });
  it('deduplicates results and rewards agreement across providers', () => {
    const a = {title:'Example',url:'https://example.com/',snippet:'',source:'A'};
    const b = {...a,source:'B'};
    const results = fuseWebResults([[a,a],[b]]);
    expect(results).toHaveLength(1);
    expect(results[0].source).toBe('A, B');
    expect(results[0].score).toBeCloseTo(2/61);
  });
  it('rejects blank queries before making network requests', async () => {
    await expect(searchWeb('  ')).rejects.toThrow('Enter a search query');
  });
});
