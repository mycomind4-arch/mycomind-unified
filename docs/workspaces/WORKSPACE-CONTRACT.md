# Workspace Registry and Workspace Contract

**Contract version:** 1
**Implementation:** `packages/shared/src/workspace-contract.ts`
**Consumers:** local API, web workspace launcher, task-intent routing
**Scope:** user-facing workspaces already present in MyCoMind Unified

## Purpose

The Workspace Registry is the authoritative, typed catalogue of workspaces that MycoMind can expose to the owner and select for a task. It replaces duplicate workspace lists and scattered launcher metadata. It is not a second agent orchestrator and does not replace the existing Adaptive Workspace, run manager, Studio Control Plane, capability exchange, or task handoff infrastructure.

## Contract for each workspace

Every entry defines:

- **Identity:** stable kebab-case `id`, display name, short name and icon key.
- **Purpose:** plain-language description and intended outcomes.
- **Launch target:** an existing App section or the existing live-preview action.
- **Readiness:** `implemented-unverified`, `partially-integrated`, or `preview-only`. This is a code/integration assessment, not a live health check.
- **Intent routing:** supported objectives and deterministic trigger phrases.
- **Capabilities:** declared supported operations; declaration does not certify live provider availability.
- **Inputs and outputs:** what the workspace needs and what it should return.
- **Permissions:** applicable project, local filesystem, provider and approval boundaries.
- **Agent actions:** actions a coordinator may delegate to the workspace.
- **Verification:** evidence required before reporting task completion.
- **Persistence:** task-state scope, switch preservation, background and concurrency support.
- **Activation:** whether the owner can launch it, whether intent may activate it, and whether a project is required.

## Registered workspaces

| ID | Launcher | Current readiness | Existing launch target |
|---|---|---|---|
| `browser` | Browser | Partially integrated | Browser |
| `book-studio` | Book Studio | Partially integrated | Book Studio |
| `media-studio` | Image & Video Studio | Partially integrated | Media Studio |
| `marketing` | Marketing Studio | Partially integrated | Marketing |
| `soundscape` | Soundscape Studio | Partially integrated | Apps |
| `web-research` | Web Research | Partially integrated | Web Search |
| `component-library` | Component Library | Implemented, live use unverified | Library |
| `development` | Development Workspace | Implemented, live use unverified | Projects |
| `security-workbench` | Security Workbench | Partially integrated | Security Workbench |
| `live-preview` | Live Project Preview | Partially integrated | Existing preview lifecycle |

These are the ten workspaces currently represented in the main launcher. This list deliberately does not claim that every media editor, image generator, audio renderer or document workflow is fully operational.

## Context envelope

The versioned `WorkspaceContextEnvelope` defines the shape intended for cross-workspace handoffs:

- `contractVersion`: explicit schema version.
- `workspaceId`: must resolve in the registry.
- `missionId`: stable mission/task identity.
- `projectId` and `conversationId`: explicit scope; nullable, never inferred from another project.
- `objective`: the user outcome, not merely a workspace name.
- `lifecycle`: active, background, paused, blocked or completed.
- `artifacts`: typed references with stable IDs and names; optional URI is a reference, not permission to access the target.
- `decisions`: explicit decisions needed to continue work.
- `updatedAt`: ISO-compatible timestamp.

The runtime validator rejects unknown workspaces, unsupported versions, missing mission/objective values, invalid lifecycle states and malformed artifact/decision lists. A valid envelope is structurally valid; it does not grant filesystem or tool permissions. The envelope is persisted in the local SQLite database, scoped by project and conversation, and injected into later agent context. The artifact list currently carries references supplied by the caller; automatic artifact discovery and transfer are not yet complete.

## Runtime integration

1. The web launcher renders from `getWorkspaceLauncherEntries()`; no second hard-coded launcher list is maintained.
2. Workspace intent selection uses `resolveWorkspaceIntent()`, then records the selected workspace and opens the existing contextual launcher.
3. Project-required workspaces are disabled until a project is selected.
4. The local API exposes the same catalogue at `GET /api/workspaces`, including the contract version.
5. The server and browser import the same source module. The registry remains metadata only; actual tool availability, approval and execution are enforced by existing services.
6. The shared agent-context assembler injects only task-relevant workspace contract sections into both conversation and project-run prompts.
7. Workspace transitions can persist a validated, project- and conversation-scoped mission envelope through POST /api/workspace-handoffs; GET /api/workspace-handoffs retrieves the matching history.
8. Conversation and project-run context assembly reads persisted handoffs so a later workspace can recover the objective, decisions and artifact references.
9. The launcher and section navigation attempt to save a handoff before completing a workspace transition. A failed save preserves the prior active workspace rather than silently discarding the transition context.

## Safety and lifecycle rules

- Workspace selection is not authorization. Existing filesystem roots, tool policies and approval gates remain authoritative.
- A workspace must not claim an output exists until the relevant artifact is inspected.
- Background/concurrent flags are declared capabilities, not a guarantee that every studio supports parallel editing. Current entries default to no concurrent missions.
- Preserve workspace task state when switching. Do not clear drafts, files or task handoffs as a side effect of navigation.
- Add a registry entry only when a real launch target or operational workflow exists. Do not register decorative placeholders as working studios.
- Increment the contract version when changing the context envelope incompatibly.

## Validation snapshot — 2026-12-27

- Focused registry, context-assembly and API suites: **30/30 tests passed** after adding three representative multi-stage mission chains and a local API create/retrieve test.
- Root TypeScript typecheck: passed after the latest navigation and handoff changes.
- Production build: passed; existing large-chunk warning remains (Book Studio and PDF assets exceed 500 KB).
- Embedded browser acceptance: passed (navigation, page inspection, screenshots, click/back and tab lifecycle).
- Approval UI acceptance: passed (real Chrome approval, API restart, supervisor reattachment, process completion and History; zero browser page errors).
- Full serial regression: currently being rerun. The previously observed specialist-selection assertion in agent-team-bridge.test.ts remains a known independent issue; final suite totals are pending.
- Workspace contract and handoff flows have API/unit coverage, but the three mission paths are contract-level integration tests, not proof that each specialist agent can autonomously complete the entire publishing, application or creative deliverable end to end.
- Artifact references are preserved in the envelope; automatic discovery, physical artifact movement, and specialist-to-specialist completion reporting remain open work.

## Extension checklist

When adding a workspace:

1. Add one registry definition with every required contract field.
2. Point it at an existing section/action; do not invent a launch target.
3. Add or update intent-routing tests.
4. Verify project prerequisites and permission boundaries.
5. Add end-to-end tests for its primary workflow.
6. Update this document, the capability inventory and the canonical roadmap with observed evidence.

## Persistent multi-workspace mission execution

The server now includes `workspace-mission-orchestrator.ts`, which persists a dependency-ordered task graph in SQLite. The chat agent recognizes supported multi-workspace objectives (book preparation, application implementation/testing, and creative/media production) and dispatches each stage through the existing provider-router execution path. Prior stage results are supplied to dependent stages; a stage is not claimed complete when its provider returns an empty response.

Mission state is available through:
- `GET /api/workspace-missions?projectId=<project-id>`
- `GET /api/workspace-missions/<mission-id>`

Statuses distinguish execution from verification:
- `active`: stages are queued or executing.
- `awaiting_verification`: all planned stages returned outputs, but independent verification has not passed.
- `verified`: the configured workflow verifier reported success.
- `failed` / `blocked`: execution or dependency progress needs attention.

A user-issued continue/resume command can reuse the most recent resumable mission in the same project and conversation. Interrupted running stages are re-queued for inspection; completed stages and their stored results are retained. A failed stage may be retried once. The existing provider failover, approval gates and project workspace boundaries remain authoritative.

The chat stream emits compact stage progress messages. The mission API exposes objective, stage order, workspace, dependency, attempts, status, output and verification summary.

### Validation scope and remaining limitations

The mission-orchestrator tests use an injected deterministic executor to validate dependency ordering, persistence, retry, recovery, idempotency and verification-state semantics. They are orchestration tests, not live provider acceptance tests. The production chat integration dispatches stages through the real existing provider router, but it currently reuses the active coordinator/provider session for each stage. It does not yet prove that every stage runs in a separate specialist process, and stage outputs are persisted as text rather than normalized, independently verified artifact references. Publishing, sending, purchasing and production deployment remain outside the automated mission scope unless their existing approval gates authorize them.



## Native specialist execution, artifacts and mission recovery

The persistent mission orchestrator now dispatches each stage through a separate provider session and records a durable execution ID, assigned agent identity, provider, heartbeat, tool-call count, file-change count, completion mode and failure. Mission stages require a provider with native specialist delegation (Codex or Antigravity); provider fallback is limited to those runtimes so a provider without native delegation cannot be presented as a specialist run. The provider event stream must report the assigned specialist's completion before the execution is labelled `native-specialist`. If the provider completes without that evidence, the run is recorded as `coordinator-fallback` and cannot satisfy the mission's verified gate.

The installed Python native roster supplies Researcher, Developer, QA Reviewer, Security Reviewer and Content Strategist roles. Registered Book Studio profiles are preferred for book stages when enabled. The workspace-to-role mapping is capability-specific; unsupported workspaces are blocked rather than assigned a fictitious agent. The current roster does not contain a media-generation or media-editing specialist, so a creative-production mission that reaches the media-production stage must report that capability blocker.

Each stage receives the active project, registered workspace contract, narrow objective, prior completed results and verified prior artifact references. Artifacts are collected from provider file-change events and explicit `MYCOMIND_ARTIFACT:` manifest lines. A candidate is registered only if it resolves to a non-empty regular file inside the active project. The registry records mission/task IDs, producing agent, workspace, absolute path, extension/type, size, SHA-256, creation time and dependent task consumers. Downstream tasks receive the actual file references; prior text responses are context, not proof that a file exists. Verification recomputes the hash and rejects missing, moved, out-of-project or modified artifacts.

Configured format checks include PDF signature/EOF and optional pdfinfo page inspection; ZIP integrity plus required EPUB/DOCX package structure; and ffprobe duration parsing for supported media formats. Source/code/text artifacts receive file-level checks, not semantic approval. Application missions additionally use the existing project verifier for typecheck, tests and build, plus a separate native QA reviewer stage. Book missions require a separate production/QA specialist stage and format checks. Factual/source accessibility, retailer acceptance, visual quality and media render quality are not inferred from a successful file check.

Mission tasks are atomically claimed, idempotent by task/attempt, and run concurrently only when dependencies are complete and workspace IDs differ. Each task has a heartbeat; recovery only requeues a running task after its heartbeat is stale (90 seconds), marks the prior execution interrupted, and preserves completed tasks. Failed or blocked tasks can be reconsidered on explicit resume while attempts remain below the configured limit. Provider fallback stops if the failed provider may already have changed files, preventing blind duplicate execution.

The native agent profiles inherit the parent provider session's actual tools and permissions. Profile tool-policy metadata is not an independent security sandbox; existing approval gates remain authoritative. Mission prompts prohibit commits, pushes, deployments, publication, purchases and external messages. Local edits remain inside the active project.

### Verified capability boundaries

- Native per-stage specialist sessions, execution IDs, provider/session persistence, event-based tool/file metrics, heartbeat recovery, artifact hashing and dependency-aware handoff are implemented.
- The mission UI remains chat-first: progress, specialist/provider, task status, artifact paths and verification summaries are emitted into the conversation; the API exposes mission tasks, execution history and artifacts.
- A coordinator fallback is visible and prevents the mission from passing the native-specialist verification gate.
- Media production is currently blocked by the absence of an executable media specialist in the installed roster. The existing Media Studio tools are not treated as an agent merely because the workspace exists.
- Per-agent tool isolation is not implemented; native specialists inherit parent permissions. Do not describe role prompt files as a sandbox.
- No end-to-end live-provider book, application or creative mission should be called proven until it has run with a real provider, real project assets, observed native specialist events and independent output checks. Unit tests with injected executors prove orchestration behavior only.
