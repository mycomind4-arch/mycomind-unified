# MycoMind Unified architecture

## Product boundary

MycoMind Unified is the local-first builder/control plane. Generated applications live in separate project folders. The builder, reusable library, plugin registry and approval system are not product-vertical code and should remain modular.

## Runtime layout

- **Web UI:** React 19 + Vite in `apps/web/`.
- **Primary API:** Hono in `apps/server/`, bound to loopback. Default API/UI ports are 4326/5174; `npm run dev:local` selects 4391/5275.
- **Persistence:** SQLite + Drizzle, with separate project/run and approval stores under `~/.mycomind/`.
- **Python compatibility layer:** `backend/` contains the tested Python capability modules, original tool adapter and FastAPI test surface. It is not the primary API used by the React UI.
- **Local agent environment:** Codex SDK adapter plus deterministic Fake adapter. The user's global Codex configuration is not modified.
- **Project workspace:** `~/.mycomind/workspace/projects/`; project file operations are scoped to the selected project.

## Request and verification flow

1. The user selects or creates a project and submits a task through the persistent composer.
2. Hono creates a run and dispatches it to the selected agent adapter.
3. The run manager records structured events and streams them to the UI over SSE. Cancellation propagates through the run abort signal.
4. The Adaptive Workspace can open a project preview when the task is a web build; the preview manager allocates a loopback-only port and records status/logs.
5. A real run can invoke the independent verifier. Verification checks project scripts, build and local browser smoke; bounded repair is limited and stops on repeated failure signatures.
6. Git checkpoints preserve pre-run state and record changes. Rollback refuses to overwrite newer commits or uncommitted user work.
7. The TypeScript `original-tools` MCP provider uses the same `MYCOMIND_APPROVAL_DB` as the Hono approval UI. The hidden execution tool can only be called by the approval manager after a one-time approval. The code wiring is in place; a live medium/high approval-to-execution round-trip remains untested.

## Reusable engine architecture

- The 44-item catalog is `packages/component-foundry/library-index.json`.
- Search and inspect catalog entries before implementing new components or engines.
- Stage only relevant items into the selected project; do not modify the central library during app generation.
- Preserve package licenses and source notices. Internal-only packages receive an explicit no-redistribution notice. Items marked not stageable remain blocked.
- The TanStack Start template vendors selected packages as local tarballs; update the canonical package first, repack, refresh lockfiles and rerun verification.
- Third-party source provenance and commit pins live in `engines/THIRD-PARTY-CHECKOUTS.md` and package-level notices.

## Plugins and agents

The plugin manager restores configured MCP connections and exposes their tools through the Unified API. The original MycoMind tools runtime is isolated in `third_party/mycomind-manus-runtime/` and launched as a separate worker with risk annotations. The Studio Control Plane package provides reusable project/work-item models, autonomy levels, agent catalog and orchestration boundaries. Temporal and OpenTelemetry adapters are optional and disabled by default.

The specialist-agent bridge is implemented in the server, but live delegation has not been certified. A role definition or configured bridge is not evidence that a specialist actually ran. Keep one writer for overlapping edits and report only observed delegation results.

## Workspaces and data

`~/.mycomind` is the active data home and remains separate from the legacy `~/.mycomind-xx1` directory. See `LOCAL-DATA-AND-WORKSPACE.md` for the complete directory map. Never commit local databases, secrets, browser profiles, logs or user-generated project data.

## Current limitations

- Live Codex and multi-agent delegation remain unverified end-to-end.
- GhostDesk's MycoMind browser wrapper is migrated but not yet wired into the active runtime; upstream GhostDesk remains an external FSL dependency.
- Book Studio source is integrated, but standalone PerchReedsy IndexedDB records require an approved export/import.
- Image/video editor surfaces are not complete production editors.
- Legal Intelligence Library is blocked pending authority/source review.
- No paid infrastructure or production deployment is started by default.


## Owner-approved architectural requirements

The durable owner decisions are recorded in `ARCHITECTURE-DECISIONS.md`; implementation evidence and gaps are tracked in `CAPABILITY-INVENTORY.md`; ordered work is tracked in `BUILD-ROADMAP.md`.

MycoMind is independently operable: native persistent memory, local filesystem/workspace capabilities, dynamic task-specific agents, cost-aware model routing and the shared Adaptive Workspace are core services. External integrations remain optional. The current filesystem boundary is project/conversation workspace-scoped; arbitrary owner-approved folders across the hard drive are not yet implemented as a first-party root-grant service. The current continuity archive is a first slice, not yet a complete project/decision/agent memory lifecycle.

Dynamic orchestration already has a Python roster/planner and a TypeScript bridge wired into project runs. Ordinary conversation runs use the Codex adapter and private conversation workspace but do not yet call the agent-team bridge. Live specialist spawning and per-task model-cost optimization remain unverified.
