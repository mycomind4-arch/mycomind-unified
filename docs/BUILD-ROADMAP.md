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
- [x] Classify the original user request before context injection and pass its task class explicitly through chat/project provider routing; apply the same class-derived concurrency ceiling to both run types. Focused regression suites: 17/17; root typecheck passed on 2026-12-23.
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
- [ ] Verify a real process restart with an interrupted live agent run and complete a browser-driven resume journey. Native command supervision and API-server restart reattachment are now tested; a live agent-run browser-driven resume journey remains outstanding.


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
- [x] Add task-relevant retrieval from the persistent MycoMind skill directory; only a bounded top set of relevant SKILL.md files is injected per task.
- [ ] Add structured, evidence-backed skill acquisition and lifecycle management; imported skills remain inert until reviewed.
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


## Prompt-pack capability library — 2026-12-23

- [x] Audit the latest v2.6 dossier index and the separate recovered Prompt-Systems archive before importing.
- [x] Create a 51-record source-status catalog; distinguish recovered content from pointer-only Google Docs.
- [x] Copy 35 build-spec Markdown files, extract 28 dossier PDFs to local searchable text, and copy the recovered editable Prompt-Systems source tree into the private MycoMind data home.
- [x] Install 26 source-aware specialist skills into the persistent MycoMind skill workspace and Codex user skill directory.
- [x] Add the provider-independent `@mycomind/prompt-pack-engine` package with catalog validation/search, a reusable workflow gate, source-defined problem-priority and Proof or Kill logic, and fixed-rate amortization.
- [x] Add a built-in MCP provider exposing catalog, spec and dossier retrieval plus deterministic tools.
- [ ] Complete provider/plugin-manager integration tests and final monorepo typecheck/build.
- [ ] Convert the remaining source-backed workflows into versioned prompt definitions, specialist tool schemas and domain-specific engines.
- [ ] Recover the original Google Docs bodies for the 22 pointer-only records and reconcile them against the new reconstructed specs; review the three review-required systems before any activation.
- [ ] Add compact in-app skill discovery/install/update controls and portable installable bundles.

Acceptance: MycoMind can discover a prompt-pack capability, load only its relevant source instructions, execute deterministic engines through callable tools, preserve provenance and source gaps, and keep proprietary prompt text in the user's local data home.

Details: `docs/PROMPT-PACK-CAPABILITY-LIBRARY.md`.


## Phase 6 — Native document intelligence and processing — 2026-12-23

- [x] Audit MailMyPDF's reusable document engines and exclude app/Supabase/billing/mailing dependencies.
- [x] Reuse the existing PDF engine; do not introduce a competing editor.
- [x] Add a provider-neutral document-intelligence engine with local PDF.js extraction, Docling conversion, Anthropic vision and structured source-evidence schemas.
- [x] Add document-security primitives for SHA-256, source provenance, PII candidate detection and human-reviewed release decisions.
- [x] Add storage-injected PDF packet assembly with integrity manifests and exhibit indexes.
- [x] Extract the optional ClamAV service with Docker Compose; do not start or deploy it automatically.
- [x] Add nine native document MCP tools and four built-in document skills. Docling/Anthropic remote processing now requires a one-time owner approval bound to file and provider fingerprints.
- [x] Extend owner-approved filesystem roots with bounded binary reads and no-overwrite binary output creation.
- [x] Verify 63 focused engine/service/integration tests, all three package builds, monorepo typecheck and root production build; the Vite large-chunk warning remains.
- [ ] Add local/server-side OCR and representative scanned-document evaluation.
- [ ] Implement a real PDF redaction renderer with pixel/content-level verification.
- [ ] Configure and certify ClamAV with current definitions; scanner service tests are mocked.
- [ ] Add a native encrypted/quarantine vault and retention model only if justified by future workflows.
- [ ] Test remote Docling/Anthropic calls with explicit owner consent and sanitized fixtures.
- [ ] Complete browser-driven end-to-end document workflows and update the capability inventory with evidence.
- [x] Define and validate MCDF v1 schema, ZIP archive, immutable original PDF and content-addressed assets.
- [x] Consolidate Book Studio PDF import behind the shared PDF engine and persist MCDF archive bytes separately in IndexedDB.
- [x] Add typed MCDF element/page/form operations, undo/redo, revision ancestry/content hashes, transaction batches and stale-snapshot checks.
- [x] Add an initial non-destructive overlay renderer that validates source/assets and preserves unsupported original content in the source PDF.
- [x] Add a visible Book Studio MCDF PDF editor with single-run text edits, undo/redo, rendered preview, warnings and PDF export.
- [x] Import AcroForm text/checkbox/dropdown/radio widgets with source page/geometry, values/options/flags and render edited field values into the PDF copy.
- [x] Add Book Studio form controls for text, checkbox, dropdown and radio values.
- [ ] Add true source-object reconstruction/replacement, embedded-font preservation, exact image placement and full page insertion/deletion rendering.
- [ ] Synchronize Book Studio manuscript edits bidirectionally with the canonical MCDF document.
- [ ] Connect MycoMind agent tools to the same MCDF edit/render/review workflow.
- [ ] Run browser E2E and visual regression against real text-heavy, scanned, book, form, table, multi-column, image-heavy and mixed-page-size PDFs.

Acceptance: the agent can inspect, extract, transform, privacy-review and assemble documents through local, owner-approved tools; remote processing is explicit, no original is overwritten, and unsupported/unverified capabilities are reported honestly.

Details: docs/DOCUMENT-CAPABILITY-TOOLKIT.md.

## Phase 7 — Unified capability exchange and acquisition

- [x] Surface the Prompt Pack engine, three extracted document engines, Media Download Engine and Book Studio in the existing component-foundry library index.
- [x] Normalize library search/inspection matching for scoped and hyphenated package names.
- [x] Recognize and preserve `LICENSE-MAILMYPDF` and `UPSTREAM-NOTICES.md` during inspection and staging; mark unlicensed first-party packages internal-only.
- [x] Extend the live library composition acceptance with discovery, license-preservation, staging, build and browser checks.
- [x] Federate the component-foundry index, Prompt Pack catalog, built-in/persistent skills, canonical agent roles, verified learnings, native tool schemas and live schemas from enabled MCP servers into the project gateway `mycomind_capability_search`. Engine manifests are now read-only federated for catalogued engines; wider library manifest coverage and package-level validation remain follow-up work. Skill dependency mapping reads explicit frontmatter only.
- [ ] Add source provenance, license/authority status, runtime compatibility, dependencies, permissions, verification results, versions and lifecycle status to each capability descriptor.
- [x] Add dynamic relevance-based retrieval of persistent specialist skills into MycoMind's native conversation/project context; do not load every skill into every prompt.
- [x] Add explicit skill-to-engine/tool dependency mapping from optional skill frontmatter (`engineIds`/`engine_ids`/`engines` and `toolNames`/`tool_names`/`tools`); do not infer missing references. Unified results distinguish catalog-resolved engine references, schema-observed tool references, unresolved references, and runtime verification (which remains false).
- [x] Add a read-only engine registry from the checked-in component-foundry engine entries and explicit prompt-pack tool-backed aliases. It does not import or execute package code.
- [x] Federate bounded, read-only `package.json` and PEP 621 `pyproject.toml` metadata for all 50 component-library entries (48 parsed, two missing), including dependency names, optional/dev dependencies, script names and export names. Manifest code is never executed.
- [x] Link declared `@mycomind/*` and `@mailmypdf/*` package dependencies to component-library entries; the current catalog yields 33 internal edges and zero uncatalogued internal names. This is name resolution only.
- [ ] Validate dependency version ranges, export-target existence, package build health and license/provenance metadata across the federated library manifest graph.
- [ ] Add review, stage, test, activate, disable, update and rollback lifecycle operations with source pinning and explicit permissions.

Acceptance: the agent can discover a capability from one coherent index, inspect its trust/compatibility contract, reuse it safely and prove it works without duplicating its source of truth or installing unreviewed code.

### Capability Exchange and document-safety compatibility checkpoint - 2026-12-23

- [x] Incorporate both desktop source conversations (skills.pdf and systems.pdf) into the project handoff. Their canonical continuation plan is ~/Desktop/plan.pdf; future audits are directed to read it when present.
- [x] Connect the 26 installed prompt-pack skills to MycoMind's native task-context loader. Retrieval reads from the persistent MycoMind skill directory, ranks task matches, and injects at most six bounded skill files; Codex mirrors remain optional.
- [x] Make the prompt-pack installer non-destructive: it no longer overwrites any existing skill file on reinstall, including files with generated markers.
- [x] Replace Docling/Anthropic allowRemoteProcessing booleans with the native one-time high-risk owner approval queue. Approval is bound to exact document hash/path/MIME and provider/model/credential fingerprints; no bytes leave before owner approval. Execution rechecks approval state, expiry and current file/provider.
- [x] Fix the ClamAV response contract: consume the scanner's documented status field, tolerate a legacy verdict only when consistent, and reject contradictory/inconclusive results.
- [x] Prevent scanned/image-only or text-empty PDFs from appearing as zero-finding privacy scans or privacy clearance.
- [x] Focused tests: 14/14 passed across agent-workspace.test.ts and document-tools.test.ts. Monorepo TypeScript check passed after source fixes and again after the final test-only additions.
- [ ] Still open: live ClamAV/Docling/Anthropic certification, OCR, actual redaction renderer, full browser journeys, complete Capability Exchange lifecycle manager and tool/engine factory with immutable verifier/sandbox/policy boundaries.
- [ ] No full monorepo test suite or root production build was run in this checkpoint. No commit, push, merge or deployment was performed.


### Persistent specialist skill metadata federation — 2026-12-24

- [x] Expose metadata from the existing persistent skill directory through the Capability Exchange; no new registry or copied skill content.
- [x] Read frontmatter only, cap discovery at 200 entries, skip symlinked directories/files and unreadable entries, and label installed skills `installed_unreviewed` without activating them.
- [x] Verified 26 persistent skill records on the local workspace and added focused tests for metadata extraction and symlink rejection.
- [x] Capability Exchange now searches component-foundry, Prompt Pack records, four built-in document skills and persistent skill metadata.
- [ ] Still open: dependency version/export-target validation, source/license/security review, schema change tracking and review/approval/lifecycle operations. Canonical agent-role metadata and verified learning records are searchable; role execution is not implied.
- [x] Fixed a live MCP blocker in the existing catalog validator: `promptCount: null` means unknown, not invalid; non-integer and negative numeric counts remain rejected.
- [x] Added read-only agent-role metadata through the existing Python `roster()` function; role discovery does not configure project files or spawn agents.
- [x] Added live MCP schema discovery in the project gateway; it fetches `tools/list` from each enabled MCP server and includes native local schemas. External schemas are bounded and marked untrusted; discovery does not execute tools.
- [x] Added verified capability-learning records to the general capability search, preserving passed-check evidence and reusable asset paths.
- [x] Fixed stdio MCP EOF lifecycle in the project gateway and Original MycoMind Tools server. The SDK transport does not handle stdin EOF itself; gateway shutdown now closes upstream transports/browser resources, and the Original Tools server gracefully stops its Python worker.
- [x] Found and cleaned 54 orphaned MCP roots (174 total process-tree members, approximately 237.5 MB combined RSS). The roots were adopted by PID 1 and the gateway roots had no HTTP listener; after cleanup, zero orphaned MycoMind MCP roots remained.
- [x] EOF acceptance: the Original Tools server exited cleanly using the configured MycoMind Python venv; the project gateway completed a live unified capability search through `StdioClientTransport`, returned the GitHub schema and source counts, then exited cleanly on client disconnect. Zero orphan roots remained afterward.
- [x] Focused tests: 22/22 passed; monorepo TypeScript typecheck and `git diff --check` passed. Live MCP searches returned the expected FundFlow prompt-pack/persistent-skill records and the Researcher role. A live gateway search returned the actual `github_search_code` schema from the enabled Original MycoMind Tools server. The same sources are combined in one gateway `mycomind_capability_search`; live end-to-end smoke returned the connected `github_search_code` schema and reported 50 library entries, 51 Prompt Packs, four built-in skills, 26 persistent skills, seven agent roles and 218 native/live MCP tool schemas. The current verified-learning store contains zero records, so learning search is integrated but has no existing results yet. No full suite, production build, commit, push or deployment was performed.

### Shared context and specialist selection — 2026-12-24

- [x] Route conversation and project runs through the same provenance-aware context source policy and character-budgeted assembler.
- [x] De-duplicate identical context sections, prioritize current/relevant records, bound each source and preserve task-relevant skill space in workspace loading.
- [x] Select owner-defined specialist profiles from native Python planner workstreams and task/profile relevance; exclude the active coordinator, general and disabled profiles, and respect specialist budgets.
- [x] Add focused acceptance coverage for assembler ordering/budget, workspace skill budgeting, selected-profile materialization and conversation/project routing.
- [ ] Certify live specialist spawn/completion and real project-run journeys. Static planning/materialization and mocked tests do not prove live provider execution.
- [ ] Measure prompt-token/cost savings and retrieval quality against a documented baseline before claiming performance gains.


## 2026-12-24 — Prompt-pack reconstruction and new reusable engines

- [x] Reconcile desktop Skills/Systems/Plan PDFs and local source archives before rebuilding missing specifications.
- [x] Create 22 clearly labeled, private reconstructed specifications while preserving original-source status as pointer-only.
- [x] Install 16 lower-risk reconstructed skills in MycoMind and Codex; keep six regulated/ambiguous/parent records uninstalled and blocked.
- [x] Add FundFlow replacement workflow documents without claiming recovery of its original missing prompts.
- [x] Add niche opportunity scoring, campaign metrics and prompt-pack quality-audit engines/tools.
- [x] Add catalog validation for reconstructed status and original source recovery status.
- [ ] Recover original Google Docs bodies and reconcile against reconstructed specifications.
- [ ] Validate all tools through the long-running app provider after restart; fresh-process MCP smoke tests passed.
- Intermediate full-suite run: 57/60 test files executed and 243 tests passed; three suites failed before test execution on a SQLite syntax error in the then-in-progress `business-operator.ts` work.
- At this intermediate checkpoint, the root typecheck reported five diagnostics in the then-in-progress `business-operator.test.ts`; the later Autonomous Entrepreneur checkpoint below records the subsequent fixes and passing root typecheck.
- [x] Capability compatibility validation: 34 packages, 90 dependency ranges, five workspace edges, 53 export targets, zero issues.
- [x] Skills-only execution audit: 55/55 skills metadata-valid, 324 tool references, zero unresolved tools, 55/55 Codex mirrors byte-identical.
- [x] Fresh MCP smoke: 23 tools; all tested new-engine references resolved; all 22 reconstructed records retain pointer-only original-source status; held financial/IP/legal and NovaForge records remain blocked.
- [ ] Run the root production build locally.
- Subsequent published baseline: GitHub Actions for `1c9447472285148c2915917b56671a7c7b65d04a` passed root TypeScript, the full automated test suite, tool/component acceptance checks and the production build.

### Autonomous Entrepreneur — bounded operator-loop foundation — 2026-12-24

- [x] Add durable owner objectives and one-per-local-day operator cycle ledger.
- [x] Add opt-in daily scheduling (disabled by default), local timezone/hour, explicit confirmation and a 5–15 minute cycle budget.
- [x] Reuse the existing agent profile, chat/provider router, SQLite memory/conversations and startup scheduler; one worker, zero child specialists.
- [x] Persist the agent’s report in a dedicated operating journal and convert bounded structured output into deduplicated opportunity/experiment proposals.
- [x] Keep agent-created opportunities at hypothesis and experiments at proposed; require explicit owner confirmation to promote or approve.
- [x] Add compact controls, objectives, pipeline review and latest report to the existing Autonomous Entrepreneur chat.
- [ ] Certify real scheduled provider execution, cancellation, restart recovery and daylight-saving/timezone behavior.
- [ ] Add an operator pause/kill switch for an active cycle and measure costs/outcomes; no autonomous spending, outreach or publishing is enabled.
- Focused verification: 23/23 operator/API tests passed; root TypeScript typecheck passed. Full repository suite and production build remain for post-push CI.


## Phase 6 — Systems & Cybersecurity specialist acquisition

- [x] Install five task-relevant specialist skills covering systems/network engineering, defensive security/incident response, authorized assessment, local browser/filesystem operations and security architecture.
- [x] Add a versioned capability manifest, authoritative knowledge-source registry and individual tool-acquisition register.
- [x] Validate all 60 persistent skills and all declared tool references; zero unresolved references.
- [ ] Add native scoped terminal/process execution and SSH/network diagnostics without unrestricted host access.
- [ ] Acquire and certify first-wave code/security tools individually; prefer local, repo-scoped passive checks first.
- [ ] Add security-specific acceptance fixtures, authorization scope enforcement, rate limits, sandboxing and independent verification before active testing.

Acceptance: the specialist can safely inspect owner-authorized systems and applications, use the native browser/filesystem tools, perform evidence-backed defensive analysis, and only execute active tests within explicitly approved scope.


### Phase 6 progress — local security tool acquisition

- [x] Install checksum-verified Gitleaks 8.30.1 and Trivy 0.77.0 under the MycoMind tools directory without modifying Homebrew or the global PATH.
- [x] Run one redacted Gitleaks scan and one offline Trivy misconfiguration/secret scan; preserve findings and limitations in the acquisition register.
- [ ] Triage findings and expose the tools through narrow, read-only, approved-root MCP adapters with independent tests.


### 2026-12-26 — Master directive Phase 1 audit completed

- Added and wired the persistent master autonomous engineering directive through root `AGENTS.md`.
- Completed the initial operational capability matrix in `docs/CAPABILITY-INVENTORY.md`; live-provider, browser, terminal and long-task limitations are explicitly classified for later implementation/certification.
- Fixed Python worker interpreter resolution to prefer the dedicated MycoMind environment or repository virtualenv before system Python. Original-tools acceptance now passes on this Mac.
- Verification: 64 root test files / 308 tests passed; TypeScript typecheck passed; production build passed (3,784 modules); capability compatibility and skills-only audits passed; original-tools acceptance passed.
- Vite's non-fatal large-chunk warning for PDF/Book Studio bundles is carried into performance optimization; no production deployment was performed.


### 2026-12-26 — Master directive Phase 2 completed

- Capability Exchange now provides structured operational profiles (including when-to-use guidance) and a read-only health summary instead of presenting catalog presence as runtime readiness.
- Added the `mycomind_capability_health` gateway tool and agent-context guidance for using it on broad or uncertain tasks.
- Added live gateway integration coverage; the health tool returned schema-observed counts and source/server availability, and capability search returned structured invocation/when-to-use profiles through the actual MCP client.
- Focused tests 25/25, gateway integration 6/6, TypeScript typecheck passed. Remaining unknown outputs, alternatives and cost/latency are explicitly labeled rather than guessed.


### 2026-12-26 — Master directive Phase 3 completed

- Added task-aware economy/quality model aliases with explicit profile precedence and documented configuration.
- Enabled provider-neutral task decomposition for non-trivial work; only Codex materializes Codex-native specialist profiles, while other providers receive an honest plan-only fallback.
- Added transient provider failover with bounded cooldown and retained stop-on-possible-mutation behavior.
- Reused the shared Python interpreter resolver in the agent-team bridge and removed duplicate generated TOML metadata.
- Verification: 23 focused tests passed and root TypeScript typecheck passed.


### 2026-12-26 — Native MycoCommander process controls added

- Added local process start/status/list/stop tools with argv-only execution, executable allowlisting, approved-root validation, bounded output, SQLite persistence, and exact approvals for high-risk actions.
- Added process approval execution/cancellation to the existing approval manager and API route; documented tool usage in `AGENTS.md`.
- Verification: 9 focused process/approval tests passed; root typecheck passed. This is process control, not an OS sandbox or restart-resumable job runner.


### 2026-12-26 — Restricted macOS app launching

- Extended the native process runner with an allowlisted `open -a <app>` operation for common macOS applications. Arbitrary app names, URLs and file paths are not accepted through this launch path.
- Verification: local process manager tests 6/6 passed. This launches apps; it does not yet provide general GUI automation.


### 2026-12-26 — Codex skill catalog filtering and read-only specialist mode

- Codex runs now receive a private task-filtered skill catalog (maximum eight relevant skills), preserving auth/session continuity and avoiding global skill-context overflow. Global Codex/Agents folders are not modified.
- Added read-only specialist mode with no MCP tools for safer independent review.
- Verification: 7 focused tests passed; root typecheck passed. Live specialist spawn remains pending because the Codex provider returned a usage-limit error before spawning.


### 2026-12-26 — Conversation task auto-resume

- Added startup recovery for interrupted substantial conversation-agent runs. Tasks resume from durable handoffs without requiring the owner to type “continue”; superseded requests, short chats and pending approvals are excluded.
- Verification: 18/18 focused chat-routing and continuity tests passed. Project-run recovery, event replay, pause/redirect controls and multi-hour certification remain open.


### 2026-12-26 — Project-run restart recovery

- Extended startup recovery to real project runs. Interrupted runs resume from the original durable task handoff; the previous run emits a recovery event containing the replacement run ID.
- Safety bounds: Codex-mode runs only, maximum age seven days, maximum two prior restart recoveries, and no pending owner approval for the project. Cancelled/terminal runs are not resumed.
- Verification: project/chat routing integration suite 10/10 passed. Ordinary conversation activity replay, unified task queue/history, explicit pause/redirect controls and multi-hour certification remain open.


### 2026-12-26 — Conversation-first UI refinement

- Prevented generic agent coordination from automatically opening the adaptive sidecar. Added a top-bar workspace toggle and collapsed tool activity by default.
- Verification: root TypeScript typecheck passed. Rich Markdown, response streaming, voice, attachments, message actions and conversation search remain open.


### 2026-12-26 — Rich chat rendering, incremental Codex output and voice input

- Added lazy-loaded GFM Markdown, safe external links, inline image/video previews, Codex partial-answer updates, and optional browser speech recognition with an explicit external-processing privacy notice.
- Verification: 8 focused tests passed; root typecheck and Vite production build passed; production npm audit clean. Full dev audit retains two high jsdom/parse5 findings requiring a major upgrade review.


### 2026-12-26 — Conversation history search

- Added full-text search over conversation titles and message content, a debounced search workspace, result snippets and direct conversation navigation.
- Verification: 13 focused tests passed across backend routing and search UI; TypeScript typecheck and Vite build passed.


### 2026-12-27 — Central Workspace Registry and Contract

- Added a shared, versioned registry for the ten existing workspace launcher targets, including capability declarations, inputs/outputs, permissions, agent actions, verification criteria, persistence and activation policy.
- Main launcher now reads from the registry; task-intent routing selects a registry entry; project-required workspaces are gated; active workspace selection persists locally.
- Added local `GET /api/workspaces` and a runtime-validated context envelope. Validation is structural only and does not authorize tools or filesystem access.
- The shared agent-context assembler now adds only the relevant workspace contract to both conversation and project-run prompts, based on task intent.
- Verification: 8 workspace-contract tests + 18 local API tests + 6 agent-context tests passed (32/32); root TypeScript typecheck and production build passed. Full serial regression was 83/85 suites and 447/448 tests; the remaining assertion is in the independently modified agent-team-bridge profile-selection path. The separate ChatGPT-browser cleanup timeout passed on isolated rerun. Browser interaction acceptance pending.
- Still open: durable cross-workspace handoff/artifact persistence and full end-to-end studio operation certification.

### 2026-12-26 — Project-scoped capability memory

- Restricted verified capability-learning retrieval to the active project. General chat and project-agnostic prompt-pack search no longer expose other projects' task summaries or reusable file paths.
- Verification: capability-learning 4/4, chat/run-routing 11/11, typecheck passed.


### 2026-12-26 — Full regression certification checkpoint

- Full `npm test`: 68/68 test files passed, 334/334 tests passed. Restart recovery, provider routing and app startup mocks were reconciled with the new behavior.


### 2026-12-26 — Phase 9 acceptance checkpoint

- Full tests: 68 test files / 334 tests passed.
- `test:acceptance:tools`: 149 tool schemas / 29 categories; local file/search/time operations and library staging/security checks passed.
- `test:acceptance:components`: staged package typecheck/build and Chrome desktop/mobile interaction checks passed.


### 2026-12-26 — Skills and package certification

- Capability verifier passed: 60/60 skills metadata-valid, 394 tool references resolved, 34 packages accounted for, 30 package test suites passed, 2 root-test-covered packages, 2 documented/type-contract packages, 0 failed and 0 unverified.


### 2026-12-26 — Embedded Chrome acceptance

- Added `test:acceptance:browser`; installed Chrome passed navigation, inspection, screenshot, click/back and tab-management checks with SSRF guard enabled.


### 2026-12-26 — Embedded Chrome live test

- Live installed Chrome passed public navigation, DOM inspection, screenshot, local fixture form fill/click, two-tab creation/switch/close and cleanup. One transient cold-navigation attempt is retained as a reliability caveat.


### 2026-12-26 — Historical regression blockers closed

- Current full suite (68 files / 334 tests) passes both media-preview test files and plugin-manager shared gateway integration tests. The historical failures are no longer reproducible; assertions were not weakened.

### 2026-12-26 — Native process safety hardening
- Raised remote Git operations and package-manager downloads/installers to exact-action owner approval.
- Minimized the child-process environment to approved runtime/OS variables; added regression coverage for secret isolation.
- Focused process-manager tests: 8/8 passed. Full MycoCommander, restart-resumable process execution and OS-level isolation remain open.

### 2026-12-26 — Native process restart cleanup
- Added persisted per-process ownership tokens and startup recovery that verifies process-group identity before terminating orphaned process trees; unverifiable legacy PIDs are never signaled.
- Interrupted approval-backed processes now receive a failed approval outcome.
- Focused process-manager tests: 9/9 passed, including a detached orphan-process recovery test. Fresh root TypeScript typecheck and `git diff --check` passed after the final test addition.
- At this earlier checkpoint, transparent process continuation was incomplete; the later native-supervisor phase below adds API-server restart reattachment. Broad desktop GUI control and OS-level sandboxing remain incomplete.

### 2026-12-26 — MycoCommander browser downloads
- Enabled Playwright downloads and exposed an explicit native MCP/API action that saves only to an owner-approved read-write root.
- Added link download classification and a Browser workspace destination selector/Download action; sanitized filenames and collision-safe no-overwrite persistence retain SSRF checks.
- Real Chrome download tests: 2/2; shared gateway discovery, TypeScript, and full regression 69/69 files / 342/342 tests passed. Tool, component and browser acceptance passed.
- Limitations: direct files only; the 2 GB retention check happens after transfer; this does not complete streaming video acquisition, standalone Chrome UI, host-reboot recovery, general desktop control or OS sandboxing.

### 2026-12-26 — Approval UI acceptance
- Added `npm run test:acceptance:approvals`, which boots an isolated API/UI, creates a disposable high-risk process approval, drives Chrome through Approvals and History, restarts the API while the detached supervisor continues, and verifies reattachment after owner approval.
- Verified across API restart: executed approval, succeeded process, exit code 0, only the disposable fixture removed, zero page errors. The test cleans up its temporary servers and data.
- Native process recovery after host reboot, child processes that escape their supervised process group, broad desktop GUI control and OS sandboxing remain open.

### 2026-12-26 — Native process continuation across API restarts
- Added a detached supervisor for every native process. It persists bounded output and atomic completion state, enforces timeouts while the API is offline, and handles stop requests independently of the server.
- Startup reattaches only after verifying the supervisor PID's process group, exact supervisor script path and per-run ownership token. It restores logs/status and completes the original high-risk approval after the recovered process exits.
- If the supervisor is missing, only a child process group with the matching token is terminated; unverifiable legacy PIDs are left untouched and marked interrupted. Completed-run files are cleaned after SQLite captures the result.
- Focused native process suite: 15/15 passed, including reattachment, output recovery, post-restart cancellation, offline timeout and approval completion. Full regression passed 69 files / 346 tests; root typecheck, all five acceptance suites and production `npm run build` passed. Vite emitted only the large PDF/BookStudio chunk advisory.
- Boundaries: this handles API-server restart, not host reboot or escaped process groups. It is not an OS-level sandbox.


### 2026-12-27 — LangGraph.js workflow runtime (initial slice)

- Adopted LangGraph.js as a workflow runtime, not a replacement for MycoMind's provider/MCP/memory/approval architecture. Added the LangGraph StateGraph and SQLite checkpointer packages.
- Wrapped the existing conversation-agent execution pass in a persisted graph with prepare, execute, response-check and bounded recovery nodes. Checkpoints use the existing SQLite database and agent-run ID.
- Focused graph tests passed 4/4; combined workflow/chat-routing/specialist-team regression passed 25/25; root TypeScript typecheck and `git diff --check` passed. Specialist selection and coordinated-prompt assembly now execute inside the graph preparation node.
- Remaining: idempotent side-effect ledger, approval interrupts, original graph-thread restart recovery, streaming graph stages, safe parallel specialist branches, run replay/debugging and checkpoint retention. Detailed design: `docs/LANGGRAPH-ORCHESTRATION-PLAN.md`.
