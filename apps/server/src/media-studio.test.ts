import { describe, expect, it, vi } from 'vitest';
import { fetchPublicThumbnail, getMediaBinary, validatePublicMediaUrl } from './media-studio';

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

  it('revalidates redirect destinations before fetching thumbnail URLs', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, {
      status: 302,
      headers: { location: 'http://127.0.0.1/internal' }
    }));
    vi.stubGlobal('fetch', fetchMock);
    try {
      await expect(fetchPublicThumbnail('https://8.8.8.8/thumbnail.jpg')).rejects.toThrow(/public internet/);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('follows validated public thumbnail redirects manually', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(null, {
        status: 302,
        headers: { location: 'https://1.1.1.1/image.jpg' }
      }))
      .mockResolvedValueOnce(new Response(new Uint8Array([255, 216]), {
        status: 200,
        headers: { 'content-type': 'image/jpeg' }
      }));
    vi.stubGlobal('fetch', fetchMock);
    try {
      const response = await fetchPublicThumbnail('https://8.8.8.8/start.jpg');
      expect(response.status).toBe(200);
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(fetchMock.mock.calls[0][1]).toMatchObject({ redirect: 'manual' });
      expect(fetchMock.mock.calls[1][0].toString()).toBe('https://1.1.1.1/image.jpg');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
