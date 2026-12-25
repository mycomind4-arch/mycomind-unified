# Research baseline validation — 2026-12-24

## Live local checks
- API health: HTTP 200.
- Web search NASA: HTTP 200, 30 results; SearXNG 26, Wikipedia 15, Crossref 12 before fusion.
- Image search moon: HTTP 200, 23 results; SearXNG 23, Wikimedia Commons 0.
- Video search moon: HTTP 200, 2 results; SearXNG 2, Wikimedia Commons 0.
- SearXNG local JSON endpoint responded. Media status reports yt-dlp, ffmpeg and ffprobe available.
- Search response success does not establish thumbnail rendering, playback or citation quality.

## Automated checks
- Focused Vitest search/media suite: 26/26 passed (6 files).
- Search-knowledge engine: 5/5 passed.
- Web-ingestion adapter: 8/8 passed (adapter tests, not a live Firecrawl runtime).
- Document intelligence: 16/16 passed, including local PDF extraction with provenance.
- Evidence graph: 15/15 passed.
- Total: 70 automated tests passed.

## Outstanding
- Live deep-research plan, citation support and contradiction checks not yet revalidated.
- Browser UI thumbnail and video playback checks not yet repeated in this pass.
- Firecrawl runtime not verified; adapter tests are not proof of a running service.
- Research memory persistence and cross-agent shared contract require integration audit.
- No paid model calls, installs, deployments or commits performed in this pass.
