# MycoMind Media Studio

MycoMind Media Studio is a local-first media workflow shared by the owner-facing UI and the main MycoMind agent.

## Current implementation

- Search videos and images through the existing SearXNG media category and Wikimedia Commons.
- Search by up to 12 domains, upload date, duration and sort order.
- Preview supported sources in an in-app player (YouTube, Vimeo, Dailymotion, Internet Archive and direct media files where the host permits embedding).
- Proxy and cache external raster thumbnails locally to reduce browser hotlink failures.
- Import local video, audio and image files through the native macOS file picker.
- Download publicly accessible media that the user is authorized to save, using the locally installed yt-dlp executable; choose best available, 1080p, 720p, 480p, 360p or audio-only MP3.
- Save downloaded originals under `~/.mycomind/media/originals` and edited derivatives under `~/.mycomind/media/edited`.
- Generate local thumbnails with FFmpeg and persist asset/job metadata in the MycoMind SQLite database.
- Queue downloads (two concurrent downloads) and show progress, errors, cancellation and completed asset references.
- Create non-destructive derivatives: trim, convert to MP4, resize/fit frame, extract audio and create a still thumbnail.
- Serve local media with HTTP byte-range support so browser video playback can seek.
- Expose media search, capabilities, library listing, download, job status/cancel and editing to the main agent through the built-in `mycomind-media` MCP server.

## Local dependencies

The media engine uses executables already installed on the host:

- `yt-dlp` for supported site extraction/download.
- `ffmpeg` for media transforms and thumbnail extraction.
- `ffprobe` for duration metadata.

Override executable discovery with `MYCOMIND_YT_DLP`, `MYCOMIND_FFMPEG` and `MYCOMIND_FFPROBE` if required. The app does not install these packages automatically.

## Agent tools

The built-in MCP server exposes:

- `mycomind_media_search`
- `mycomind_media_capabilities`
- `mycomind_media_list`
- `mycomind_media_import_file` (requires an owner-approved filesystem root)
- `mycomind_media_download`
- `mycomind_media_jobs`
- `mycomind_media_job_status`
- `mycomind_media_cancel`
- `mycomind_media_edit`

The agent can search, inspect available media, start a quality-selected download, monitor it, and create edited derivatives. Job IDs and asset IDs are stable references for follow-up turns.

## Safety and licensing

- Downloads are limited to HTTP(S) URLs that resolve to public internet addresses. Loopback, private, link-local and local hostnames are rejected.
- The downloader does not use browser cookies or attempt to bypass logins, DRM, paywalls, geographic restrictions or other access controls.
- Only download content the user owns or is authorized to save.
- yt-dlp is invoked with argument arrays (not a shell command), a single-item/no-playlist mode, retries and a 5 GB maximum file size.
- Editing always creates a new derivative. The source asset is not overwritten.
- Media storage is local to the MycoMind data home. It is not uploaded to a third-party cloud service.

## Current limitations / next passes

This is the first functional vertical slice, not a replacement for a professional nonlinear editor. It does not yet provide multi-track timelines, keyframes, transitions, captions/subtitles editing, color grading, proxy media, batch transcodes, clip concatenation, project files, waveform editing or export presets. It also does not download from sites that require authentication or block extraction. Some sources intentionally disable embedded playback.

Next engineering passes should add multi-clip timeline projects, trim handles/preview scrubbing, crop controls, subtitle and audio tracks, format/quality selection UI, robust resume after app restart, import local files into the library, thumbnail retry/fallback diagnostics, and an independent end-to-end media workflow test.
