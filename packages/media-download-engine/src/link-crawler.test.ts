import { describe, expect, it } from 'vitest';
import { canonicalizeMediaUrl, crawlMediaLinks, extractMediaUrls } from './link-crawler';

describe('JDownloader-inspired link crawler', () => {
  it('extracts and canonicalizes links from pasted text', () => {
    const links = extractMediaUrls('Save this https://example.com/movie.mp4?utm_source=test and https://youtu.be/abc12345');
    expect(links).toHaveLength(2);
    expect(canonicalizeMediaUrl(links[0]!)).toBe('https://example.com/movie.mp4');
  });

  it('deduplicates equivalent URLs and reports rejected input', () => {
    const result = crawlMediaLinks(
      'https://example.com/file.mp4?utm_medium=social https://example.com/file.mp4 https://example.com/file.mp4 ftp://example.com/a.mp4'
    );
    expect(result.links).toHaveLength(1);
    expect(result.duplicatesRemoved).toBe(2);
    expect(result.rejected).toBe(1);
  });

  it('selects host-specific extractors before the generic fallback', () => {
    const result = crawlMediaLinks('https://www.youtube.com/watch?v=abc12345 https://vimeo.com/1234567 https://example.com/watch/one');
    expect(result.links.map(link => link.adapterId)).toEqual(['youtube', 'vimeo', 'yt-dlp-generic']);
  });

  it('recognizes direct media files and respects the crawl limit', () => {
    const result = crawlMediaLinks('https://cdn.example.com/a.mp4 https://cdn.example.com/b.webm https://cdn.example.com/c.mov', { maxLinks: 2 });
    expect(result.links).toHaveLength(2);
    expect(result.links.every(link => link.mediaKind === 'direct-media')).toBe(true);
    expect(result.truncated).toBe(true);
  });

  it('rejects non-http schemes and credentialed URLs', () => {
    expect(() => canonicalizeMediaUrl('file:///etc/passwd')).toThrow(/HTTP and HTTPS/);
    expect(() => canonicalizeMediaUrl('https://user:secret@example.com/file.mp4')).toThrow(/credentials/);
  });
});
