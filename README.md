# MycoMind Unified

MycoMind Unified is the canonical local-first app builder and control center. It is the one active MycoMind application; Original, Standalone, XX1, Studio and starter repositories are migration sources, not parallel development targets.

## Interface

- Dark glass workspace with a persistent chat/composer and low-profile navigation.
- Projects, Library, Plugins, Book Studio, recent conversations and app workspaces.
- Adaptive workspace with a side-by-side live preview when a web project is active.
- Native Book Studio workspace with Tiptap editing, book library, import, autosave, revisions and EPUB/PDF/JSON exports.
- Marketing workspace and reusable campaign components.

The image/video editing interfaces are not yet complete production editors. The GhostDesk browser runtime adapter is migrated but is not yet wired into the active Unified runtime.

## Architecture

- `apps/server/`: Hono API, Codex/Fake agent adapters, run manager, SSE activity, independent verification, bounded repair, Git checkpoints, approvals, plugin/MCP manager and local preview manager.
- `apps/web/`: React 19 + Vite application, Adaptive Workspace, Book Studio and Marketing Workspace.
- `backend/`: maintained Python compatibility/capability layer, original tool registry adapters and FastAPI test surface. It is not the primary HTTP API for the Unified UI.
- `packages/`: reusable first-party packages, UI/component library, Studio control-plane kernel and eight geospatial/scene engines, CivicSignal evidence contracts and MIT-licensed engineering calculators.
- `engines/`: local adapters and third-party provenance/license records.
- `templates/tanstack-start/`: reusable React/TanStack starter with curated vendor snapshots.
- `third_party/mycomind-manus-runtime/`: licensed original MycoMind tool runtime, launched through an isolated MCP worker.

The curated library index currently contains 44 items. Internal-only packages are staged with a no-redistribution notice; items marked pending review are blocked from automatic staging.

## Local data and ports

Unified uses `~/.mycomind` by default. It does not use the legacy `~/.mycomind-xx1` database or workspace.

- SQLite databases: `~/.mycomind/db.sqlite` and `~/.mycomind/approvals.sqlite`.
- Project workspaces: `~/.mycomind/workspace/projects/`.
- Original tool runtime: `~/.mycomind/tool-workspace/`, `original-tools-data/` and `original-tools-public/`.
- Python backend data: `~/.mycomind/backend/`.
- GhostDesk state: `~/.mycomind/ghostdesk/`.
- Python environment: `~/.mycomind/venv/`.

Default development ports (`npm run dev`): UI `http://127.0.0.1:5174`, API `http://127.0.0.1:4326`.

Persistent local instance (`npm run dev:local`): UI `http://127.0.0.1:5275`, API `http://127.0.0.1:4391`.

## Run

Requirements: Node.js 20+, npm, Git and the local Python environment for backend adapter tests.

```bash
npm install
npm run dev
```

For the persistent, isolated local data home and ports:

```bash
npm run dev:local
```

## Agent and verification model

1. Select or create a project in the local workspace.
2. Use Codex for a real model-backed run (requires local Codex authentication and available account usage), or Fake Test for deterministic pipeline checks without model calls.
3. The run manager records activity and cancellation. Real runs are followed by independent verification; bounded repair can retry failed checks.
4. Git checkpoints capture pre/post run state. Rollback refuses to overwrite newer commits or uncommitted user work.
5. Only the independent verifier can mark a project verified. Agent text or process exit alone is not proof.

The live Codex task path and real multi-agent delegation have not yet been certified end-to-end in this environment. Do not report a model-generated project as verified until its independent checks pass.

## Original tools and approvals

The TypeScript `original-tools` MCP provider shares `MYCOMIND_APPROVAL_DB` with the Hono Approvals page. Its 149-tool catalog currently reports 60 available, 30 blocked and 59 approval-gated tools. A smoke test confirmed that medium-risk tools cannot be called directly and approval requests are queued; actual approved execution still needs an end-to-end test. Do not bypass risk gates or claim an action ran unless the worker reports it.

## Verification commands

```bash
npm run typecheck
npm test
npm run test:components
npm run test:platform-foundations
npm run test:civicsignal-contracts
npm run test:engineering-calculators
npm run test:geospatial
npm run test:studio-control-plane
npm run build
~/.mycomind/venv/bin/python -m pytest -q backend/tests
~/.mycomind/venv/bin/python -m pytest -q engines/adapters/browser-agent engines/adapters/document-intelligence
```

## Known limitations

- Live Codex and specialist delegation remain unverified because previous live attempts were blocked by account usage limits.
- GhostDesk's upstream container remains an external FSL-licensed dependency; the MycoMind browser wrapper is migrated but not production-wired.
- PerchReedsy browser IndexedDB data still needs an approved `.djlib` export/import; do not assume it moved with Book Studio source.
- Image/video editing surfaces are not yet full editors.
- Temporal and OpenTelemetry adapters are optional and disabled; no external service or paid infrastructure is started by default.
- The Legal Intelligence Library is blocked from automatic staging pending authority/source review.
- Internal-only engines are for owner-controlled projects; review licensing before publishing or redistributing generated source.
- No commit, push or production deployment is implied by local migration work.

## Reuse-first policy

Inspect `packages/component-foundry/library-index.json` and the source package before building equivalents. Preserve upstream licenses and notices. Use `engines/THIRD-PARTY-CHECKOUTS.md` to re-fetch external source only when a concrete integration requires it. Never execute imported code without reviewing its scripts, dependencies and trust boundaries.

See `docs/ENGINE-CONSOLIDATION-INVENTORY.md` for the migration inventory and retirement gates, and `docs/BUILD-STATUS.md` for current verification evidence.
