import { describe, expect, it, vi } from 'vitest';
import { fetchPublicThumbnail, getMediaBinary, validatePublicMediaUrl, resolveMediaPreview, openMediaPreview, startTimelineRender } from './media-studio';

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

  it('requires a project and at least one clip before exporting a timeline', async () => {
    await expect(startTimelineRender({projectId:'',clips:[]})).rejects.toThrow(/valid project/);
    await expect(startTimelineRender({projectId:'test-project',clips:[]})).rejects.toThrow(/between 1 and 100 clips/);
  });

  it('rejects timeline clips that reference media outside the project library', async () => {
    await expect(startTimelineRender({projectId:'test-project',clips:[{
      id:'clip-1',assetId:'missing-asset',trackId:'video-1',start:0,end:5,timelineStart:0
    }]})).rejects.toThrow(/outside this project/);
  });

  it('refuses to stream files outside the Media Library root', async () => {
    await expect(getMediaBinary('/etc/passwd')).rejects.toThrow(/outside the library/);
  });

  it('streams a progressive preview with browser byte-range requests without downloading the file', async () => {
    const fetchMock=vi.fn().mockResolvedValue(new Response(new Uint8Array([0,1,2,3]),{
      status:206,headers:{'content-type':'video/mp4','content-range':'bytes 0-3/4','content-length':'4','accept-ranges':'bytes'}
    }));
    vi.stubGlobal('fetch',fetchMock);
    try {
      const preview=await resolveMediaPreview('https://8.8.8.8/sample.mp4');
      const response=await openMediaPreview(preview.id,'bytes=0-3');
      expect(response.status).toBe(206);
      expect(response.headers['content-range']).toBe('bytes 0-3/4');
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(fetchMock.mock.calls[0][1].headers.Range).toBe('bytes=0-3');
    } finally { vi.unstubAllGlobals(); }
  });

  it('blocks private-network redirects from media preview streams', async () => {
    const fetchMock=vi.fn().mockResolvedValue(new Response(null,{status:302,headers:{location:'http://127.0.0.1/internal'}}));
    vi.stubGlobal('fetch',fetchMock);
    try {
      const preview=await resolveMediaPreview('https://8.8.8.8/sample.mp4');
      await expect(openMediaPreview(preview.id)).rejects.toThrow(/public internet/);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    } finally { vi.unstubAllGlobals(); }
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
