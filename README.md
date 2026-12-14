# MycoMind

A local-first project-building workspace. This unified development line uses the XX1 foundation and selectively incorporates proven capabilities from the original MycoMind. It reuses proven components and infrastructure while keeping the active agent loop small, testable and isolated to the selected project.

## Interface

- Solid black, borderless workspace with text-first ChatGPT-style navigation.
- New chat, Apps, Book Studio, Library, Plugins, Projects and recent conversations.
- Persistent low-profile composer and streamed run activity.
- Project file browser/editor with live preview.
- Native PerchReedsy Book Studio with Tiptap editing, book library, manuscript import, autosave, revision history and EPUB/PDF/JSON exports.

## Architecture

- TypeScript monorepo; Hono API on `127.0.0.1:4326`, Vite + React UI on `127.0.0.1:5174`.
- SQLite with Drizzle; local database under `~/.mycomind/` by default (`MYCOMIND_HOME` can override it).
- Project workspaces under `~/.mycomind/workspace/projects/` by default (`MYCOMIND_PROJECTS_ROOT` can override it).
- Official Codex TypeScript SDK adapter and deterministic fake adapter for pipeline tests.
- Persisted run events stream/replay over Server-Sent Events; cancellation uses an abort signal.
- Independent verifier checks dependencies, typecheck, tests, build and browser/preview smoke. A successful agent response or process exit alone is never treated as verification.
- Bounded repair loop, Git checkpoints and safe rollback.
- Local folder import, editable source files and local preview management.
- Settings persist and apply density, sidebar, agent, workspace and preview preferences.

## Run

Requirements: Node.js 22.13 or newer, npm and Git. The Book Studio package uses pdfjs-dist 6, whose locked package metadata requires Node.js 22.13 or newer. Start the app only if it is not already running:

```bash
npm install
npm run dev
```

Open http://127.0.0.1:5174. API health: http://127.0.0.1:4326/health.

## Build runs

1. Create or select a project.
2. Use **Codex** for a real agent run (requires local Codex authentication and available account usage).
3. Use **Fake test** to test run creation, event streaming and cancellation without calling a model.
4. Run the independent verifier. Only its recorded checks can mark a project verified.
5. If verification fails, the bounded repair loop can request a fix and rerun checks; it stops at its configured limit.

The live Codex repair cycle has not been certified in this environment. Do not claim a model-backed task is verified until the full run and independent verifier both complete successfully.

## Reusable library and original tools

XX1 includes the original MycoMind UI and Legal Evidence component packages, selected licensed ReUI source, specialist integration references, and an MCP interface to the original local library.

- Generated React projects receive local `file:` dependencies on `@mycomind/ui-components` and `@mycomind/legal-evidence-components`.
- The agent can search, inspect, read and selectively stage library items before building.
- The original MycoMind tool registry is connected through a separate MCP worker. It catalogs 149 tools: 60 low-risk tools are executable in XX1, 30 remain blocked, and 59 medium/high-risk tools are withheld until XX1 has its own approval queue.
- The GitHub subset uses the existing local `gh` authentication when available; the token is passed only to the read-only worker in memory, not stored in the project or plugin database.
- The original installation at `~/Standalone` remains read-only.

See [docs/BOOK-STUDIO-INTEGRATION.md](docs/BOOK-STUDIO-INTEGRATION.md) for the native editor integration, safe library transfer and remaining AI-provider work.

See [docs/ORIGINAL-LIBRARY-AND-TOOLS.md](docs/ORIGINAL-LIBRARY-AND-TOOLS.md) for component compatibility, tool availability and verification limits.

## Development checks

```bash
npm run typecheck
npm test
npm run test:components
npm run build
npm audit
```

The root test command covers XX1's app and starter. Component package tests are run separately through `npm run test:components`.

## Reuse-first policy

See `third_party/UPSTREAMS.md`. Search and inspect existing packages before writing equivalents. Preserve upstream licenses and notices. Do not bulk-copy the entire library or execute imported code without reviewing its scripts and dependencies.

## Local-only boundaries

No app account system, cloud hosting, multi-tenancy, telemetry or paid provider fallback. Bind local services to loopback; external integrations use explicitly authorized provider credentials. The original root-level Python backend and React frontend remain preserved as reference material and are not part of XX1's active TypeScript runtime.


## Newsletter component engine

XX1 and generated React/Vite projects can use the shared `@mycomind/newsletter-components` package for campaign setup, templates, subscribers, segmentation, previews, metrics, automation sequences, archive cards, signup consent, CSV imports and pre-send checks. The package is available in `packages/newsletter-components` and maintained in the shared reusable library. See [docs/NEWSLETTER-COMPONENTS.md](docs/NEWSLETTER-COMPONENTS.md). The original `~/Standalone` installation remains read-only.

- Generated React projects now also receive a local `file:` dependency on `@mycomind/newsletter-components`; its CSS is imported by the starter so newsletter components are ready when needed.
