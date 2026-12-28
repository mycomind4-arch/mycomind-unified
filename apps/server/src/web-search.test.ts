import { describe, expect, it } from 'vitest';
import { canonicalUrl, fuseWebResults, mapWikimediaImageMetadata, searchWeb } from './web-search';
describe('web search', () => {
  it('normalizes tracking links and rejects non-web URLs', () => {
    expect(canonicalUrl('https://example.com/a?utm_source=x#part')).toBe('https://example.com/a');
    expect(canonicalUrl('javascript:alert(1)')).toBeNull();
    expect(canonicalUrl('http://url/?opi=123&q=opaque-google-redirect')).toBeNull();
  });
  it('deduplicates results and rewards agreement across providers', () => {
    const a = {title:'Example',url:'https://example.com/',snippet:'',source:'A'};
    const b = {...a,source:'B'};
    const results = fuseWebResults([[a,a],[b]]);
    expect(results).toHaveLength(1);
    expect(results[0].source).toBe('A, B');
    expect(results[0].score).toBeCloseTo(2/61);
  });
  it('uses query-term relevance to break reciprocal-rank ties in favor of matching sources', () => {
    const results = fuseWebResults([[
      { title: 'Breaking coverage from the space desk', url: 'https://example.org/coverage', snippet: 'A general news report.', source: 'A' },
      { title: 'NASA Artemis mission overview', url: 'https://nasa.gov/artemis', snippet: 'Official mission information.', source: 'B' }
    ]], 30, 'NASA Artemis');
    expect(results[0]?.url).toBe('https://nasa.gov/artemis');
  });
  it('normalizes Wikimedia creator and license metadata for stock-image results', () => {
    const details = mapWikimediaImageMetadata({
      url:'https://upload.wikimedia.org/example/photo.jpg',
      extmetadata:{
        LicenseShortName:{value:'CC BY-SA 4.0'},
        LicenseUrl:{value:'https://creativecommons.org/licenses/by-sa/4.0/'},
        Artist:{value:'<a href="https://commons.wikimedia.org/wiki/User:Photographer">Photographer</a>'},
        Attribution:{value:'Photographer / Wikimedia Commons'}
      }
    });
    expect(details.license).toBe('CC BY-SA 4.0');
    expect(details.licenseUrl).toBe('https://creativecommons.org/licenses/by-sa/4.0/');
    expect(details.creator).toBe('Photographer');
    expect(details.creatorUrl).toBe('https://commons.wikimedia.org/wiki/User:Photographer');
    expect(details.downloadUrl).toBe('https://upload.wikimedia.org/example/photo.jpg');
    expect(details.attribution).toBe('Photographer / Wikimedia Commons');
  });
  it('rejects blank queries before making network requests', async () => {
    await expect(searchWeb('  ')).rejects.toThrow('Enter a search query');
  });
});
