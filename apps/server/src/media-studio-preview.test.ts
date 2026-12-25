import { describe, expect, it } from 'vitest';
import { embedUrl } from '../../web/src/ui/MediaStudio';

describe('Media Studio video preview routing', () => {
  it('uses the privacy-enhanced YouTube embed for supported videos', () => {
    expect(embedUrl('https://www.youtube.com/watch?v=E6tp8DCAJ-0')).toEqual({
      src: 'https://www.youtube-nocookie.com/embed/E6tp8DCAJ-0?autoplay=1&mute=1&rel=0',
      file: false
    });
  });

  it('supports Dailymotion and falls back for unsupported publishers', () => {
    expect(embedUrl('https://www.dailymotion.com/video/xaugfu6')).toEqual({
      src: 'https://www.dailymotion.com/embed/video/xaugfu6?autoplay=1&mute=1',
      file: false
    });
    expect(embedUrl('https://peertube.dngr.us/videos/watch/15528d08-4f90-491d-83dc-cd522ca07f25')).toEqual({
      src: 'https://peertube.dngr.us/videos/embed/15528d08-4f90-491d-83dc-cd522ca07f25',
      file: false
    });
  });

  it('supports public PeerTube instance video embeds', () => {
    expect(embedUrl('https://peertube.watch/videos/watch/d522d251-de5c-43fc-bc74-11932393d269')).toEqual({
      src: 'https://peertube.watch/videos/embed/d522d251-de5c-43fc-bc74-11932393d269',
      file: false
    });
  });

  it('supports Archive.org embeds and direct media files', () => {
    expect(embedUrl('https://archive.org/details/example-video')).toEqual({
      src: 'https://archive.org/embed/example-video',
      file: false
    });
    expect(embedUrl('https://cdn.example.org/sample.mp4')).toEqual({
      src: 'https://cdn.example.org/sample.mp4',
      file: true
    });
  });
});
