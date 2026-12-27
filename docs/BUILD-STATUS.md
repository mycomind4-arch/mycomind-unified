# MycoMind Unified build status

**Last consolidated:** 2026-12-19
**Canonical local project:** `~/Projects/MyCoMind-Unified`
**Canonical GitHub repository:** `mycomind4-arch/mycomind-unified`

## Current implementation

- React/Vite UI and Hono API are the primary app runtime.
- Adaptive Workspace, live web preview panel, Book Studio and Marketing Workspace are present.
- Codex and deterministic Fake adapters, run events/SSE, cancellation, independent verification, bounded repair, Git checkpoints and guarded rollback are implemented.
- Project import/file editing, plugin/MCP management, approval store and original-tools MCP worker are present.
- Python capability/compatibility layer remains under `backend/`; its state is stored under `~/.mycomind`, not inside the repository.
- The curated reusable catalog contains 44 entries, including the Studio Control Plane, voice controls, GhostDesk browser wrapper, eight geospatial/scene packages, CivicSignal contracts and engineering calculators.

## Verification recorded during consolidation

| Area | Result |
|---|---:|
| TypeScript application tests | 46 passed |
| Component package tests | 62 passed |
| Platform Foundations packages | 23 passed |
| CivicSignal contracts | 6 passed; TypeScript check passed |
| Engineering calculators | 18 passed; 747 seeded fuzz runs, zero findings |
| Geospatial/scene engines | 68 passed |
| Studio Control Plane | 11 passed |
| Python backend suite | 83 passed |
| Browser Agent Adapter | 4 passed |
| Document Intelligence Adapter | 4 passed |
| Original tools MCP | 149 catalog entries; 60 available, 30 blocked, 59 approval-gated; direct medium-risk call blocked and pending approval queued |
| Document Platform | 170 previously recorded; not rerun in Unified and excluded |

TypeScript typecheck and production web build passed during the same consolidation pass. The production build emitted a large-chunk warning; it did not fail. Final verification after the latest package additions completed successfully: `npm run typecheck` passed; `npm test` passed (46); component suites passed (62); Platform Foundations passed (23); CivicSignal contracts passed (6 plus TypeScript check); engineering calculators passed (18 plus 747 seeded fuzz runs with zero findings); geospatial/scene passed (68); Studio Control Plane passed (11); Python backend passed (83); Browser Agent and Document Intelligence adapters passed together (8); and `npm run build` completed successfully (3,750 modules, 17.35 seconds). The build emits a non-fatal large-chunk warning for PDF/Book Studio assets. Suite counts are reported individually rather than summed.

## Not yet certified

- Live Codex model-backed task completion and real specialist delegation.
- Live approved execution through the original-tools MCP path; its shared approval-store wiring, catalog filtering and pending-request creation were smoke-tested, but no medium/high-risk action was executed.
- GhostDesk browser runtime execution inside the active Unified app; only the wrapper source is migrated.
- PerchReedsy IndexedDB manuscript transfer; use a user-approved `.djlib` export/import.
- Production-grade image/video editing; current surfaces are not complete editors.
- Clean install and end-to-end generated-app verification of every TanStack starter vendor snapshot.
- Legal Intelligence Library authority/source review; it remains blocked from automatic staging.
- Temporal and OpenTelemetry adapters; both remain optional and disabled.

## Local data boundary

Unified uses `~/.mycomind`, separate from `~/.mycomind-xx1`. No databases, secrets, user project data or browser profiles belong in Git. No commit, push or production deployment is implied by this local consolidation.

## Historical milestone record

The earlier XX1 M0–M7 milestone report is preserved at `docs/legacy-standalone/BUILD-STATUS-XX1.md`. It documents the prior architecture and should not be used as the current Unified status without checking this file and the consolidation inventory.

## Application Factory — first implementation slice (2026-12-19)

- Added an Application Factory build-brief panel to the existing Adaptive Workspace development mode.
- The brief captures purpose, users, essential features, design direction, and data/integration needs.
- Preparing the brief places a structured build instruction into the existing chat composer for owner review; it does not auto-send, create resources, or deploy.
- The instruction requires repository/worktree/library inspection, reuse-first architecture, a small vertical slice, responsive/accessibility states, relevant automated tests, local preview/browser checks, evidence-based reporting, and preservation of uncommitted work.
- The brief is disabled until a project is selected. It reuses the existing Codex project run path, preview manager, verification manager, Git checkpoints and approval controls.
- Browser smoke check on the local UI confirmed the panel renders in Development mode with all five brief fields. TypeScript typecheck passed; the API app test suite passed (11/11); production build passed (3,753 modules). Existing large PDF/Book Studio chunk warnings remain non-fatal.

### Next Application Factory acceptance gates

1. Certify a real Codex run against a disposable local project, including the shared MCP gateway and project context.
2. Improve the planning loop so the agent produces an architecture, screen map, data model and acceptance criteria before implementation, then waits for owner approval on material scope/cost decisions.
3. Add reliable browser-driven interaction tests and screenshot-based visual review; current verification includes a browser smoke test, not full visual regression or comprehensive journey coverage.
4. Validate generated apps across a small supported starter matrix (including the existing TanStack starter) and document unsupported frameworks clearly.
5. Add accessible responsive templates and reusable design patterns, then benchmark the same app brief against a current external app builder.

The Application Factory is an initial workflow improvement, not evidence that MycoMind already matches Lovable/Base44 quality. Real model-backed project execution and end-to-end browser journey verification remain required before making that claim.


## Interface direction correction (2026-12-19)

- Removed the Application Factory brief panel after owner feedback; it added interface surface rather than meaningful agent capability.
- Simplified primary navigation to New chat, Plugins and Approvals, with projects and recent conversations in the sidebar.
- Removed inert composer controls and the user-facing fake-test toggle. Project file editing, verification, Git rollback and preview are now collapsed disclosures rather than always-visible panels.
- Project runs return to the project conversation area; the user request is included in the run activity transcript.
- Strengthened the existing Codex agent instruction layer: inspect/reuse first, execute multi-step tasks, use available shared tools, implement real app behavior, run checks/browser journeys, repair bounded failures, and report only evidenced results. Existing approval safeguards remain in force.
- This does not yet convert the no-project OpenRouter chat into a full MCP-enabled agent. That remains the key architectural capability gap: the main conversation should eventually use the same tool-capable agent without forcing the user to select a project first.


## Architecture continuity and capability audit (2026-12-19)

- Added `docs/ARCHITECTURE-DECISIONS.md` as the durable owner-approved architecture record.
- Added `docs/CAPABILITY-INVENTORY.md` to distinguish existing code, partial integration, unverified runtime behavior and missing capabilities.
- Added `docs/BUILD-ROADMAP.md` with an incremental, reuse-first completion sequence.
- Updated `AGENTS.md` to require consultation of these records and to align active engineering rules with native memory, first-party filesystem access, dynamic task-specific agents, optional integrations, cost-aware model selection and a shared Adaptive Workspace.
- Confirmed the Python agent roster, adaptive swarm planner, capability registry/router and TypeScript bridge remain in the repository. The bridge is called by project runs. Ordinary conversations currently use the Codex adapter but do not yet invoke the agent-team bridge.
- Confirmed local persistence includes current SQLite conversations and a separate provenance-preserving ChatGPT export archive with FTS5 search. Full project/decision/agent memory retrieval and writeback remains incomplete.
- Confirmed active Codex file access is scoped to project or private conversation workspaces. First-party access to additional owner-approved folders on the hard drive remains to be built; no unrestricted disk access was enabled.
- No commits, pushes, deployments, deletions or paid resources were created during this audit.


### Shared agent setup for ordinary conversations (2026-12-19)

- The no-project conversation agent now invokes the existing Python agent roster/planner through the TypeScript bridge, installs role definitions in that conversation's private workspace, and supplies the same adaptive delegation instructions as project runs.
- If the Python compatibility bridge is unavailable, the conversation can continue with the primary Codex agent and a warning is written to the local server log.
- Verification after this change: `npm run typecheck` passed; focused agent-team bridge, continuity-memory and plugin-manager suites passed (3 files, 8 tests); `git diff --check` passed.
- This verifies setup/integration code, not live native specialist spawning or multi-agent task completion.


### MycoCommander source recovery (2026-12-19)

- Located and inspected `~/Projects/mycocommander`; its separate repository remains intact and was not modified.
- It already provides a MycoMind-owned local MCP filesystem server, approved-root path validation, symlink escape rejection, read/list tools, and an append-only approval proposal/decision log.
- Its current filesystem tools are read-only; approval decisions are records only and do not execute file writes. It is not yet a complete native read/write filesystem capability.
- Ran `npm test` in the MycoCommander repository: 10/10 tests passed.
- Reuse this existing security foundation and integrate it into Unified; do not substitute the upstream Desktop Commander runtime for MycoMind-owned filesystem functionality.


### Canonical architecture context loaded into agent runs (2026-12-19)

- The shared Python/TypeScript agent-team bridge now loads the owner-approved architecture decisions and capability inventory from the Unified repository.
- Both project runs and ordinary conversation runs prepend these canonical records to the coordinator's task context before execution. This makes the project requirements available to the agent at runtime rather than relying only on repository instructions or conversational memory.
- The bridge test now asserts that the canonical architecture context is present. Verification: `npm run typecheck` passed; focused agent-team bridge and plugin-manager suites passed (2 files, 5 tests); `git diff --check` passed.


## Native memory and filesystem integration (2026-12-19)

- Extended the existing Unified SQLite database with a structured durable memory store and FTS5 index. Each record carries scope, type, confidence, source, source reference, timestamps and optional supersession.
- Added APIs to create owner-confirmed memory records, search scoped records and inspect durable-memory counts. Imported historical conversations remain a separate archive and are not silently promoted to confirmed facts.
- Ordinary conversation runs retrieve relevant global/conversation memory and save a checkpoint labelled `unverified`. Project runs retrieve global/project memory and save checkpoints as `verified` only after the independent verification loop passes; failed verification is recorded as `unverified`.
- Added a MycoMind-owned local filesystem provider in Unified, using the approved-root and symlink-protection patterns recovered from the separate MycoCommander repository.
- Added owner API routes to grant/revoke folder roots with explicit `read` or `read-write` permission. No additional roots were granted automatically.
- Added native filesystem MCP tools to the shared gateway: list approved roots, list directories, read files, write existing files, create files/directories and move files. Delete is deliberately not exposed. Filesystem invocations are audited without storing file contents or raw arguments.
- Added provider tests for approved-root operations, read-only enforcement, path traversal, symlink escapes and no-overwrite behavior.
- Verification: `npm run typecheck` passed. Focused suites passed: continuity memory, local filesystem, agent-team bridge and plugin manager (4 files, 13 tests). `git diff --check` passed.
- Remaining: add owner-facing folder-grant UI, secret-redaction hardening for automatic memory, broader retrieval relevance tests and an end-to-end MCP filesystem tool test. Dynamic specialist spawning and model-budget enforcement remain separate outstanding phases.


### Owner controls and memory hygiene follow-up

- Added a compact folder approval/revocation control inside the existing Settings → Workspace section. The owner chooses an absolute path and read-only/read-write permission; agents cannot grant themselves roots.
- Durable memory now redacts common key/value credential fields and common GitHub, OpenAI and AWS token formats before persistence. Superseded memory records are excluded from retrieval.
- Added gateway discovery assertions for the native filesystem tools. Full provider tests cover file operations and path-safety; final typecheck and expanded gateway suite are being rerun after the Settings UI addition.


### Native memory initialization

- Seeded the six agreed architectural requirements into the local durable-memory store as confirmed owner decisions, using stable source references to avoid duplicate seeding on restart.
- Explicit “remember this / do not forget” requests in ordinary chat are now saved as confirmed global owner memory (after credential redaction), while ordinary turn checkpoints remain labelled unverified.

### Native agent runtime and Adaptive Workspace activity (2026-12-19)

- Enabled the current Codex CLI `features.multi_agent_v2` path and passed the planner's per-task specialist concurrency limit into the native runtime (capped at six).
- Routine specialists now default to the installed `gpt-5.6-luna` model at low reasoning effort; `MYCOMIND_SUBAGENT_MODEL` can override the model. The coordinator's selected model remains unchanged.
- Adaptive Workspace now responds to live project-run specialist, command and file-change events, opening the contextual workspace and switching to a relevant mode.
- Ordinary conversations now persist a bounded in-memory activity replay buffer and expose a local SSE event stream. Specialist activity, command execution, file changes and completion events feed the same Adaptive Workspace signals as project runs.
- Added focused tests for conversation activity ordering, replay, completion and fresh-turn reset.
- Codex v2 `sub_agent_activity` events are now mapped into specialist start/interact/interrupt/complete activity in both the TypeScript adapter and the Python compatibility event bridge.
- Added a 15-minute default hard turn timeout, configurable through `MYCOMIND_AGENT_TIMEOUT_MS` and capped at 30 minutes.
- Verification: TypeScript typecheck passed; focused TypeScript tests passed (4 files, 9 tests); Python event mapping direct smoke passed; `git diff --check` passed.
- Strict Codex CLI configuration validation passed on installed CLI 0.177.3. A real delegation smoke attempt was blocked before any specialist spawn because the local Codex account reported its usage limit had been reached. Real specialist spawning, per-agent usage accounting, backend restart and live browser journey remain uncertified.


## Verification refresh — 2026-12-19

A fresh local verification pass was run after the native memory, filesystem, agent-bridge and conversation-activity changes:

- npm run typecheck passed.
- Focused Vitest run passed: 7 files, 30 tests (app, conversation activity, Codex event mapping, agent-team bridge, plugin manager, continuity memory and local filesystem).
- git diff --check passed.
- Local API health endpoint returned ok: true, localOnly: true, runtime typescript.
- The ordinary conversation SSE endpoint returned HTTP 200 with text/event-stream in the prior smoke check.
- Current Codex CLI configuration uses features.multi_agent_v2; strict CLI configuration validation passed earlier.
- A live native specialist spawn was not certified: the prior bounded smoke attempt stopped before any specialist started because the Codex account usage limit had been reached.
- No browser end-to-end journey, process-restart memory test, specialist handoff, per-agent usage accounting, commit, push, deployment or deletion was performed in this refresh.

The capability inventory and roadmap were corrected to distinguish implemented code, focused test evidence and still-unverified live behavior. Older notes above remain historical implementation records; where they describe an earlier incomplete state, the latest sections and current inventory/roadmap take precedence.


### Native agent-facing memory tools — 2026-12-19

- Added mycomind_memory_search and mycomind_memory_save to the shared local MCP gateway used by project and ordinary conversation workspaces.
- Search is limited to global memory plus the active project or conversation scope.
- Agent-created records are always saved as unverified and scoped to the active workspace. The tool schema does not allow agents to create owner-confirmed decisions/preferences or supersede existing owner records.
- Memory operations are audited without storing memory contents in the invocation audit table.
- Verification after the change: TypeScript typecheck passed; plugin-manager and continuity-memory suites passed (2 files, 9 tests); git diff --check passed.


### Conversation-first settings correction — 2026-12-19

- Removed the user-facing Fake test execution option from Settings. The project composer now uses Codex for ordinary project work; deterministic fake mode remains an internal automated-test adapter.
- TypeScript typecheck passed after this correction; git diff --check passed.


## Durable task handoffs — 2026-12-19

- Added a dedicated task_handoffs table in the existing local SQLite database; no external continuity service or second database.
- Project runs and ordinary conversation turns create a task handoff automatically.
- Captures lifecycle status, objective, current state, progress notes, blockers, evidence, next action, workspace scope and source run ID.
- Persists useful event summaries for agent messages, commands, file changes, specialist activity, verification and Git checkpoints. Raw file contents and tool arguments are not copied into handoff records; text passes through existing credential redaction.
- Backend startup pauses records that were still active, preserving the last durable state rather than presenting them as completed.
- Unfinished task context is automatically injected into the next turn in the same project or conversation. Failed, blocked and paused tasks remain eligible for context; completed tasks are excluded.
- Added task-scoped MCP tools mycomind_task_handoff_get and mycomind_task_handoff_checkpoint. The gateway can access only the current task ID and validates that its workspace matches the gateway context. The get tool includes recent source-run events or conversation messages.
- Added GET /api/continuity/tasks and GET /api/continuity/tasks/:id.
- Focused verification after the final source-event retrieval and continuation-lineage changes: TypeScript typecheck passed; 3 Vitest suites / 22 tests passed; git diff --check passed.
- A separate-process restart smoke test passed using an isolated temporary SQLite database: process one created an active handoff; process two imported the real app startup path; startup recovery changed the handoff to paused and preserved the correct next action. The temporary database and script were removed afterward.
- Not yet certified: interruption of an actual live model run, browser-driven resume journey, real specialist handoffs or actual model-backed continuation.


### Autonomous execution and verification integration — 2026-12-27

- Conversation execution now distinguishes response delivery from independent objective verification. Implementation-class chat tasks use the existing project verifier and bounded repair loop; repeated identical failures stop early.
- Verification evidence is retained in workflow state, published as typed activity, and reflected in task-handoff status and durable-memory confidence.
- Validation: 4 focused suites / 27 tests passed; root TypeScript typecheck passed; `git diff --check` passed.
- Capability scorecard and explicit acceptance gaps: `docs/AUTONOMOUS-CAPABILITY-VALIDATION-2026-12-27.md`.
- Not certified: full live model-backed autonomous task, live specialist orchestration, browser end-to-end research, or complete MyCoCommander agent-to-tool workflow.

- Additional MyCoCommander gateway validation: plugin-manager and approval-manager suites passed (2 files / 16 tests); the shared conversation MCP gateway discovered and dispatched native desktop inventory, and approval tests covered gated UI actions. Read-only bridge status reports Accessibility and Screen Recording permissions granted. No live GUI input was performed.
