# Adaptive Workspace Prototype

This prototype lives only in the isolated MycoMind experiment. It does not change the original application.

## Implemented

- Four workspace modes: book/writing, image creation, video editing, and application development.
- A natural-language task field with lightweight keyword-based mode detection.
- Task-specific navigation and panel sets.
- A task-context panel that can show or hide individual workspace panels.
- Collapsible navigation rail and context panel.
- Per-mode panel visibility saved in browser local storage.
- Named workspace layouts that save mode, visible panels and collapsed-panel preferences.
- Reset-to-default layout.
- Writing draft and notes saved locally in the browser.
- Image prompt saved locally; reference images can be previewed in-browser.
- Video files can be selected from the Mac, previewed locally, and shown in a basic media-bin/timeline mockup.

## Important limitations

This is an interface and interaction proof of concept, not a media-production suite.

- Task detection is a small local keyword classifier. It is not yet an LLM-driven planner and cannot reliably infer complex or mixed tasks.
- Video timeline clips are illustrative. No trimming, transitions, keyframes, effects, audio mixing, transcoding, or export is implemented.
- Image generation is not connected.
- Writing content is stored in browser local storage, not a durable server-side project/document database.
- Provider credentials are not collected or stored here. They belong in a separately designed Integrations Center backed by secure credential storage.
- Saved layouts are local to the browser profile on this Mac.
- Media previews use temporary browser object URLs; selected files are not uploaded or retained by MycoMind.

## Verification

Browser smoke tests exercised:
- task detection for writing, image creation, video editing, and application development;
- task-specific panels;
- local draft and prompt autosave;
- importing a local MP4 into the video media bin and preview;
- panel hide/show and persistence;
- saving and restoring a named layout;
- collapsible rail and context panel persistence;
- mobile viewport layout at 390px without horizontal overflow;
- no browser JavaScript page errors in the exercised flows.

The application test suite, Ruff, Python compileall, and JavaScript syntax checks were also run after the prototype changes.
