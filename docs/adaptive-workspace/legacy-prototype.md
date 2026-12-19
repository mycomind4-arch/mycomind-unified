# Adaptive Workspace Prototype

This is the first isolated prototype of MycoMind's task-aware interface. It is implemented only in this experimental copy.

## Entering the prototype

Open the experimental MycoMind instance at `http://127.0.0.1:4323` and choose **Adaptive workspace** in the top bar. The original app-builder screen remains available through **App builder**.

## Initial workspace modes

- **Book & writing:** manuscript editor with browser-local autosave, chapter outline, research desk, and notes.
- **Image creation:** prompt studio, local reference-image picker and preview, gallery placeholder, and generation settings.
- **App development:** build brief, project-context panel, preview placeholder, and agent-activity panel.

The task selector changes the entire set of task-specific panels. The compact outer project sidebar collapses automatically when entering adaptive mode. The inner workspace navigation rail can also collapse. The context column allows panels to be hidden and restored.

## What is real and what is not

- Workspace mode selection, panel visibility, navigation collapse, local writing draft autosave, and local reference-image previews work in the browser.
- The image workspace does not generate images. No image/video provider is connected.
- Research, project file editing, live preview, and agent panels are layout placeholders in this first UI proof of concept. Existing MycoMind app-builder capabilities remain on the App builder screen.
- API keys and provider credentials are not collected or stored here. They belong in a future Integrations Center backed by a secure credential store, not in a task workspace or prompt.
- There is no AI-driven automatic task classification yet. The user chooses a workspace manually in this first iteration.

## Design direction

The workspace is declarative: task mode selects a known panel set, and the context rail lets the user add or remove approved panels. This is the safe first step toward an agent-planned workspace. A later planner should output a validated workspace specification referencing a fixed component registry, never arbitrary generated HTML or JavaScript.

## Verification

Browser smoke test in local Chrome/Puppeteer verified opening the workspace, switching writing/image/development modes, local draft autosave, image-reference input availability, navigation collapse, and return to the app-builder screen. No browser JavaScript exceptions were observed.

The existing experimental Python test suite, Ruff, compileall, and JavaScript syntax checks also passed after these changes.
