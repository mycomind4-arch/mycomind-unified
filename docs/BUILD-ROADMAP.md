# MycoMind Unified — Architecture Completion Roadmap

**Owner direction:** MycoMind owns its core memory, local computer/filesystem capabilities, dynamic agent orchestration and shared workspace. External plugins are optional extensions.

This roadmap is incremental and reuse-first. Complete and verify one layer before expanding. Do not create duplicate engines.

## Phase 0 — Durable project continuity (first)

- [x] Record owner-approved architectural decisions.
- [x] Inventory existing agent, memory, filesystem and integration code.
- [x] Make the agent runtime consult these records before substantial work (the shared TypeScript/Python bridge injects canonical architecture and capability records into project and ordinary conversation runs).
- [x] Establish and update the capability inventory; keep it synchronized as further work is verified.
- [x] Add a durable task checkpoint/handoff lifecycle for interrupted work, with restart recovery, source-run evidence, scoped agent checkpoint tools and automatic context injection into the next turn in the same project/conversation.

Acceptance: a fresh MycoMind session can retrieve the current architecture, decisions, verified capabilities, current task and next steps without relying on an earlier chat.

## Phase 1 — Native memory service

Reuse the current SQLite database and continuity archive; do not introduce a second database without a measured reason.

- [x] Define structured memory records for decisions, facts, preferences, checkpoints, findings and handoffs.
- [x] Store provenance, confidence/confirmation state, source references, timestamps and scope.
- [x] Add bounded search/retrieval APIs and agent-facing tools, including scoped native MCP memory search/save.
- [ ] Add owner-facing memory correction/supersession and retention controls.
- [x] Retrieve relevant global/project/conversation memory before project runs and ordinary conversation work.
- [x] Write back explicit owner-confirmed memory and checkpoints; distinguish verified project outcomes from unverified conversation checkpoints.
- [ ] Expand restart/retrieval acceptance coverage and owner correction. A separate-process SQLite restart smoke test now passes for task handoff recovery; broader memory persistence/relevance tests remain.

Acceptance: memory works with all external plugins disconnected, survives app restart, and can show why a fact is stored.

## Phase 2 — Native local filesystem service

Reuse the current Codex workspace access, original Manus file tools and MycoCommander work where possible.

- [x] Locate and audit MycoCommander source and its local runtime configuration.
- [x] Implement first-party owner-approved filesystem roots with explicit read-only/read-write grants.
- [x] Add bounded filename/text search and safe same-root file copy; search skips symlinks, credential paths and dependency/build directories, and caps traversal, text bytes and result count.
- [x] Canonicalize paths; reject traversal and unsafe symlink escapes; prevent writes outside granted roots.
- [ ] Add operation-specific permission levels and confirmation for future destructive operations. Current provider supports read/read-write roots; delete is deliberately not exposed.
- [x] Audit filesystem tool invocations without storing file contents or raw arguments.
- [ ] Verify native terminal/browser workflows; desktop GUI control remains optional escalation.
- [ ] Expand filesystem tests for large files, Unicode paths, concurrent writes, macOS denied paths and recovery. Search/copy tests now cover bounded text search, excluded paths, symlink handling and no-overwrite copying.

Acceptance: MycoMind can work directly in owner-approved folders outside a selected app project, without relying on Desktop Commander as a required product. It never silently receives unrestricted disk access.

## Phase 3 — Dynamic agent workforce

Reuse Python roster/planner, swarm sizing policy, native Codex collaboration integration, TypeScript bridge and existing run-event model.

- [x] Resolve the contradictory legacy instruction in AGENTS.md and align active run instructions with owner-approved dynamic delegation.
- [x] Use the same agent-team preparation bridge for project runs and ordinary conversations.
- [x] Enable the native subagent runtime in per-run Codex configuration; actual live spawn/completion remains blocked pending provider allowance.
- [x] Add provider-independent task classification and specialist policy profiles; provider-specific execution adapters remain separate.
- [ ] Add per-task model routing based on task class, quality requirement, price and latency.
- [x] Enforce task-class concurrency caps, total specialist assignment caps and hard run timeouts; per-agent token/cost metering is still pending.
- [x] Supply scoped workspace context, relevant memory, shared MCP gateway and Adaptive Workspace activity context to both run types (live specialist use remains unverified).
- [x] Persist specialist identity, role, model, reasoning, lifecycle state, last action and lifecycle evidence in SQLite task handoffs. Independent reviewer identity/evidence remains pending.
- [ ] Enforce single-writer rules for overlapping edits and independent reviewer separation; current coordinator guidance requires independent workstreams and independent verification, but runtime enforcement is not yet implemented.
- [ ] Test one simple single-agent task, one parallel research task, one code + independent QA task, agent failure/cancellation, and provider unavailability.

Acceptance: MycoMind dynamically assembles only the workforce a task needs, uses economical capable models, coordinates parallel work safely, and returns verifiable results. No agent can spawn unbounded work.

## Phase 4 — Adaptive Workspace as shared agent infrastructure

- [x] Connect project-run and ordinary-conversation activity signals to contextual workspace activation (live browser journey still needs certification).
- [ ] Open only relevant work areas when needed; close/collapse them when no longer useful.
- [ ] Keep one shared workspace context across specialists.
- [ ] Make preview/editor surfaces functional before exposing them as capabilities.
- [ ] Verify code, browser, writing and media workflows end-to-end.
- [ ] Preserve conversation-first UI and avoid permanent dashboard panels.

Acceptance: user asks for an outcome; MycoMind selects and opens the required workspace surfaces without asking the user to manage agents or tools.

## Phase 5 — Optional integrations and portability

- [ ] Consolidate plugin presentation into grouped, native-feeling integrations (for example one GitHub integration rather than disconnected actions).
- [ ] Make external integrations optional and replaceable.
- [ ] Export/backup local memory, project state and configuration in a documented format.
- [ ] Test useful core workflows with all external integrations disabled.

Acceptance: core MycoMind memory, local file work and agent coordination still function when optional integrations are disconnected.

## Operating rules

- Inspect and reuse before building.
- Preserve existing local changes and historical versions.
- Do not delete, push, merge, deploy or incur paid costs without explicit authorization.
- Keep the interface simple; invest in capability rather than panels.
- Report only verified implementation and test results.


### Phase 3 progress — 2026-12-19

- [x] Project runs already use the Python agent-team bridge and adaptive swarm plan.
- [x] Ordinary conversation runs now call that same bridge in their private conversation workspace.
- [ ] Certify actual Codex native specialist spawning, parallel execution, activity reporting and handoffs in both paths.
- [x] Enable the current Codex multi_agent_v2 path; default routine specialists to GPT-6 Luna while preserving the user's coordinator model.
- [x] Add current sub_agent_activity event mapping, task-aware timeout profiles (5–30 minutes, hard-capped at 30 minutes), total specialist assignment caps and per-task concurrency limits.
- [ ] Verify a real specialist spawn and completion through the installed Codex SDK event stream; measure actual per-agent usage before claiming cost accounting.


### Phase 2 progress — 2026-12-19

- [x] Located and inspected the first-party `~/Projects/mycocommander` repository.
- [x] Confirmed it already has approved-root path validation, symlink escape protection, read/list MCP tools and an append-only approval record.
- [x] Integrate a MycoMind-owned filesystem provider into Unified without making a separate app or external Desktop Commander package a core dependency.
- [x] Add owner-approved write/edit/create/move operations; destructive delete remains intentionally unavailable pending a separate approval design.
- [x] Persist approved roots in MycoMind SQLite and expose compact owner-controlled grant/revoke controls in existing Workspace settings.


### Phase 1 progress — 2026-12-19

- [x] Added structured, provenance-aware durable memory tables and FTS5 index to the existing local SQLite database.
- [x] Added owner-confirmed memory creation and scoped search APIs.
- [x] Retrieve relevant global/project/conversation memories before ordinary conversation and project runs.
- [x] Automatically record conversation checkpoints as unverified and project-run checkpoints as verified or unverified based on independent verification.
- [ ] Add owner-facing memory correction/supersession and retention controls; credential redaction and supersession-aware retrieval are implemented, but broader relevance tests remain.

### Phase 2 progress — 2026-12-19

- [x] Added a MycoMind-owned local filesystem provider to Unified.
- [x] Added owner-controlled root grant/revoke API with read-only or read-write scope.
- [x] Exposed native filesystem operations directly through the shared MCP gateway, so project and conversation agents can use them.
- [x] Added list/read/create/edit/move operations with path containment and symlink defenses; delete is not exposed.
- [x] Add compact folder grant/revoke controls inside existing Workspace settings; provider and gateway discovery tests pass. A dedicated end-to-end revocation journey remains.
- [ ] Test macOS permission-denied paths and file-operation race conditions.


- [x] Add a compact folder grant/revoke control inside existing Workspace settings (no separate dashboard).
- [x] Redact common credential patterns before saving durable memory.


- [x] Seed the agreed foundational architecture decisions into native memory exactly once.
- [x] Capture explicit owner “remember this / do not forget” requests as confirmed global memory, with credential redaction.


### Continuity and interface correction — 2026-12-19

- [x] Expose native memory search/save directly in the shared MCP gateway for project and conversation agents.
- [x] Constrain agent memory writes to the active workspace and force confidence to unverified; owner-confirmed global decisions remain owner-controlled.
- [x] Verify memory search/save, scope isolation, audit records and rejection of agent-authored decisions through the gateway integration test.
- [x] Remove the user-facing fake execution-mode setting; ordinary project work now selects Codex. Deterministic fake adapters remain available to automated tests only.
- [ ] Add owner-facing memory correction/retention controls and broaden restart/relevance acceptance tests.


### Phase 0 / 1 progress — durable task continuity — 2026-12-19

- [x] Added task_handoffs to the existing local SQLite database; each record stores workspace scope, source run, objective, status, current state, progress notes, blockers, evidence, next action and optional parent handoff.
- [x] Project runs and ordinary conversations create durable task records automatically.
- [x] Run lifecycle, command, file-change, specialist-activity, verification and Git checkpoint events update the handoff without storing raw file contents.
- [x] Backend startup converts tasks left active by a previous process into paused handoffs; completed/verified tasks are not reopened.
- [x] The next turn in the same project or conversation receives unfinished task context, with instructions to inspect source evidence and current files before resuming; a resumed child handoff replaces its parent in active context to avoid duplicated instructions.
- [x] Added task-scoped MCP tools: mycomind_task_handoff_get and mycomind_task_handoff_checkpoint. A run can read only its own handoff; checkpoint writes cannot mark a task independently verified.
- [x] Added local read APIs: GET /api/continuity/tasks and GET /api/continuity/tasks/:id.
- [x] The handoff retrieval tool includes recent source-run events or recent conversation messages so the agent can recover from actual evidence.
- [x] Focused tests cover status transitions, progress/evidence capture, workspace isolation, restart recovery, API retrieval and task-scoped gateway access.
- [ ] Verify a real process restart with an interrupted live run and complete a browser-driven resume journey. This has not yet been simulated against a live agent run.


## Shared MycoMind UI system — 2026-12-20

- [x] Record the shared visual direction and adoption rules in `docs/MYCOMIND-UI-DESIGN-SYSTEM.md`.
- [x] Add a reusable collapsible `WorkspaceShell` to `@mycomind/ui-components`.
- [x] Support grouped app-owned navigation, icons, badges, route-active state, controlled/uncontrolled collapse, and optional header/footer slots.
- [x] Add scoped black-glass workspace styling without changing legacy surfaces.
- [x] Add focused component tests; all 32 UI package tests and its TypeScript build pass.
- [ ] Run full MycoMind Unified typecheck/build and browser smoke after the current unrelated working-tree changes are reconciled.
- [ ] Adopt the shell in MycoMind Unified's existing UI without disturbing the conversation-first composer or contextual Adaptive Workspace.
- [ ] Migrate the portfolio in a separate pass, preserving Project Atlas content, routes and OS-system navigation.
- [ ] Build Signal on the shared shell; keep provider toggles in a dedicated contextual Sources panel, with per-query overrides separate from global integration configuration.

Acceptance: one canonical, accessible navigation shell can be reused across MycoMind applications without copying code or forcing product-specific routes into the component.


## MycoMind shell adoption — 2026-12-20
- [x] Adopt canonical `WorkspaceShell` in the main MycoMind app.
- [x] Preserve app-owned navigation and callbacks for chat, Library, Book Studio, Marketing, Soundscape Studio, Plugins, Approvals, projects and recent conversations.
- [x] Preserve auto-expand-on-hover sidebar preference.
- [x] Keep chat composer, Adaptive Workspace, local project tools, previews and modal flows inside the existing main workspace.
- [x] Import shared workspace styles and add scoped app layout overrides.
- [x] Pass component tests, monorepo typecheck and full production build.
- [x] Perform headless Chrome visual and navigation smoke tests; no page errors observed.
- [x] Migrate the portfolio after auditing its routes and Project Atlas/OS navigation; retain contextual OS sidebar for individual prompt-pack systems.

- [x] Release shared UI components as version 0.5.0 and vendor the artifact in the separate portfolio repository.
- [x] Document the portfolio package update/release workflow to avoid local absolute-path dependencies.


## Agent identity and evolution foundation — 2026-12-22

- [x] Create a persistent agent workspace outside the source repository so identity survives application upgrades.
- [x] Seed personality, identity, operating instructions, owner preferences, tool notes, startup guidance, curated memory, heartbeat and skills foundations without overwriting owner edits.
- [x] Load bounded identity context into both ordinary conversations and project coding runs.
- [x] Add tests for initialization, owner-edit preservation, bounded context loading and chat/project routing.
- [x] Add GitHub Actions CI for typecheck, automated tests, acceptance checks and production build.
- [ ] Add structured, evidence-backed skill acquisition and retrieval; imported skills remain inert until reviewed.
- [ ] Complete MycoCommander native terminal/browser control and approval-audited process execution.
- [ ] Verify the full GitHub-hosted CI workflow after its first push.

Acceptance: the agent retains a stable identity across restarts/upgrades, applies it in chat and build workflows, and can be improved without bypassing owner permissions or security controls.

### MycoCommander approval-gated local execution — 2026-12-22

- [x] Reuse the existing MycoMind Approvals screen and SQLite approval queue rather than add another control panel.
- [x] Replace direct self-workspace check execution with a one-time owner approval request for the fixed `typecheck` and `agent-tests` recipes.
- [x] Execute only the fixed Node-based scripts with `execFile` (no shell), exact self-repository path validation, explicit read-write root approval, time/output limits, and provider-secret environment filtering.
- [x] Add focused tests for allowlisted commands, approved-root enforcement, one-time approval consumption, and failed-check reporting.
- [ ] Verify the approval → execution → result journey in the live macOS app.
- [ ] Expand the fixed recipe catalog to safe build/test/process tasks, with cancellation and process-output tracking.
- [ ] Add owner-managed pairing/status for the separate MycoCommander companion; its current stdio companion remains read-only.
- [ ] Do not add a generic unrestricted shell or public inbound listener. Any future command capability must remain scoped, explicit, audited and owner-approved.


### Phase 3 validation update — 2026-12-22

- [x] Update routine specialist model fallback to `gpt-6-luna`; add a resolver test while preserving explicit owner overrides.
- [x] Verify TypeScript typecheck and focused Codex/provider-router/agent-bridge tests (3 files, 11 tests); the preceding foundation suite passed 27 tests across 5 files.
- [ ] Live native specialist spawn/completion remains unverified. The SDK's bundled Codex CLI is 0.177.3 and `multi_agent_v2` is enabled, but a read-only smoke test was blocked by the signed-in ChatGPT account's usage limit through December 31, 2026. An initial attempt also confirmed that the machine-global `gpt-6-astra` setting is not accepted by that account; retry used `gpt-6-luna` and was stopped by the usage limit. No global settings were changed and no agent spawn was observed.
- [ ] Complete independent reviewer identity/evidence, single-writer conflict enforcement and per-agent token/cost accounting. Do not claim live parallel execution until the acceptance test actually completes.


### Phase 3 orchestration update — 2026-12-22

- [x] Added provider-independent task classification (`simple`, `research`, `implementation`, `review`, `deep-research`) and model/concurrency/timeout policy profiles.
- [x] Simple requests are constrained to the coordinator; task classes receive bounded specialist counts and concurrency. Native Codex spawn events are counted by child ID and abort the run if the total specialist assignment budget is exceeded. Duplicate lifecycle events do not double-count a child.
- [x] Added durable SQLite `task_agent_assignments` linked to task handoffs. Specialist IDs, names, roles, model/reasoning metadata, normalized lifecycle state, last action and evidence survive backend restarts and appear in task continuity context and task API responses.
- [x] TypeScript typecheck passed; focused regression suite passed 4 files / 16 tests; `git diff --check` passed.
- [ ] Per-agent token/cost budgets, enforceable single-writer coordination and independently attributed reviewer evidence remain open. Live specialist spawn/completion also remains unverified because the authorized Codex account is currently usage-limited.
