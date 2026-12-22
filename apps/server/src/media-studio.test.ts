import { describe, expect, it } from 'vitest';
import { getMediaBinary, validatePublicMediaUrl } from './media-studio';

describe('MycoMind media source safety', () => {
  it('rejects non-HTTP protocols', async () => {
    await expect(validatePublicMediaUrl('file:///etc/passwd')).rejects.toThrow(/HTTP or HTTPS/);
    await expect(validatePublicMediaUrl('ftp://example.com/video.mp4')).rejects.toThrow(/HTTP or HTTPS/);
  });

  it('rejects loopback and local hostnames', async () => {
    await expect(validatePublicMediaUrl('http://127.0.0.1/video.mp4')).rejects.toThrow(/public internet/);
    await expect(validatePublicMediaUrl('http://localhost/video.mp4')).rejects.toThrow(/Local network/);
    await expect(validatePublicMediaUrl('http://my-printer.local/video.mp4')).rejects.toThrow(/Local network/);
  });

  it('rejects URLs containing embedded credentials', async () => {
    await expect(validatePublicMediaUrl('https://user:password@example.com/video.mp4')).rejects.toThrow(/HTTP or HTTPS/);
  });

  it('refuses to stream files outside the Media Library root', async () => {
    await expect(getMediaBinary('/etc/passwd')).rejects.toThrow(/outside the library/);
  });
});
