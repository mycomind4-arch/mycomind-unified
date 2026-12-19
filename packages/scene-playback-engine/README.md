# Scene Playback Engine

Extracted from [bilawalsidhu/gods-eye-view](https://github.com/bilawalsidhu/gods-eye-view), MIT-licensed. Original author: Bilawal Sidhu.

## What it does

- Builds a deterministic ordered shot queue from scene collections.
- Runs each shot through an application-supplied adapter: select shot, apply visual state, apply layers, travel, settle, hold and complete.
- Supports cancellation tokens and abort signals.
- Releases the prior scene during handoff and guarantees final cleanup.
- Provides a playback clock for progress, scene snapshots, subscriptions and cancellable holds.
- Keeps camera/rendering, UI, persistence and authored content outside the runner.

## API

- `buildPlaybackQueue(scenes, startSceneId, { single })`
- `playSceneQueue(queue, { token, adapter, previousScene, releaseOnFinish })`
- `createPlaybackClock({ isRunning, timingForShot, onProgress, now, schedule, cancel })`

The adapter must observe cancellation during any pending asynchronous work. The runner checks cancellation between phases but cannot forcibly interrupt an adapter that ignores its token.

## Install and test

```sh
npm install
npm test
```

## Extraction boundary

This package is the renderer-agnostic playback runtime and clock only. It does not include the God's Eye View scene editor, browser storage, scene-file parser, camera interpolation helpers or any story/media data. Those remain separate integration decisions. The source module was narrowed to the independently reusable queue/runner exports; original phase behavior and upstream tests are retained.
