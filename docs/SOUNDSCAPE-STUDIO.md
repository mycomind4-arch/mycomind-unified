# Soundscape Studio — prototype 1

## First production brief
- Photorealistic tropical rainforest.
- 25-second cinematic flythrough intro.
- 10-second stationary animated loop, locked camera.
- Two-minute natural rain ambience loop, beginning at frame zero and continuing under the intro and stationary scene.
- Three-hour, 1080p H.264 output; 30 fps; 6 Mbps video; AAC 48 kHz / 192 kbps audio.
- Private YouTube upload for review before public publishing.

## Cost estimate
The UI estimates Krea API video at $0.05–$0.12 per generated second depending on model, Krea 2 Large reference images at $0.06 each, and ElevenLabs sound effects API at $0.12 per minute. Local FFmpeg assembly/rendering has no software fee. For a 25s intro + 10s loop, three video attempts, 3–4 reference images and two minutes of rain effects, the indicative budget is $5.67–$13.08. It is not a provider quote. Exact model, settings, retry and licensing costs must be quoted before paid generation.

## Current readiness
- FFmpeg is installed locally.
- Runway assistant workspace is authenticated, but its current model availability lists no video or sound-effects generation models. The reported 62 purchased credits are not used.
- Krea API, ElevenLabs API and YouTube upload authorization are not configured inside local MycoMind XX1.
- The prototype does not expose generation or upload actions. It supports brief editing, local plan persistence, estimate recalculation, checklist tracking and JSON export.

## Next engineering steps
1. Add secure provider credential storage and explicit provider connection checks.
2. Add Krea image/video generation adapters with per-request cost quotes and approval gates.
3. Add sound-effects generation adapter; check commercial-use terms and loop licensing.
4. Build local FFmpeg assembly and automated loop-boundary/audio QA.
5. Add YouTube OAuth, resumable private upload and a separate publish approval.
6. Add integration tests with mocked provider responses before live generation.
