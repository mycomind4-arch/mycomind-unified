import { describe, expect, it } from 'vitest';
import { embedUrl } from '../../apps/web/src/ui/MediaStudio';

describe('Media Studio video preview routing', () => {
  it('embeds Dailymotion watch pages', () => {
    expect(embedUrl('https://www.dailymotion.com/video/x8abcde')?.src).toBe('https://www.dailymotion.com/embed/video/x8abcde?autoplay=1&mute=1');
  });
  it('embeds Dailymotion short links', () => {
    expect(embedUrl('https://dai.ly/x8abcde')?.src).toBe('https://www.dailymotion.com/embed/video/x8abcde?autoplay=1&mute=1');
  });
  it('embeds Cloudflare Stream playback URLs', () => {
    expect(embedUrl('https://customer-abc.cloudflarestream.com/0123456789abcdef/manifest/video.m3u8')?.src).toBe('https://iframe.videodelivery.net/0123456789abcdef?muted=true');
    expect(embedUrl('https://cdn.videodelivery.net/0123456789abcdef')?.src).toBe('https://iframe.videodelivery.net/0123456789abcdef?muted=true');
  });
  it('keeps YouTube, Vimeo, Archive.org and direct-file previews working', () => {
    expect(embedUrl('https://youtu.be/abcdefghijk')?.src).toContain('youtube-nocookie.com/embed/abcdefghijk');
    expect(embedUrl('https://vimeo.com/123456789')?.src).toBe('https://player.vimeo.com/video/123456789?autoplay=1&muted=1');
    expect(embedUrl('https://archive.org/details/sample-video')?.src).toBe('https://archive.org/embed/sample-video');
    expect(embedUrl('https://cdn.example.com/video.mp4?token=abc')?.file).toBe(true);
  });
});
