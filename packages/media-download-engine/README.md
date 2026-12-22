# MycoMind Media Download Engine

A reusable, local-first media link crawler and download engine for MycoMind. It ports the useful separation in JDownloader's workflow into native TypeScript modules, so MycoMind does not need the JDownloader desktop application or a Java runtime.

## Modules

- **Link crawler:** extracts absolute and HTML attribute links, resolves relative links when a base URL is supplied, canonicalizes URLs, removes tracking parameters, identifies duplicates and reports rejected/truncated inputs.
- **Source adapters:** routes known hosts to dedicated yt-dlp extractor strategies, direct media URLs to the HTTP engine, and unknown sites to the generic extractor. Adapters can be registered through `registerMediaSourceAdapter`.
- **Direct HTTP:** probes HEAD and range GET responses, follows redirects with URL revalidation, detects downloadable content, honors content-disposition filenames, checks byte ranges, downloads in parallel chunks, persists completed segments for resume, and falls back to a single stream when the host does not honor ranges.
- **Download queue:** FIFO queue with bounded concurrency, duplicate protection, cancellation of pending work and queue snapshots.

## Built-in site routing

YouTube, Vimeo, Dailymotion, Internet Archive, TikTok, Instagram, Facebook, X/Twitter, Reddit, Twitch, SoundCloud, Bilibili, Rumble and Streamable. The actual extraction is delegated to the installed yt-dlp backend, which can update its site support independently of this package.

Direct HTTP recognizes common video, audio, image, archive and document extensions. The server also probes extensionless URLs before falling back to yt-dlp.

## Integration

`apps/server/src/media-studio.ts` uses the package for URL inspection and downloads. `apps/web/src/ui/MediaStudio.tsx` exposes multiline crawling, per-link results, previews, batch queueing and the local media library. The MCP provider exposes `mycomind_media_inspect` to the MycoMind agent.

## Safety and limits

This package only normalizes URL syntax. The server validates public DNS addresses before contacting a source and revalidates every redirect. Crawling a URL is not authorization to fetch it. Downloads are limited to 5 GB by the Media Studio, and the engine does not bypass DRM, paywalls, login restrictions or other access controls.

## Tests

Run `npx vitest run packages/media-download-engine apps/server/src/media-studio.test.ts` from the MycoMind repository root.
