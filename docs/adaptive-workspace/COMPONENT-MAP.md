# Adaptive Workspace Component Map

## Recommended architecture for MycoMind

### 1. Workspace planner — build in MycoMind

Input: the user's task, active project, available providers, installed tools, permissions, and current workspace.

Output: a validated declarative workspace specification. The planner chooses from approved workspace templates and component IDs; it does not generate executable frontend code.

### 2. Layout engine — Dockview candidate

Evaluate the `dockview-core` and `dockview-react` packages for:
- split and dockable panels
- tab groups
- drag-and-drop panel movement
- saved/restored layout state
- panel visibility and sizing

**Important:** MycoMind currently uses FastAPI plus a vanilla JavaScript frontend. Dockview's React adapter is not a drop-in fit. First evaluate the framework-neutral core or build a small compatibility proof before deciding whether a frontend migration is justified.

The proprietary `dockview-enterprise` package is deliberately excluded from this collection.

### 3. Agent-to-UI protocol — A2UI candidate

Use A2UI as a protocol/design reference for structured, incremental UI descriptions and renderer contracts. MycoMind should map only approved A2UI-like descriptions onto its own component registry. Do not accept arbitrary code or remote components from an agent.

### 4. Agent/frontend bridge — CopilotKit candidate

Study its agent state synchronization, generative UI, streaming, and human-in-the-loop patterns. It is a framework reference, not an automatic integration. Evaluate whether a narrow adapter can provide value without replacing MycoMind's existing agent/job/approval architecture.

### 5. Dynamic workspace patterns — Pane candidate

Pane is especially close to the desired product behavior: agents compose a surface from atomic primitives, recipes, and layout patterns. Study:
- primitive and recipe catalog
- workspace modalities
- layout fill contracts
- schema-driven rendering
- visual evaluation and correction

Treat it as an architectural reference until its package maturity, security, accessibility, and integration costs are verified.

### 6. Creative workflow reference — OpenCreator candidate

Study its project/task model and creative workflow organization for video, image, voice, translation, and editing. Reuse workflow ideas and provider abstraction patterns; do not assume its application can be embedded wholesale into MycoMind.

## First MycoMind component catalog

A safe initial catalog could expose these existing and future component IDs:

- `workspace.chat`
- `workspace.project-tree`
- `workspace.activity`
- `workspace.agent-run`
- `workspace.approvals`
- `media.asset-library`
- `media.video-preview`
- `media.timeline`
- `media.audio-tracks`
- `media.generation-controls`
- `writing.manuscript-editor`
- `writing.chapter-outline`
- `writing.research-panel`
- `image.prompt-editor`
- `image.reference-board`
- `image.gallery`
- `developer.file-tree`
- `developer.editor`
- `developer.terminal`
- `developer.browser-preview`

Each entry should declare a schema, required capabilities, optional provider requirements, permissions, and a tested renderer. The workspace planner can select only components that are installed, healthy, and authorized.

## Suggested first proof of concept

Build a small, isolated prototype in the experimental MycoMind copy:
1. Define a JSON schema for a workspace specification.
2. Register a handful of existing MycoMind panels.
3. Create three static templates: writing, image creation, and development.
4. Render the selected template using a dockable panel system.
5. Allow the user to add/remove panels and save a named layout.
6. Only then connect agent-generated workspace plans.

Do not start by adding video generation providers or storing API keys. First prove that the workspace can safely change shape using capabilities that already exist.

