import { describe, expect, it } from 'vitest';
import {
  isValidRangeResponse,
  looksLikeDownloadableContent,
  parseContentDispositionFilename,
  parseContentRange,
  planByteRanges,
  safeDownloadFilename,
} from './direct-http';

describe('JDownloader-inspired direct HTTP handling', () => {
  it('prefers RFC 5987 content-disposition names and handles quoted names', () => {
    expect(parseContentDispositionFilename("attachment; filename*=UTF-8''my%20video.mp4")).toBe('my video.mp4');
    expect(parseContentDispositionFilename('attachment; filename="movie final.mp4"')).toBe('movie final.mp4');
  });

  it('sanitizes path traversal and filesystem-reserved filename characters', () => {
    expect(safeDownloadFilename('../../bad:name?.mp4')).toBe('bad_name_.mp4');
  });

  it('distinguishes downloadable media from HTML error pages', () => {
    expect(looksLikeDownloadableContent('video/mp4', null, 'https://cdn.example.com/file')).toBe(true);
    expect(looksLikeDownloadableContent('text/html; charset=utf-8', null, 'https://example.com/video')).toBe(false);
    expect(looksLikeDownloadableContent('text/html', 'attachment; filename="report.html"', 'https://example.com/file')).toBe(true);
  });

  it('parses range headers and rejects malformed ranges', () => {
    expect(parseContentRange('bytes 0-99/1000')).toEqual({ start: 0, end: 99, total: 1000 });
    expect(parseContentRange('bytes */1000')).toBeNull();
    expect(parseContentRange('bytes 100-10/1000')).toBeNull();
  });

  it('plans non-overlapping ranges that cover the file exactly', () => {
    const ranges = planByteRanges(10_000_000, true, 4, 2_000_000);
    expect(ranges).toHaveLength(4);
    expect(ranges[0]!.start).toBe(0);
    expect(ranges.at(-1)!.end).toBe(9_999_999);
    expect(ranges.reduce((sum, range) => sum + range.length, 0)).toBe(10_000_000);
    expect(ranges.every((range, index) => index === 0 || range.start === ranges[index - 1]!.end + 1)).toBe(true);
  });

  it('only accepts an exact 206 response for a requested range', () => {
    const range = { index: 0, start: 100, end: 199, length: 100 };
    expect(isValidRangeResponse(206, 'bytes 100-199/1000', range)).toBe(true);
    expect(isValidRangeResponse(200, 'bytes 100-199/1000', range)).toBe(false);
    expect(isValidRangeResponse(206, 'bytes 0-99/1000', range)).toBe(false);
  });
});
