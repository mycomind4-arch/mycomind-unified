# MycoMind Unified — Capability Inventory

**Last inspected:** 2026-12-27 (central Workspace Registry and versioned Workspace Contract; 32 focused tests, root typecheck and production build passed; full regression 447/448 with one in-flight agent-team-bridge profile-selection failure)
**Scope:** Repository evidence only. A module, role definition, test, or UI surface is not proof of live end-to-end operation.

Status meanings:
- **Implemented (code evidence):** relevant code exists.
- **Partially integrated:** some runtime path is wired, but important behavior or scope is missing.
- **Unverified live:** code/tests exist but real provider/runtime operation has not been certified.
- **Missing:** required capability has not been found in the inspected active path.
- **Legacy/reference:** preserved older implementation; not assumed to be active Unified runtime.

## Capability discovery and skills

| Capability | Evidence | Status / gap |
|---|---|---|
| Component-foundry and Prompt Pack metadata search | `apps/server/src/providers/capability-exchange.ts` and existing catalog sources | Federated read-only search; no source catalog is copied or activated |
| Built-in document skills | `BUILT_IN_SKILLS` in `apps/server/src/agent-workspace.ts` | Four definitions searchable; task-context retrieval remains relevance-bounded |
| Persistent specialist skill metadata | `listPersistentSkillMetadata` reads bounded frontmatter from `~/.mycomind/workspace/agent/skills` | 55 installed skills discovered locally; symlink entries rejected, marked `installed_unreviewed`; no execution or trust promotion |
| Specialist role metadata | `listAgentRoleMetadata` reads the canonical `roster()` from `backend/app/agent_team.py` | Eight role definitions searchable; read-only metadata bridge, no project configuration or agent spawn; execution remains separately unverified |
| Live MCP tool schemas | `mycomind_live_tool_search` in `project-mcp-gateway.ts` calls `tools/list` on enabled MCP servers and includes native gateway schemas | Live discovery at query time; external schemas are bounded and marked `external-untrusted`; discovery does not invoke tools or certify execution |
| Verified capability learnings | `searchCapabilityLearnings` and `describeVerifiedCapabilityLearnings` | Federates only records written after independent verification passed; includes passed checks and reusable asset paths; past success is not current proof |
| MCP process lifecycle | `project-mcp-gateway.ts` and `original-tools-mcp.ts` | Explicit stdin-EOF shutdown now closes upstream MCP transports and the original Python worker; avoids orphaning stdio child processes when an agent disconnects |
| Capability reference inspection | `resolveCapabilityReferences` and prompt-pack MCP tool | Declared tool/engine aliases only; runtime health and lifecycle are not verified |
| Prompt Pack catalog validation | `packages/prompt-pack-engine/src/index.ts` | Null prompt counts are treated as unknown source metadata; invalid numeric counts still fail validation |

## Agent workforce and orchestration

| Capability | Evidence | Status / gap |
|---|---|---|
| Python specialist roster | `backend/app/agent_team.py` defines Planner, Researcher, Developer, QA, Security, Library Curator and Computer Operator roles | Implemented as role definitions; not a permanent fixed team requirement |
| Adaptive swarm sizing | `backend/app/swarm_orchestrator.py` plus `apps/server/src/agents/agent-runtime.ts` task profiles | Implemented; provider-independent task classes now cap specialist count, concurrency and run duration |
| Native Codex subagents | TypeScript Codex adapter enables features.multi_agent_v2, native concurrency limits and total child-assignment budget checks | Enabled and budget-guarded in run configuration; real specialist spawn/completion remains unverified because the last live attempt hit the account usage limit |
| TypeScript bridge | `apps/server/src/agent-team-bridge.ts` calls the existing Python roster/planner and installs project-local role files | Implemented and covered by a focused test |
| Project-run integration | `apps/server/src/run-manager.ts` invokes `prepareAgentTeam`, records roster/plan events and supplies adaptive instructions to Codex | Partially integrated; real specialist delegation has not been certified end-to-end |
| Specialist activity events | Codex adapter maps sub_agent_activity lifecycle events into agent activity updates | Mapping covered by unit tests; live event behavior remains unverified |
| Ordinary conversation delegation | chat-agent runs Codex in a private conversation workspace, calls prepareAgentTeam and uses the shared context assembler | Integrated in code; active sidebar-agent identity/mandate is preserved across successful Codex team setup; task-specific custom profiles are selected from planner workstreams and bounded by owner budget; live native specialist execution remains unverified |
| Task-specific agent creation | selectRelevantAgentProfiles in agent-team-bridge.ts combines Python planner workstreams with task matches from profile name, description, skills and engines | Implemented and locally tested; excludes disabled, active-coordinator and general profiles, requires business intent for business profiles, and caps materialization by planner and owner specialist budgets. Actual provider spawn remains separately unverified |
| Independent QA/security | Role definitions and task-aware review profile exist | Reviewer identity/evidence attribution and separation from implementers still need runtime enforcement |
| Model routing and execution budgets | `apps/server/src/agents/agent-runtime.ts`, Codex adapter, chat-agent and run-manager | Raw user task is classified before context composition; class is propagated explicitly through provider routing, and task-class concurrency ceilings apply to both conversation and project runs. Codex subagent model/timeout/budget controls are implemented; per-agent token/cost metering, least-cost multi-provider selection and live delegation remain open |

## Persistent memory and continuity

| Capability | Evidence | Status / gap |
|---|---|---|
| Current conversation persistence | SQLite-backed conversations/messages in active server | Implemented |
| Conversation thread resume | `agent_thread_id` stored for conversations and projects | Implemented in code |
| Private conversation workspaces | `workspace/conversations/<id>` created by conversation agent | Implemented in code |
| Historical ChatGPT archive | `apps/server/src/continuity-memory.ts` stores imported threads/messages separately with source IDs and timestamps | Implemented first slice |
| Full-text archive search | SQLite FTS5 search and thread retrieval | Implemented first slice |
| User-confirmed durable decisions | durable_memories SQLite table, FTS5 search, owner memory API and six seeded architecture decisions | Implemented first slice; correction/retention UI remains |
| Project and agent memory retrieval/writeback | Scoped memory is injected into project and ordinary conversation runs; checkpoints/outcomes are written with confidence labels | Implemented first slice; retrieval relevance and richer agent findings/handoffs need further work |
| Agent-facing memory tools | Shared local MCP gateway exposes scoped memory search and save; agent saves are constrained to workspace scope and confidence unverified | Implemented and covered by shared-gateway integration test; agents cannot create owner-confirmed global decisions |
| Durable task handoffs and specialist lifecycle | SQLite task_handoffs plus task_agent_assignments; project/conversation lifecycle events; startup recovery; scoped task MCP get/checkpoint tools; task APIs and automatic unfinished-task context | Specialist identity, status, role, model, last action and lifecycle evidence persist; real interrupted-run restart/resume still needs live certification |
| Task checkpoint and handoff memory | Conversation and project-run checkpoints plus specialist assignment/lifecycle evidence are stored in SQLite | Implemented first slice; independent reviewer evidence and per-agent findings remain open |
| Context Commander dependency | Not required by inspected Unified runtime | External integration remains optional, not core |

## Local filesystem and computer access

| Capability | Evidence | Status / gap |
|---|---|---|
| Project file access | Codex uses workspace-write in selected project directory | Implemented, project-scoped |
| Conversation workspace access | Codex uses workspace-write in private conversation directory | Implemented, conversation-scoped |
| Shared MCP workspace context | `project-mcp-gateway.ts` validates project/conversation roots and passes scoped workspace path | Implemented in code; targeted tests cover gateway path |
| Original Manus file tools | Preserved in `third_party/mycomind-manus-runtime` | Legacy runtime; inspect active exposure before relying on it |
| Original tools catalog | Existing docs record 149 catalog entries; current availability and live execution must be rechecked | Catalog exists; do not equate catalog count with active tools |
| Native access to owner-approved folders | Local filesystem provider, approved_filesystem_roots, owner grant/revoke API and Settings → Workspace controls | Implemented first slice; only explicitly granted roots are accessible; no unrestricted disk access |
| MycoCommander integration | Separate ~/Projects/mycocommander source was inspected; Unified now has a first-party provider based on its security patterns | Core file operations no longer require the separate app; preserve the original repository |
| Desktop GUI control | GhostDesk wrapper is documented as not wired into active runtime | Unverified / optional escalation |

## Shared capabilities and workspace

| Capability | Evidence | Status / gap |
|---|---|---|
| Plugin/MCP registry and local gateway | `plugin-manager.ts`, `project-mcp-gateway.ts` | Implemented in code; provider availability is connection-dependent |
| Workspace Registry and Contract | `packages/shared/src/workspace-contract.ts`; `GET /api/workspaces`; main App launcher and intent routing | Implemented: ten existing launcher workspaces have stable IDs, launch targets, intent triggers, declared capabilities, inputs/outputs, permissions, agent actions, verification criteria and persistence/activation metadata. Context envelope has runtime validation, and task-relevant workspace contract sections are injected into both conversation and project-run agent contexts. Cross-workspace durable state/artifact handoff is not yet wired end-to-end. |
| Adaptive Workspace UI | Main App launcher is rendered from the central registry; task intent selects a registered workspace and opens the existing contextual launcher | Integrated in code; project-required launchers are gated. Full browser journey and studio-by-studio operational readiness remain to be certified |
| Preview and verification | Run manager, preview manager, verification manager, bounded repair and Git checkpoint code | Implemented for project-run path; verify per workflow |
| Reusable package/library | `packages/component-foundry/library-index.json` and `mycomind-library-mcp.ts` | Curated index now has 50 engine/package/studio entries, including six newly surfaced Prompt Pack, document, media and book capabilities. Search normalizes scoped/hyphenated names; inspect/stage preserves MailMyPDF MIT notices and internal-only notices. Local MCP composition acceptance passed |
| Minimal chat-first interface | App and Adaptive Workspace work in progress | Preserve current direction; no dashboard expansion |
| Shared context assembly and execution contract | apps/server/src/agent-context.ts; used by chat-agent.ts and run-manager.ts | Same canonical source policy for conversation and project runs; source provenance, task relevance, priority/freshness ranking, exact-content deduplication, per-source caps, one total retrieved-context character budget, and a high-priority tool/skill discovery, execution, recovery and independent-verification contract. Prompt guidance is unit-tested; live provider compliance remains unverified. |

## Autonomous-agent architecture gaps confirmed — 2026-12-23

- **Capability discovery is still fragmented:** the existing component-foundry library index now contains 50 engine/package/studio records (up from 44), including the newly extracted Prompt Pack, document, media and book packages. The read-only Capability Exchange now federates library entries, Prompt Pack records, four built-in document skills, 26 persistent skill metadata records and verified learning records. The project gateway exposes a unified `mycomind_capability_search` that combines these sources with native and live MCP schemas in one query. Engine package manifests, live MCP tool schemas and verified learnings remain separate source records; eight canonical Python agent roles are now included as metadata. Skill frontmatter can explicitly declare engine IDs and tool names; absent declarations are not inferred. The unified results now include catalog-resolution labels and a read-only engine registry derived from the eight component-foundry engine entries plus observed tool-backed aliases. Manifest metadata is attached to all library/package descriptors, not just engines. No installed skill currently declares engine/tool dependencies in frontmatter, so none are inferred or fabricated. Read-only manifest inspection now covers all 50 component-library entries: 48 supported manifests were parsed, while two entries have no manifest and are explicitly reported as missing. The current catalog contains 33 declared internal package edges and zero uncatalogued `@mycomind`/`@mailmypdf` dependency names. Package scripts are exposed by name only; no script or package code is executed. The dependency graph is name-resolved metadata only; version-range compatibility, export-target existence, package build health and runtime health are not yet validated. Continue federating sources without migrating or duplicating their source-of-truth data.
- **Shared context assembly (implemented 2026-12-24):** both conversation and project paths now use createAgentContextSections and assembleAgentContext. The canonical source policy assigns provenance, priorities and per-source caps; the assembler ranks against the task, freshness-weights current handoffs, de-duplicates normalized identical content and enforces a shared retrieved-context character budget. The workspace foundation loader reserves a defined portion for task-relevant skills. The current user task is appended after context assembly and is not truncated by the retrieval budget.
- **Delegation remains provider-specific:** native multi-agent execution is implemented through Codex. The Python team bridge is currently prepared only when Codex is already the selected provider; an automatic failover to Codex can lack that prepared role context. Keep one provider-independent task/role plan and provider-specific execution adapters; do not introduce another orchestration framework.
- **Verification needs task contracts:** source keyword matching plus build/HTTP/browser smoke checks do not prove feature-level acceptance. Introduce separately stored acceptance contracts and observable workflow checks; only contract-backed independent verification should promote a run into verified capability learning.
- **Checkpoint semantics need an owner-policy review:** Git checkpoints currently commit the pre-run working tree and post-run changes locally so they can be rolled back. This is distinct from push/deployment, but it can put pre-existing user edits into local commits. Preserve current tested rollback behavior until a replacement is designed; evaluate private refs or isolated snapshots and make the policy explicit.
- **Provider selection is not yet fully resource-aware:** current routing primarily follows preference, availability, quota/auth cooldown and mutation-safe failover. It does not yet optimize across task suitability, measured latency, cost and per-agent usage.
- **Tool/process overhead needs measurement:** each Codex run can start a local MCP gateway process, while built-in providers run as separate processes. Several instances were visible during this inspection, but their cost and ownership have not yet been measured. Instrument first; consolidate only if a measured bottleneck exists.
- **Memory remains mostly lexical:** SQLite/FTS5 and provenance-aware records are a sound local-first foundation, but associative, temporal and contradiction-aware retrieval need a repeatable benchmark before adding another database or vector service.

## Evidence and verification limits

- Existing uncommitted changes were present before this audit; they were not reverted or overwritten.
- This inventory is based on source inspection, not a full live integration test.
- Prior `docs/BUILD-STATUS.md` reports earlier suite results; those results were not rerun as part of this inventory.
- Do not describe specialist swarms, arbitrary full-disk access, automatic memory extraction, or model-cost optimization as complete until dedicated acceptance tests pass.


## Follow-up implementation — 2026-12-19

The ordinary conversation agent now calls the existing `prepareAgentTeam` Python/TypeScript bridge inside its private conversation workspace and prefixes the same adaptive delegation instructions used by project runs. If the compatibility bridge is unavailable, it logs a warning and retains the primary Codex path. This closes the code-level gap for sharing the agent-team setup across project and no-project conversations; actual live specialist spawning in both paths remains unverified.


## MycoCommander recovery finding — 2026-12-19

Located the separate first-party repository at `~/Projects/mycocommander`. Its source includes:
- `src/safe-filesystem-server.js` and `src/safe-filesystem-tools.js`: local MCP server with safe list/read tools.
- `src/security/approved-paths.js`: canonical realpath containment checks and symlink escape rejection.
- `src/approval-store.js`: append-only proposal/decision audit log.
- Existing tests for approved roots, symlink escapes, read-only tools and approval records.

The current service is explicitly read-only. The approval queue records decisions but does not execute writes. Default roots are limited (Projects and the MycoCommander repo); additional roots are configured with `MYCO_APPROVED_DIRS`. This is a strong reusable foundation, but it does not yet satisfy native write/edit/move access across owner-approved hard-drive folders. Preserve this repo and integrate/reuse its security patterns; do not replace it with Desktop Commander.


### Canonical architecture context integration

The TypeScript/Python agent-team bridge now loads `ARCHITECTURE-DECISIONS.md` and `CAPABILITY-INVENTORY.md` from the canonical Unified repository and includes them in the coordinator prompt for both project and ordinary conversation runs. A bridge test verifies this context is supplied. This is runtime prompt integration; a separate structured memory retrieval/writeback service is still required.


## Native memory and filesystem implementation — 2026-12-19

| Capability | New implementation | Status / limits |
|---|---|---|
| Structured persistent memory | `durable_memories` + FTS5 index in the existing Unified SQLite database | Implemented first slice |
| Memory provenance | Scope, type, confidence, source, source reference, timestamps and supersedes link | Implemented |
| Memory scopes | Global, project, conversation, agent and task | Schema implemented; retrieval currently exposes global plus matching project/conversation scopes |
| Owner-confirmed records | Local API to create confirmed decisions/preferences/facts and other memory types | Implemented API and compact owner-facing folder controls; memory correction UI remains |
| Automatic conversation continuity | Each completed conversation turn writes a scoped checkpoint labelled unverified | Implemented |
| Project memory | Relevant memory is retrieved before project agent runs; run outcome is saved with verified/unverified confidence | Implemented |
| Memory retrieval | Bounded FTS5 search injected into ordinary conversation and project-run prompts | Implemented first slice; retrieval quality and relevance need broader evaluation |
| Local folder grants | `approved_filesystem_roots` table; owner API to grant/revoke read or read-write roots | Implemented API and Settings → Workspace folder grant/revoke controls |
| Native filesystem MCP tools | Gateway exposes list roots/directories, read, write existing file, create file/directory, and move file | Implemented in code |
| Filesystem safety | Approved-root canonicalization, symlink rejection, traversal checks, credential-path blocking, size limits, no-overwrite create/move | Implemented and tested at provider level |
| Filesystem deletion | No delete tool exposed | Intentionally withheld pending a separate approval workflow |
| External MycoCommander dependency | Unified contains its own provider and does not launch the separate MycoCommander process for core file operations | Independent implementation based on its security patterns |

No additional hard-drive roots were granted automatically. The user must explicitly approve each additional folder and choose read-only or read-write access. Existing project and conversation workspace boundaries remain in place.


Owner-facing folder management is now present inside Settings → Workspace: enter an absolute folder path, choose read-only or read-write, approve it, and revoke it later. The agent cannot grant itself additional roots. Common API-key/password patterns and common GitHub/OpenAI/AWS token formats are redacted before durable memory is persisted.


The six owner-approved architectural requirements (independent core, native memory, native filesystem, dynamic agents, conversation-first UI, and preserve-before-replace) are now seeded as confirmed global durable-memory records on first startup. Explicit user phrases such as “remember this” or “do not forget” are captured as confirmed owner memory after credential redaction.

## Dynamic agents and activity-driven workspace

| Capability | Implementation | Status / limits |
|---|---|---|
| Native Codex specialist runtime | `features.multi_agent_v2`, per-run `agents.max_concurrent_threads_per_session`, child-ID spawn counter | Enabled; task-aware concurrency and total specialist count are enforced, maximum six |
| Specialist model selection | `apps/server/src/agents/codex.ts` (`resolveSubagentModel`) | Defaults routine specialists to `gpt-6-luna`; explicit `MYCOMIND_SUBAGENT_MODEL` override remains available; task profiles choose reasoning/concurrency/timeout |
| Project activity | Existing run event stream | Specialist coordination, command execution and file changes drive Adaptive Workspace |
| Conversation activity | `conversation-activity.ts` bounded replay plus `/api/conversations/:id/events` SSE | Ordinary chat now publishes the same specialist, command, file-change and completion signals |
| Contextual workspace | `AdaptiveWorkspace.tsx` receives real activity signals | Opens only when work activity requires it; switches to a relevant studio/development mode |

Conversation activity replay is process-local and bounded; durable conversation checkpoints remain in the SQLite memory system. Live SSE reconnect after a server restart is not promised. A backend restart and real browser smoke test remain outstanding.


## Shared UI design system — 2026-12-20

| Capability | Evidence | Status / limits |
|---|---|---|
| Shared MycoMind workspace shell | `packages/mycomind-ui-components/src/components/workspace-shell.tsx` | Implemented in the canonical UI package; grouped nav, collapsible rail, active route semantics, header/footer slots |
| Black-glass workspace styling | `packages/mycomind-ui-components/src/styles/workspace.css` | Implemented and scoped to `.ui-workspace`; does not change existing consumers by default |
| Shared UI design specification | `docs/MYCOMIND-UI-DESIGN-SYSTEM.md` | Initial specification recorded; portfolio and product adoption remain pending |
| Component verification | `packages/mycomind-ui-components/tests/workspace-shell.test.tsx` | 3 focused tests pass; complete UI package suite: 32 tests pass; package TypeScript build passes |
| Portfolio migration | Existing portfolio currently has its own Atlas navigation and OS detail sidebar | Not migrated; preserve current content/routes and perform a separate route/visual audit before adoption |
| Signal navigation | Product not yet implemented | Design direction documented; application implementation remains future work |

The UI package test/build run was performed on 2026-12-20. It does not certify the full Unified application or the portfolio.


### Main MycoMind UI adoption — 2026-12-20

| Capability | Evidence | Status / limits |
|---|---|---|
| Main app uses shared navigation shell | `apps/web/src/ui/App.tsx` imports `WorkspaceShell` from `@mycomind/ui-components` | Implemented; app-owned routes/actions remain in App.tsx |
| Grouped app navigation | Workspace, Build, Connect, Govern, Projects and Recent conversations sections | Implemented; includes Library, Book Studio, Marketing, Soundscape Studio, Plugins, Approvals, Settings |
| Existing sidebar auto-hover preference | `onSidebarMouseEnter` / `onSidebarMouseLeave` callbacks and settings state | Preserved |
| Main application workflows | Main content remains inside the shell's workspace content slot | Composer, project editor, verification, rollback, preview, adaptive sidecar and modals retained |
| Visual browser review | Local Playwright launch attempted | Not completed: Chromium binary is not installed; no browser installation attempted |


### Portfolio shared-shell adoption — 2026-12-20

| Capability | Evidence | Status / limits |
|---|---|---|
| Portfolio uses canonical shared shell | Portfolio `src/routes/__root.tsx` imports `WorkspaceShell` from versioned local package | Implemented through vendored `@mycomind/ui-components@0.5.0` |
| Portfolio global navigation | Workspace, Discover, Workbench groups | Implemented; former floating nav rail removed; command palette retained |
| OS prompt-pack destinations | Global OS Systems entry plus existing `.os-detail-sidebar` list | Implemented; each OS detail route remains independently navigable |
| Portfolio build and prerender | Vite client/SSR build and `scripts/prerender.mjs` | Passed; 94 canonical URLs, 47 project references in generated llms.txt |
| Portfolio browser review | Headless Chrome at desktop and 390px mobile widths | Passed; no horizontal overflow at 390px; no page errors on tested routes |
| Portfolio end-to-end suite | `npm run test:e2e` | Full suite passed: 17/17. Two stale expected project counts were corrected from 46 to current 47. |


## Persistent agent identity workspace — 2026-12-22

| Capability | Evidence | Status / limits |
|---|---|---|
| Persistent agent identity/personality | `apps/server/src/agent-workspace.ts` seeds SOUL, IDENTITY, AGENTS, USER, TOOLS, BOOT, BOOTSTRAP, MEMORY and HEARTBEAT foundations under the private local data home | Implemented; defaults are created only when missing and never overwrite owner edits |
| Agent workspace isolation | Default path is `~/.mycomind/workspace/agent`, configurable with `MYCOMIND_AGENT_WORKSPACE`; separate from the source repository and project/conversation workspaces | Implemented in code |
| Conversation and project-run identity | `chat-agent.ts` and `run-manager.ts` load the same bounded foundation context before invoking coding/chat providers | Integrated in code; focused routing tests pass |
| Safe context loading | Foundation files have per-file and aggregate size limits; injected instructions remain subordinate to system/runtime permissions and approval gates | Implemented and covered by focused tests |
| First-run persistence | Runtime initializer creates the foundation folders/files without replacing existing files | Seeded successfully in the local runtime; owner-edit preservation test passes |
| GitHub CI | `.github/workflows/mycomind-ci.yml` runs typecheck, automated tests, acceptance checks and production build on main pushes and pull requests | Workflow added; first GitHub run exposed a stale root npm lockfile; lockfile has now been regenerated and a clean rerun is pending |

Verification performed 2026-12-22: repository TypeScript check passed; focused agent-workspace and chat/project routing tests passed (6 tests); `git diff --check` passed. This does not certify live provider execution or the entire application end-to-end.

## MycoCommander approval-gated local execution — 2026-12-22

| Capability | Evidence | Status / limits |
|---|---|---|
| Fixed self-workspace verification recipes | `apps/server/src/workspace-checks.ts` | Implemented for `typecheck` and focused `agent-tests`; no arbitrary command or path input |
| Owner approval request | `mycomind_workspace_request_check` in the scoped MCP gateway | Implemented for self-workspace and ordinary conversation contexts; queues exact recipe and rationale in the existing Approvals UI |
| One-time approval execution | `approval-manager.ts` dispatches `mycomind_workspace_run_check` after pending → approved → executing transitions | Implemented in code; result and failure output are persisted in approval history |
| Command boundary | Node executable + repository-contained script path; `execFile`, no shell; 3-minute timeout and 4 MiB output cap | Implemented; API keys, tokens, secrets and passwords are filtered from child environment |
| Workspace authorization | Exact canonical `MYCOMIND_SELF_WORKSPACE` must still have an owner-granted read-write root | Implemented and covered by focused tests |
| Browser control | Playwright tools in `project-mcp-gateway.ts` | Existing controlled browser; public HTTP(S) only plus exact local MycoMind dev origin; private/reserved network destinations blocked |
| Separate MycoCommander companion | `mycomind4-arch/mycocommander` | Current companion is local stdio/read-only; no MycoCommander-owned remote pairing or general terminal control yet |
| Live macOS approval journey | Local UI + server + real approved repository | Not yet verified; GitHub CI cannot certify the user's Mac runtime |

This is the first constrained execution milestone, not a claim that full desktop control is complete. Future process recipes must remain fixed/allowlisted, owner-approved, auditable, cancellable and bounded. No unrestricted shell or public inbound listener is enabled.

The gateway receives the canonical self-workspace path from the main server environment; project runs do not expose the self-workspace check tool. The CI runner installs the minimal Python dependencies required by the archived original-tool acceptance harness (`requests` and `APScheduler`) rather than assuming a developer virtual environment exists.

The component acceptance browser step now selects an explicitly configured browser or macOS Chrome when present, and otherwise uses Playwright-managed Chromium. GitHub Actions installs Chromium with its Linux dependencies before the visual interaction checks.

## MycoCommander native filesystem search and copy — 2026-12-22

| Capability | Evidence | Status / limits |
|---|---|---|
| Approved-root filename search | `searchApprovedFiles()` in `local-filesystem.ts` | Implemented; skips symlinks, credential paths and dependency/build folders; maximum 5,000 entries, depth 10 and 100 results |
| Optional text search | Same function with `includeContent=true` | Implemented; UTF-8 text only, 1 MB per file and 10 MB total scanned, bounded snippets |
| Safe file copy | `copyApprovedFile()` | Implemented for files up to 50 MB within one read-write approved root; exclusive destination creation; no overwrite or symlink following |
| Native MCP exposure | `mycomind_filesystem_search` and `mycomind_filesystem_copy_file` | Added to the local gateway and audited with existing filesystem tool logging |
| Live macOS behavior | User's local app and real approved folders | Not yet verified; GitHub CI can verify code/tests, not local permissions or live filesystem state |
Verification note: focused filesystem tests were added for filename search, optional UTF-8 content search, dependency/credential/symlink exclusions, and copy no-overwrite/read-write authorization. GitHub Actions is the authoritative automated verification for this commit; live macOS permission behavior remains a separate check.


### Agent runtime validation update — 2026-12-22

- The installed project SDK resolves its bundled Codex CLI 0.177.3; `multi_agent_v2` is present and is explicitly enabled in MycoMind's per-run configuration. The separate standalone CLI on PATH is older (0.172.0) and is not the binary selected by the SDK.
- A bounded live spawn test was attempted in a disposable read-only Git workspace. The first attempt inherited the global `gpt-6-astra` model, which the signed-in ChatGPT account rejected. A second attempt explicitly selected `gpt-6-luna`, but Codex returned an account usage-limit message with a reset date of December 31, 2026. No specialist spawn or completion was observed; live delegation remains unverified.
- Routine specialist default was corrected from the older `gpt-5.6-luna` identifier to `gpt-6-luna`; the resolver and event mapping tests pass. The user's global Codex configuration was not modified.
- A focused TypeScript verification run passed: typecheck plus 3 test files / 11 tests. A separate five-file baseline run passed 27 tests. These are code-level checks, not live provider certification.
- Next: keep building provider-independent orchestration, durable specialist lifecycle/evidence, task-aware model selection and bounded budgets. Retry the live spawn acceptance test only when an authorized provider allowance is available; do not rotate accounts to evade limits.


### Agent orchestration implementation update — 2026-12-22

- `apps/server/src/agents/agent-runtime.ts` now owns provider-independent task classes and bounded model/concurrency/timeout profiles.
- `apps/server/src/agents/codex.ts` applies those profiles, counts unique native specialist IDs, and stops the run if the task's total specialist assignment budget is exceeded.
- SQLite task handoffs now persist individual specialist assignments and lifecycle evidence; task list/detail APIs and resumed-task context include the records.
- Typecheck passed and the focused suite passed 16 tests across 4 files. Live provider delegation remains unverified due to the signed-in Codex account's current usage limit.
- Per-agent token/cost metering, independent reviewer attribution/separation and single-writer conflict enforcement remain incomplete.


## Prompt-pack capability library — 2026-12-24

| Capability | Evidence | Status / gap |
|---|---|---|
| Source catalog | `packages/prompt-pack-engine/catalog.seed.json`; local `~/.mycomind/prompt-packs/catalog.json` | 64 systems, editions and prompt-library records; 22 records now have reconstructed local specs while their original sourceRecoveryStatus remains pointer-only; NovaForge source status is recovered but review-required. |
| Prompt-pack skills | `scripts/install-prompt-pack-library.mjs`; `~/.agents/skills/mycomind-*/SKILL.md` and `~/.mycomind/workspace/agent/skills/` | 55 skills installed and mirrored into Codex's user skill directory, including 16 reconstructed workflows; six higher-risk or unresolved reconstructed records remain uninstalled, and three review-required systems remain blocked. The 13 MailaPDF build-prompt skills are source-grounded architecture guides, not deployed vertical applications. |
| Source dossier retrieval | Local `~/.mycomind/prompt-packs/dossiers/*.txt` | 28 PDF dossiers extracted to text; original archive files remain unchanged; retrieval is chunked. |
| Build-spec retrieval | Local `~/.mycomind/prompt-packs/specs/` | 35 Markdown specifications copied; no missing registered spec files. |
| Deterministic prompt-pack engines | `packages/prompt-pack-engine/src/index.ts` | Catalog validation/search, workflow gate, problem-priority score, Proof or Kill verdict, amortization, FundFlow scorecard, billable capacity, true rate, offer margin, pipeline forecast, cash forecast, AcquireFlow SDE normalization and evidence-backed deal triage, niche opportunity scoring, campaign metrics and prompt-pack quality audit implemented; further domain engines require source-specific verification. |
| MCP tool surface | `apps/server/src/providers/mycomind-prompt-packs-mcp.ts`; built-in registration in `plugin-manager.ts` | Twenty-three tools defined for catalog discovery, source search/reading, workflow gates and deterministic calculations; fresh-process MCP smoke tests passed for source read/search and AcquireFlow calculations. Any long-running app provider should be restarted to load the updated tool schema. |
| Public source/IP isolation | Data stored under `~/.mycomind/prompt-packs`, outside the repository | Proprietary source text is not copied into the public Git repository. |

See `docs/PROMPT-PACK-CAPABILITY-LIBRARY.md` for the complete source/recovery boundary and next implementation steps.


## MailMyPDF document capability extraction — 2026-12-23

| Capability | Evidence | Status / limits |
|---|---|---|
| Existing PDF editor reuse | packages/pdf-engine | Existing page operations, AcroForm inspect/fill, image-to-PDF, viewer/annotations and browser OCR reused; no duplicate editor imported |
| Document intelligence engine | packages/document-intelligence-engine; packages/pdf-engine | Local PDF.js extraction, page provenance and scanned detection; Docling and Anthropic adapters; structured schema/source validation. Shared PDF engine provides MCDF archive/import, typed edit operations, revision/undo/redo and initial non-destructive overlay rendering; Book Studio persists archives in IndexedDB and exposes a text-edit/preview/export UI. Renderer is not full-fidelity and browser E2E remains unverified. Remote adapters require explicit owner authorization and configuration |
| Document security engine | packages/document-security-engine | SHA-256, source provenance, conservative US-pattern PII candidate detection and fail-closed human privacy-review contracts. Detector is incomplete; no real redaction renderer |
| Packet engine | packages/document-packet-engine | Storage-injected letter PDF generation, PDF/image enclosure assembly, hash verification, page counts and manifest/exhibit helpers |
| Malware scanner service | services/document-malware-scanner | ClamAV HTTP service, Docker Compose and mocked service tests; not started, configured or production-certified |
| Native MCP tools | apps/server/src/providers/document-tools.ts, registered by project-mcp-gateway.ts | Nine document tools, including read-only remote-approval status. Remote Docling/Anthropic operations use one-time high-risk owner approvals bound to file/provider fingerprints; all local file operations require owner-approved filesystem roots |
| Binary filesystem operations | readApprovedBinaryFile() / createApprovedBinaryFile() in local-filesystem.ts | Bounded reads, read-write root requirement, symlink/path checks, 0600 no-overwrite output creation |
| Document skills | backend/app/skills/document-*.md; dynamic retrieval in agent-workspace.ts | Four built-in skills plus 55 prompt-pack skills are available through task-matched retrieval from the persistent MycoMind skill directory; system/runtime/permission boundaries remain higher priority |
| Source licensing | Each extracted package's LICENSE-MAILMYPDF and UPSTREAM-NOTICES.md | Extracted from local MailMyPDF commit d10dac47e831060bd2437306b4bd30271f67a994 under preserved MIT notice; Supabase vault, billing and mailing code excluded |

Historical extraction verification 2026-12-23: document intelligence 16/16, security 3/3, packet 2/2, malware service 23/23 and earlier agent-workspace/filesystem/document suites passed. Compatibility continuation: focused agent-workspace/document-tool regression suite passed 14/14; monorepo typecheck passed after the application source fixes and again after the final test-only additions. No live scanner, Docling or Anthropic service was configured or called. See docs/DOCUMENT-CAPABILITY-TOOLKIT.md for provider setup and remaining gaps.

## Cross-conversation continuity update - 2026-12-23

The desktop archives ~/Desktop/skills.pdf (46 pages) and ~/Desktop/systems.pdf (6 pages) are the source conversations for the capability-acquisition program. Their consolidated next steps are recorded in ~/Desktop/plan.pdf and the canonical live roadmap. The 55 prompt-pack skills now load natively from the persistent MycoMind skill directory; no separate skill runtime was introduced. See docs/PROMPT-PACK-CAPABILITY-LIBRARY.md.


## First user-facing agent identity — 2026-12-24

- Added the persistent autonomous-entrepreneur profile to the existing SQLite database, with idempotent startup seeding.
- Added nullable conversations.agent_id ownership so existing chats remain general MycoMind conversations and the new agent receives isolated persistent chats.
- Added /api/agents metadata listing and agent-aware conversation creation/listing.
- Added the first specialist entry in the existing collapsible sidebar. Its dedicated chat receives the profile's operating mandate.
- This is not yet an unattended autonomous business loop. Scheduler integration, durable business pipeline, budgets, recurring execution, reporting and outcome measurement remain unimplemented.
- Verification status: focused chat-routing integration test 4/4 passed; monorepo TypeScript typecheck and root production build passed; live GET /api/agents returned the seeded profile. Existing-owner-database migration and browser UI smoke remain pending (Playwright Chromium is not installed; web port 5174 was already occupied).


## Capability compatibility validation — 2026-12-24

| Capability | Evidence | Status / limits |
|---|---|---|
| First-party Node manifest validation | scripts/validate-capability-compatibility.mjs; npm run validate:capabilities | Implemented and passed: 34 app/package manifests, 90 dependency declarations, 5 workspace edges, 53 export/entry-point targets; no errors or warnings |
| Workspace dependency compatibility | Local package names and declared semver ranges compared with target workspace versions | Passed for all 5 declared internal workspace edges |
| Installed npm dependency tree | Validator runs npm ls --all --json and fails on missing/invalid installed dependencies | Passed after offline install restored five missing local workspace links; no network registry use |
| Python environment integrity | .venv/bin/python -m pip check; active adapter requires-python metadata | No broken installed requirements; Python 3.14.6 meets adapter minimums >=3.10 and >=3.11. Optional extras and separate legal-library environments are not certified |
| Export and entry-point targets | exports, main, module, types, typings, browser, bin targets | 53 declared targets checked; no missing or escaping targets |
| Trust/activation | Compatibility scan is metadata and environment validation only | Does not execute imported code, install untrusted skills, certify runtime behavior or grant permissions; execution verification is stage 2 |


## Skill and engine execution verification — 2026-12-24

| Capability | Evidence | Status / limits |
|---|---|---|
| Persistent skill structure | scripts/verify-capability-execution.mjs | 26/26 skill files pass frontmatter, required-section, source-status and referenced-source checks |
| Skill tool references | 142 MycoMind tool-name references scanned against server source | 142 resolved; 0 unresolved. This is static name resolution, not proof of live external tool availability |
| Dynamic skill retrieval | agent-workspace.test.ts | Focused retrieval tests passed in the full suite; selected persistent skills remain bounded by relevance/context budgets |
| Prompt Pack tool exposure | plugin-manager.test.ts and prompt-pack-engine tests | Shared gateway exposes the catalog and deterministic engines; native test coverage passed |
| First-party package tests | scripts/verify-capability-execution.mjs | 30 package test scripts passed; Book Studio and Media Download Engine are covered by root tests; Platform Foundations is documentation-only umbrella; Shared is type-only |
| Voice Agent custom element | packages/voice-agent-components/tests/voice-control.test.mjs | 2 jsdom tests passed for registration, events, voice mode, mute, transcript and accessible state |
| Full root regression suite | npm test | 55/55 files and 239/239 tests passed on 2026-12-24 |
| Live provider and full skill journeys | Provider credentials, external MCP actions and real agent sessions | Not certified by this local code/test gate; keep external execution unverified until individually exercised under existing approvals |


## Capability installation and export — 2026-12-24

| Capability | Evidence | Status / limits |
|---|---|---|
| Portable capability format | docs/CAPABILITY-BUNDLE-FORMAT.md; schema v1 manifest + payload | Implemented; local directory bundle, no hosted registry required |
| Skill export/import | scripts/capability-bundle.mjs | Implemented; bounded source root, source status retained, hash-verified |
| Skill activation lifecycle | enable --reviewed / disable | Implemented; explicit owner review switch; unreviewed imports remain outside active skill retrieval |
| Engine export/import | scripts/capability-bundle.mjs | Implemented as inert staging only; no package install, import, build or execution |
| Integrity/path validation | SHA-256 file index, path checks, symlink rejection, exact payload inventory, size limits | Four isolated acceptance tests passed |
| Non-overwrite and registry | ~/.mycomind/capabilities/registry.json | Implemented; owner files are not overwritten; reversible skill disable |
| Agent-driven install/activation | Deferred to stage 7 | Not exposed until exact-action approvals and execution safeguards are enforced |
| Engine activation/update/rollback/uninstall | Deferred | Not implemented; staged packages are inert |


## Agent identity and configuration — 2026-12-24

| Capability | Evidence | Status / limits |
|---|---|---|
| Persistent agent profiles | agents table with additive migrations; apps/server/src/agents/agent-config.ts | Implemented; profile version, mandate, role and enabled state persist in SQLite |
| Runtime configuration | provider/model/reasoning/concurrency/specialist/time budgets | Validated and wired to conversation routing; provider adapters enforce supported controls |
| Skill/engine assignments | skills_json and engines_json | Stored and surfaced as context references; dynamic resolution/delegation is stage 6 |
| Profile API | GET list/detail, POST create, PATCH update | Implemented and tested; no delete endpoint; disable is reversible |
| Sidebar discovery | apps/web/src/ui/App.tsx fetches /api/agents | Active profiles appear as independent chat entry points with per-agent conversation history |
| Tool policy | Shared gateway inheritance | No per-agent tool grants yet; stage 7 must enforce these before agent-directed capability lifecycle operations |
| Memory policy | Existing conversation/project memory scopes | Not independent per-agent memory; stage 5 |
| Specialist execution | Profile budgets passed to Codex/Antigravity conversation adapters | Bounded guidance and Codex/Antigravity enforcement; provider-specific parity and actual native delegation remain separately tested in stage 6 |
| Owner controls | Local API only | No remote account or cloud control plane; local-first single-user architecture retained |


## Independent agent memory and conversations — 2026-12-24

| Capability | Evidence | Status / limits |
|---|---|---|
| Agent-owned conversations | conversations.agent_id; conversation_messages; conversation_agent_sessions | Implemented; each agent has distinct conversation history and provider session continuity |
| Agent-private durable memory | durable_memories scope_type=agent; FTS5 retrieval | Implemented; private scope is keyed to stable agent ID |
| Scoped retrieval | buildDurableMemoryContext/searchDurableMemory agentId option | Global owner preferences + current conversation + current agent only; other agent scopes excluded |
| Automatic agent checkpoint | chat-agent.ts | Substantive conversation turns write provenance-labelled unverified checkpoints into that agent's private scope |
| Agent memory tools | project-mcp-gateway.ts | Native memory search/save resolve agent identity from conversation association; agent writes cannot create owner-confirmed global decisions |
| Owner memory management | /api/agents/:id/memories GET/POST/DELETE | Implemented; owner-created memories are confirmed; deletion verifies exact agent scope and updates FTS transactionally |
| Conversation isolation | app.test.ts | Separate agent conversation histories are verified |
| Associative/temporal memory and consolidation | Later memory quality stage | Not yet implemented; no claim of contradiction detection or automatic memory decay |


## Dynamic delegation and internal specialist workers — 2026-12-24

| Capability | Evidence | Status / limits |
|---|---|---|
| Adaptive task planner | backend/app/swarm_orchestrator.py | Recommends role-specific specialists and concurrency from task dimensions; simple tasks stay coordinator-only |
| Internal specialist roster | backend/app/agent_team.py | Eight canonical roles: Planner, Researcher, Developer, QA Reviewer, Security Reviewer, Content Strategist, Library Curator and Computer Operator |
| Owner-defined specialist workers | apps/server/src/agent-team-bridge.ts | Enabled agent profiles become project-local Codex agent definitions; active coordinator is excluded |
| Safe profile materialization | agent-team-bridge.ts and tests | Only MycoMind-managed files updated/retired; owner-authored role files preserved; project agent directories must not be symlinks |
| Native delegation runtime | apps/server/src/agents/codex.ts | Codex multi_agent_v2, concurrency ceiling, total specialist assignment budget, duplicate event de-duplication and hard task timeout |
| Provider event reporting | codex.ts, antigravity.ts, App.tsx | Child agent lifecycle events surface in the conversation workspace; Antigravity reports provider-emitted subagent events |
| Single-writer / independent review | agent-team.py instructions and Codex coordinator guidance | Explicit writer boundaries and read-only QA/security review guidance |
| Live provider execution | Provider account availability | Not certified in this pass; previous live delegation was blocked by provider quota. Mocked/local integration coverage passed |
| Per-agent tool isolation | Stage 7 | Child workers inherit parent permissions; role prompts are not security sandboxes |


## Permissions, approvals and execution safeguards — 2026-12-24

| Capability | Evidence | Status / limits |
|---|---|---|
| Per-agent tool policy | agents.tool_policy_json; agent-tool-policy.ts | Exact inherit/restricted allow/deny policy; applied to tool listing and execution |
| Connected plugin risk classification | tool-risk.ts | Read-oriented names low; writes/ambiguous actions medium; destructive/financial/public/credential actions high |
| Approval request queue | approval-store.ts; project-mcp-gateway.ts; app.ts | Exact args, integration/tool, agent/conversation/project provenance, expiry and schema fingerprint |
| One-time approval execution | approval-manager.ts | Revalidates plugin, tool, schema fingerprint and risk; project-originated actions re-enter project-scoped tool call |
| Credential persistence protection | tool-risk.ts | Credential-like argument fields rejected from approval storage |
| Owner approval UI | apps/web/src/ui/App.tsx | Shows exact arguments and integration/agent provenance; queued actions are not reported as executed |
| Browser interaction constraints | project-mcp-gateway.ts | Anchor links only; no button/form submit; safe navigation keys only; credential/payment fill blocked |
| Local workspace safety | existing filesystem tools and workspace-check approvals | Approved roots, symlink/path containment, workspace-write command sandbox and network disabled for Codex |
| Hostile multi-user boundary | Future hardening | Local single-owner application; no multi-user RBAC or external identity system claimed |
| Tool-risk classification assurance | Future evaluation | Conservative heuristic; tool names/descriptions must accurately describe side effects |


## Performance monitoring and continuous improvement — 2026-12-24

| Capability | Evidence | Status / limits |
|---|---|---|
| Persistent run telemetry | agent_runs; agent_run_specialists | Provider/model, task class, status, duration, budgets, unique specialist count, command count, file changes and sanitized error categories |
| Provider failover visibility | chat-agent.ts | Final provider is recorded after fallback; per-provider run summaries available |
| Agent performance APIs | /api/agent-performance; /api/agents/:id/metrics | Global and per-agent run summaries, provider distribution, recent runs and average duration |
| Owner feedback | agent_feedback; /api/agents/:id/feedback | 1–5 rating, category and sanitized note; duplicate run/category feedback updates in place |
| Improvement signals | buildAgentImprovementSignals; /api/agents/:id/improvements | Flags failure rate, low ratings, latency and delegation-related failure patterns; advisory only |
| Performance UI | apps/web/src/ui/AgentPerformance.tsx | Sidebar workspace with agent comparison, recent runs, rating controls and improvement recommendations |
| Main coordinator metrics | seeded MycoMind Main profile | Main chat runs are attributable without exposing a duplicate main-chat entry in the Agents sidebar |
| Token/cost accounting | Future work | Provider usage is not consistent across adapters; no dollar cost or token totals claimed |
| Project-run telemetry | Future work | Conversation-agent metrics are implemented; project execution runs are not yet unified into this dashboard |

## Deep audit correction — 2026-12-24

- The latest published agent-profile work had a prompt-composition defect: successful Codex team setup replaced the active sidebar agent's identity and system mandate with the generic team prompt. The fallback path hid the defect because the routing test mocked team setup to fail.
- Corrected apps/server/src/agents/chat-agent.ts to compose profile identity/mandate, task context, architecture context, team instructions and user task without dropping any layer.
- Added a success-path regression test in apps/server/src/agents/chat-and-run-routing.test.ts. Focused routing suite passed 6/6.
- Local validation passed: capability compatibility 34 manifests / 90 dependency declarations / 5 workspace edges / 53 export targets / zero issues; capability bundle acceptance 4/4; root TypeScript typecheck; git diff --check.
- Root test suite and production build were not rerun locally due high machine load and low disk headroom. The exact pre-correction published commit passed both GitHub Actions workflows, including the full root suite, browser/tool/component acceptance and production build. The corrective commit's CI result must be checked after push.
- Further audit opportunities: de-duplicate tool/file telemetry events before counting; unify project-run and conversation-run telemetry; make skill/engine/tool dependency declarations authoritative and testable; task-rank custom specialist profiles instead of materializing the first six by sort order; add bundle registry transaction/rollback protection; and strengthen automated secret redaction/retention policies. These are recommendations, not completed changes.

## Shared context and task-aware specialist routing — 2026-12-24

- apps/server/src/agent-context.ts defines one canonical source policy and deterministic assembler used by both ordinary conversations and project runs. Sources are provenance-labelled; priority, task relevance and freshness determine ordering; exact normalized duplicates are removed; each source and the overall retrieved context are character-bounded.
- Conversation and project run paths now supply the same identity/skills, task handoffs, durable memory, verified learnings, triad, evolution, cognitive records, environment, world-model and reasoning-policy sources. Codex team setup adds architecture and task delegation sections through the same assembler instead of replacing earlier context.
- loadAgentWorkspaceContext accepts a caller budget and reserves explicit room for task-relevant persistent skills, rather than allowing foundation files to consume the complete caller budget.
- Custom specialist materialization now uses the existing Python planner's suggested workstreams plus task/profile text matching. It excludes disabled profiles, the active coordinator and general profiles; business-role agents also require explicit business-intent terms. Selection is bounded by both the planner concurrency ceiling and the owner-configured total specialist budget.
- Project run plan events now record which custom profiles were selected. Provider remains Codex-native for custom specialist definitions; live spawn/completion remains unverified.
- Focused local verification: agent context, workspace skills, bridge/materialization and chat-routing suites passed 24/24 tests across four files. git diff --check passed. The local TypeScript check completed successfully (exit code 0). Full root suite and production build were not rerun locally due sustained host load; use post-push GitHub CI as the broad regression/build gate.


### 2026-12-24 — Reconstructed prompt-pack specifications and reusable engines

- Reconciled the desktop Skills, Systems and Plan PDFs with the private Legacy-Asset-Productization recovery archive before rebuilding missing documentation. Confirmed that several entries previously treated as missing have existing source dossiers/build specs; Distressed Property and OptiLife remain review-required, and NovaForge remains review-required.
- Created 22 owner-local reconstructed capability specifications for records whose original Google Docs bodies are still unavailable. Each spec is explicitly marked reconstructed, not original, and retains sourceRecoveryStatus=pointer_only. Six higher-risk or unresolved items remain uninstalled: AI Wealth Optimization, OptiTax, DSR Service Businesses (acronym unresolved), IP Mint, Prompt Packs Collection parent, and AI IP Holding Company assets. Sixteen lower-risk reconstructed skills are installed locally and mirrored for Codex.
- Created FundFlow replacement workflow documentation for Proposal Project Manager and Donor Cultivation Tracker. These are newly authored replacements, not the missing original prompts; FundFlow remains partial.
- Added three deterministic engines/tools: evidence-backed niche opportunity scoring, descriptive marketing campaign metrics, and a ten-check prompt-pack quality audit. Quality audit never activates a pack.
- Added reconstructed status validation and capability-exchange blocking for reconstructed records that are not installed.
- Focused prompt-pack suite: 20/20 tests passed. Final root typecheck is blocked by five TypeScript diagnostics in the separate untracked business-operator.test.ts; the three full-suite import failures share an SQLite syntax error in business-operator.ts. These unrelated files were left untouched.
- Original source archives and Google Drive pointers were not modified. No commit, push or deployment was performed.

- NovaForge source recovery: extracted 10 PDFs from the owner archive (9 unique source texts, one exact duplicate) into the private prompt-pack library, generated a source manifest with SHA-256 hashes, and registered bounded source reads plus a review spec. The pack remains review-required because Phase-0 consumable/non-transferable token rules conflict with later payout/slot-machine mechanics.

## Autonomous Entrepreneur operating loop — 2026-12-24

| Capability | Evidence | Status / limits |
|---|---|---|
| Durable operator control plane | apps/server/src/business-operator.ts; SQLite settings/objectives/cycles | Implemented; local single-owner API, schedule defaults disabled |
| Daily cycle scheduling | Local-time IANA timezone calculation, one-per-agent/local-date unique key, 60-second due poll | Implemented in code; actual timer/provider/restart/DST certification remains |
| Bounded execution | Existing Autonomous Entrepreneur profile and runConversationAgent with timeout override, one concurrent worker and zero child specialists | Implemented; local provider run not yet certified |
| Persistent operating journal | Dedicated agent-owned conversation persisted in SQLite | Implemented in code; real provider cycle not yet exercised |
| Opportunity pipeline | Deduplicated SQLite proposals with buyer/problem/offer/channel/source refs/validation test/kill criteria | Agent proposals always start as hypothesis; not verified business opportunities |
| Experiment pipeline | Deduplicated proposed experiments linked to opportunities | Starts proposed; owner confirmation changes status to owner_approved, but no experiment execution is provided |
| Owner review and controls | Local API and inline Entrepreneur-chat controls | Explicit confirmation to enable schedule, mark opportunities validated/won or approve experiments; approval does not perform an external action |
| External action boundary | Operator mandate plus existing tool/approval policy | No autonomous spending, ads, outreach, contracts, transfers, publishing, production deployment or third-party contact |
| Business outcome measurement | Cycle report and proposal records | No verified revenue/customer/outcome attribution yet; do not market as a revenue-generating autonomous service |

Focused local verification: 23/23 tests passed across business-operator.test.ts and app.test.ts; root TypeScript typecheck and git diff --check passed. Full monorepo suite/build remain for post-push CI acceptance. AI provider usage cost is not metered and must not be represented as zero.

- Prompt-pack capability verification: 55 persistent skills audited; 55/55 metadata-valid, 324 tool references, zero unresolved tools, zero missing registered spec/dossier files, and 55/55 Codex mirrors byte-identical. Fresh MCP check exposed 23 tools, listed 22 reconstructed records, resolved tested engine references, and kept NovaForge/held regulated records blocked.


## Systems & Cybersecurity specialist acquisition — 2026-12-24

| Capability | Evidence | Status / gap |
|---|---|---|
| Systems/network knowledge | `docs/systems-cybersecurity/KNOWLEDGE-SOURCES.md` and installed specialist skill | Initial derived knowledge pack installed; depth and current-source ingestion remain ongoing |
| Specialist skills | Five skills in `~/.mycomind/workspace/agent/skills/` with mirrors in `~/.agents/skills/` | Installed; all 60 persistent skills metadata-valid, 365 tool references, zero unresolved |
| Native local filesystem | `project-mcp-gateway.ts`, `local-filesystem.ts` | Available only inside owner-approved roots; writes require read-write grants; no delete |
| Native controlled browser | `project-mcp-gateway.ts` | Navigate/inspect/link-follow/fill/safe-key/screenshot; private LAN blocked and form submission blocked |
| Host terminal/process control | No general native MCP terminal/process tool found | Missing; project-scoped coding execution is not unrestricted host control |
| Network diagnostics/scanning | `/usr/sbin/tcpdump` present on host but not exposed; Nmap and other scanner binaries not found on PATH | Not integrated or certified; no scan executed |
| Defensive monitoring/forensics | No certified EDR/SIEM/sandbox/forensic acquisition adapter found | Missing; source and architecture review required |
| Active assessment | Skill contains rules-of-engagement requirements | Knowledge only; runtime scope enforcement and test tooling not yet implemented |

The acquisition register and source list are in `docs/systems-cybersecurity/`. The five skills are derived reference procedures, not proof that third-party tools are installed or that live assessments can be executed.


### Local security tool acquisition — 2026-12-24

- Gitleaks 8.30.1 and Trivy 0.77.0 are installed under `~/.mycomind/tools/bin`; official release checksums verified and license files preserved.
- Gitleaks redacted working-tree scan: four candidates (three tracked test fixtures, one ignored local SearXNG config); manual triage pending.
- Trivy offline misconfiguration/secret scan: zero secret findings; two Dockerfile findings (LOW missing healthcheck in optional service; HIGH root user in preserved third-party runtime). Vulnerability scanning was not run.
- Neither binary is yet exposed as a native MycoMind tool; the agent cannot invoke them until a narrow approved-root adapter is implemented.


## Capability execution reliability update — 2026-12-25

- The shared context assembler now injects a high-priority execution contract into both ordinary conversations and project runs. It directs the coordinator to discover the smallest suitable capability set, inspect relevant skills and live schemas, invoke tools using exact schemas, inspect returned results, recover from failed steps and verify observable outcomes independently.
- Persistent skill retrieval now considers frontmatter metadata, title, Purpose and Operating workflow content instead of relying only on the directory slug and short description. Matching uses token boundaries to avoid false positives such as matching ble inside embedded; loaded skill files are opened with O_NOFOLLOW and bounded to 32,000 characters.
- Capability Exchange search now uses deterministic relevance ranking with exact-name weighting and partial natural-language matches. It avoids treating short tokens as arbitrary substrings.
- Focused verification: npx vitest run apps/server/src/agent-context.test.ts apps/server/src/agent-workspace.test.ts apps/server/src/providers/capability-exchange.test.ts --maxWorkers=1 — 3 files passed, 34/34 tests passed.
- This is not live end-to-end proof that every provider obeys the contract or that every connected MCP action succeeds. Live provider/tool journeys, specialist delegation and task-specific acceptance contracts remain required.


## 2026-12-26 — Master directive Phase 1 operational audit checkpoint

This checkpoint supersedes older skill counts and records fresh local evidence. It is an operational snapshot, not a claim that every capability or user-facing workflow is certified.

### Evidence-backed capability matrix

| Capability family | Current implementation and execution path | Current verified state | Remaining gap / boundary |
|---|---|---|---|
| Capability discovery | `providers/capability-exchange.ts` describes local library entries, prompt packs, agent roles, persistent/built-in skills, live MCP tools and verified learnings. `providers/project-mcp-gateway.ts` exposes unified capability search and live tool-schema search. | Compatibility validator: 34 package manifests, 90 dependency ranges, 5 workspace edges, 53 export targets, 0 issues. | Registry is a discovery/metadata layer, not authoritative proof that every package, provider or tool is currently runnable. |
| Persistent skills | Owner-local skill root: `~/.mycomind/workspace/agent/skills`; task-context loader and capability search retrieve relevant procedures. | Skills-only audit: 60 skill files, 60 metadata-valid, 394 tool references, 0 unresolved references, 0 structural/source-reference issues. | Metadata validity and resolvable tool names do not certify every workflow or its external source material. Older 55-skill documentation count is superseded by this scan. |
| Original tool catalog | Isolated Python worker behind `providers/original-tools-mcp.ts`; imported original Manus runtime. | Acceptance T01: 149 schemas across 29 categories; risk distribution 68 low / 63 medium / 18 high. T02 verified `current_time`, `find_files`, and `grep` against a disposable workspace. T03 verified `append_file` in the disposable workspace under the current owner-configured connected-tool execution policy. | Three representative calls do not certify all 149 tools, credentials, external services or side effects. GitHub tools still require authentication. |
| Python worker environment | `config/paths.ts` and `providers/python-runtime.ts` resolve explicit `MYCOMIND_PYTHON`/`PYTHON`, then the dedicated `~/.mycomind-python` environment, then the repository `.venv`, then system `python3`. `scripts/dev-local.sh` follows the same local fallback. | Initial acceptance exposed a real interpreter mismatch: system `python3` lacked `requests` although the repository `.venv` contained it. After correction, original-tool acceptance passed; resolver tests passed 6/6; root typecheck passed. | A clean machine without either prepared environment still needs dependency provisioning from `third_party/mycomind-manus-runtime/requirements-ci.txt`. |
| Agent orchestration | `chat-agent.ts`, `agent-runtime.ts`, `agent-team-bridge.ts`, Python roster/planner, provider adapters, task-aware profiles and lifecycle telemetry. | Routing, context assembly, role/profile materialization and lifecycle mapping have focused automated coverage in the repository. | Live provider child-agent spawn/completion, cancellation and independent reviewer execution remain unverified end-to-end. |
| Persistent memory and continuity | SQLite/FTS durable memories, scoped project/conversation/agent context, task handoffs, checkpoints, restart recovery, heartbeat and run telemetry. | Existing focused tests cover memory scope, task handoff transitions and recovery paths. | Associative/temporal retrieval, consolidation, contradiction resolution and a general durable worker queue are not yet fully implemented/certified. |
| Native filesystem | `providers/local-filesystem.ts` and project gateway expose owner-approved roots, list/read/create/edit/move/search/copy and bounded binary operations with path/symlink protections. | Existing focused tests cover approved roots, path containment, symlink handling and bounded operations. | No unrestricted disk access; delete is deliberately unavailable. Native process/terminal lifecycle and broad graphical application control remain separate MycoCommander gaps. |
| Embedded browser | `providers/embedded-browser.ts` uses Playwright with installed Chrome/Chromium; project gateway exposes browser operations; `BrowserWorkspace.tsx` provides the UI. | Runtime code provides tab management, navigation, inspection, page actions and screenshots with private-network/SSRF checks. | Agent interaction is intentionally restricted: ordinary links may be followed, but buttons/forms cannot be submitted and credential/payment fields cannot be filled. Full visible browser journey and user takeover still need certification. |
| Conversation UI | `apps/web/src/ui/App.tsx` owns conversation rendering, persistent composer, send/cancel, activity stream, provider selection and workspace routing. | Source confirms a conversation-first composer, streaming/activity components, contextual workspace sidecar and integrated Browser/Book/Media/Marketing/Soundscape surfaces. | Source inspection is not visual/browser certification. Message editing/regeneration, conversation search and premium UX parity need separate acceptance checks. |
| Adaptive workspaces | `AdaptiveWorkspace.tsx` and contextual routing in `App.tsx`; Book, Browser, Media, Marketing and Soundscape workspace components exist. | Implemented components and contextual open/close hooks are present. | Verify each real user workflow, live preview, persistence and workspace switching; image/video surfaces are not automatically full production editors. |
| Providers and integrations | Codex, Antigravity, Gemini CLI, Ollama, Cloudflare Workers AI and MCP/plugin adapters are present. | Provider routing and health-check modules have automated tests. | CLI presence/configuration does not prove sign-in, quota, streaming, tool invocation or live failover. |
| Document/media/domain engines | Package families include PDF/document intelligence/security/packet, media download, book studio, evidence/legal/geospatial, workflow, search and other specialist engines. | Package compatibility graph is valid; focused domain tests are recorded in the historical audit entries above. | This checkpoint did not execute every package test or certify every end-to-end document/media/domain workflow. |

### Fresh verification results

- `npm run typecheck -- --pretty false` — passed after the Python interpreter resolution change.
- `npx vitest run apps/server/src/providers/python-runtime.test.ts` — 6/6 passed.
- `npm run test:acceptance:tools` — passed: 149 schemas / 29 categories; three representative runtime operations verified in a disposable workspace.
- `npm run validate:capabilities` — passed: 34 packages, 90 dependency ranges, 5 workspace edges, 53 export targets, 0 issues.
- `MYCOMIND_VERIFY_SKILLS_ONLY=1 node scripts/verify-capability-execution.mjs` — passed: 60/60 metadata-valid skills, 394 references, 0 unresolved.
- `git diff --check` — passed at this checkpoint.
- `npm test` — passed: 64 test files / 308 tests.
- `npm run build` — passed: shared UI, legal-evidence and newsletter packages, root TypeScript typecheck, and Vite production build (3,784 modules). Vite reports a non-fatal large-chunk warning for the PDF/Book Studio bundles; performance optimization is carried into Phase 11.

### Phase 1 outcome and follow-on implementation work

The audit phase is complete: the current inventory, execution paths, verified evidence and unverified boundaries are documented above. The following are implementation/certification priorities for later phases, not reasons to mislabel the audit itself as incomplete:

- Reconcile all 34 package families and the full 149-tool catalog into a live health view that distinguishes metadata, availability, credentials, permissions and successful invocation.
- Certify real provider delegation and provider health using configured live providers, without assuming credentials or quota.
- Exercise the embedded browser through the actual UI, including allowed navigation, inspection, screenshots, blocked actions and user takeover.
- Certify native filesystem, process and local development workflows across approved roots.
- Verify long-running task pause/resume after an actual server restart and real user-facing progress updates.
- Run remaining package-specific suites in a bounded, non-duplicated verification pass.


## 2026-12-26 — Phase 2 unified capability intelligence

### Operational profiles and health reporting

- Extended capability descriptors with a structured operational profile: availability, when-to-use guidance, invocation method and target, schema/required-input status, output-schema status, risk classification, permission scope/policy, compatible skills and engines, alternatives assessment, verification criteria/status, and cost/resource/latency classification.
- Kept unknown information explicit. Package/skill/role metadata is `metadata_only`; a live MCP `tools/list` result is `schema_observed`, not invocation-verified; historical verified runs are `historical_reference`, not current availability.
- Engine package manifests now contribute package names and entry points. Missing/invalid/unsupported engine manifests are marked `blocked`; internal dependency names are resolved against the engine registry. References to blocked engines are distinguished from truly unresolved references.
- Explicit skill-to-engine and skill-to-tool references are linked in both directions. No compatibility is invented when the skill or engine does not declare it.
- Added `mycomind_capability_health` to the shared local MCP gateway. It reports totals by capability kind, availability and risk, schema-observed vs metadata-only vs blocked vs historical references, and unavailable sources/servers. It is read-only and does not invoke capabilities.
- Persistent-skill, agent-role and verified-learning lookup failures are now surfaced as unavailable sources rather than silently appearing as empty catalogs. Failed role-registry lookups can retry on a later health check.
- Updated the agent execution contract: broad assignments or uncertain availability should check the health snapshot once, then search only for the smallest relevant capability set.

### Phase 2 verification

- Capability exchange and agent-context tests: 25/25 passed.
- Shared plugin/gateway integration suite: 6/6 passed, including real MCP calls to `mycomind_capability_health` and `mycomind_capability_search`, validating live health counts and structured `whenToUse`/invocation profiles.
- Root TypeScript typecheck passed.
- `git diff --check` passed.

### Known boundaries

- External tool risk is a conservative name/description classification; it is not a proof of the external service's behavior. Current connected-plugin execution follows the owner's configured auto-execution policy, with per-agent allowlists and tool-specific local controls still enforced.
- Tool schemas do not describe output shapes for many MCP servers, so outputs remain explicitly undocumented until observed and verified.
- Alternative execution paths and measured latency/cost are not fabricated. They remain `not_assessed`/`unknown` until execution telemetry or a verified fallback exists.
- `schema_observed` still requires a successful invocation and independent output verification before a capability can be considered operational.


## 2026-12-26 — Phase 3 intelligent execution optimization

- Task-aware coordinator profiles now expose `modelSelection` and support owner-configured `MYCOMIND_ECONOMICAL_MODEL` for simple work and routine specialists, plus `MYCOMIND_QUALITY_MODEL` for deep research. Explicit agent-profile models and `MYCOMIND_AGENT_MODEL` remain authoritative; `MYCOMIND_SUBAGENT_MODEL` overrides specialist tiers. No provider prices or model IDs are guessed. Full precedence is documented in `docs/AGENT-MODEL-ROUTING.md`.
- The Python roster/planner now runs for all non-trivial provider tasks. Codex runs may safely materialize owner-defined profiles; other providers receive a provider-neutral workstream plan without writing `.codex` files and are instructed to delegate only when their actual runtime supports it, otherwise sequence workstreams and never claim an unperformed spawn.
- Agent-team Python execution now uses the shared interpreter resolver rather than a hidden `python3` default. Removed a duplicate TOML `developer_instructions` key from generated specialist profiles.
- Provider failover now recognizes transient network, connection, timeout and HTTP 502/503/504 failures in addition to quota/authentication failures. Transient failures receive a bounded 45-second cooldown. Existing partial-mutation protection remains: once a provider may have changed project files, MycoMind stops rather than starting a potentially conflicting provider.
- Model choice remains owner-controlled; when no economy/quality aliases are configured, the existing default model is retained. This is intentional until a provider-supported model catalog and user settings are available.

### Phase 3 verification

- Agent runtime, provider health, Codex specialist model, and agent-team bridge tests: 23/23 passed.
- Root TypeScript typecheck passed.
- Plan-only delegation test confirms non-Codex planning does not configure Codex or materialize Codex files.
- Provider cooldown tests confirm transient failures use a 45-second cooldown; existing quota/auth behavior remains covered.

### Phase 3 boundaries carried forward

- Native multi-agent spawning is currently verified only for Codex. Other providers receive the same decomposition plan but do not have a first-party specialist spawn runtime yet.
- Model economy tiers require valid owner-configured aliases; automatic price discovery and provider-specific supported-model catalogs are not yet present.
- Reusable workflow learning and tool-level performance/cost telemetry remain follow-on optimization work.


## 2026-12-26 — Phase 4 native MycoCommander process control (initial implementation)

- Added first-party `mycomind_local_process_start`, `status`, `list`, and `stop` tools to the shared local MCP gateway, available across workspace contexts. The tools are discoverable through Capability Exchange.
- Added a Node `spawn`-based command runner with `shell:false`, executable allowlisting, argument arrays, approved read-write root checks, canonical working-directory checks, script-path checks for Node/Python, `npm run` validation against `package.json`, and Git directory-override blocking.
- Added risk classification: low/medium commands may run inside an owner-approved read-write root; destructive, publication, system-changing and external-network commands create an exact-command approval. Approval execution and cancellation use the existing MycoMind approval manager and API route.
- Process sessions, arguments, root, working directory, risk, PID, timestamps, bounded output and exit status are persisted in SQLite. The agent can inspect recent output, list sessions and stop running processes.
- Added `AGENTS.md` guidance so new agents know to use native process tools rather than Desktop Commander for core work.
- Verification: local process manager + approval manager tests 9/9; root TypeScript typecheck passed.

### Phase 4 safety and recovery boundaries

- Shell interpreters and inline Node/Python execution are blocked. Executable catalog is explicit; npm scripts must exist in the current `package.json`; process working directories and file-operation paths must remain within an approved read-write root.
- High-risk commands are not started until the owner approves the exact command. Approval execution revalidates the root and command before spawning.
- The runner is not an OS sandbox: child processes inherit the local user's permissions. The tool description and `AGENTS.md` state this explicitly.
- At this earlier checkpoint, process metadata/output persisted but a child process was not yet guaranteed to survive/recover across a MycoMind server restart. The later detached-supervisor section below supersedes that limitation for supervised native commands. Durable resumable agent/background jobs remain separate Phase 6 work.
- The embedded browser and scoped native filesystem are existing foundations. macOS app launching is now supported through a restricted `open -a` allowlist; native graphical interaction with arbitrary desktop applications is still not certified.


## 2026-12-26 — Phase 5 workforce runtime and skill-context hardening

- Verified implementation paths: Codex enables native `multi_agent_v2`, configures `agents.max_concurrent_threads_per_session`, selects a task-aware subagent model/reasoning profile, and enforces a hard total specialist assignment budget through runtime event tracking. The task planner selects owner-defined role profiles and creates bounded workstreams. Agent activity events flow to conversation activity and persisted run/specialist metrics.
- Added read-only Codex specialist mode: `sandboxMode: read-only`, no MCP servers, and explicit no-write instructions. This provides a safer runtime for independent reviewers.
- Fixed a live-discovered skill-context failure. Codex previously auto-discovered 100+ global skill folders and exceeded its 10k skill context budget. Each run now receives a private filtered Codex home with up to eight task-relevant skills selected by exact token overlap. Authentication and session continuity are preserved; global MCP/plugin config is sanitized from the temporary view; the user's real Codex/Agents directories are untouched. MycoMind's own relevant skill context remains injected separately.
- Verification: filtered-home and Codex adapter tests 7/7 passed; root TypeScript typecheck passed. The live specialist smoke test no longer hit the skill-context budget error, but Codex then returned its account usage-limit response and retry time (Dec 31, 2026, 2:28 PM) before a specialist could be spawned. The existing provider-health classifier and retry-time parser recognize this quota response.

### Phase 5 certification status and boundaries

- Codex native specialist delegation is implemented with total and concurrent budgets, role guidance, activity reporting, and a read-only reviewer mode. A live end-to-end specialist spawn remains unverified because the Codex provider refused the smoke test due to its current usage limit; do not claim live certification until it is rerun after the provider reset or through another already-authorized provider.
- Non-Codex providers currently receive provider-neutral workstream plans and execute sequentially unless their own runtime supports delegation. A cross-provider specialist worker pool is not yet implemented.
- Specialist file ownership is guided by one-writer-per-file instructions; hard file-level locking is not yet implemented.


## 2026-12-26 — Phase 6 conversation task restart recovery (initial implementation)

- Added `recoverInterruptedConversationAgents()` and wired it into server startup after interrupted task handoffs are recovered. It finds substantial conversation `agent_runs` left in `running` state by a server restart, preserves the original task handoff, marks the old run interrupted/failed, and launches a replacement run from the original objective and last durable checkpoint.
- The recovery path avoids short chat/greeting runs, active in-process conversations, superseded user requests, and conversations with pending owner approvals. It preserves the original provider/model preference and relies on normal provider failover and approval gates. The replacement assistant response is saved to the conversation when complete.
- Verification: chat/run-routing and continuity-memory suites 18/18 passed, including a simulated restart where a substantial task resumed and delivered an assistant response.

### Phase 6 remaining work

- Conversation-agent and project-run execution now both recover after a backend restart. Project runs resume from the prior durable handoff only when they are real Codex-mode runs, no older than seven days, below two prior restart recoveries, and not waiting for owner approval. The old run stores the replacement run ID in a `run.recovery` event.
- Project-run events are durable in SQLite and can be replayed. Conversation activity events are still process-local; a replacement conversation run creates a fresh progress stream rather than replaying the complete pre-restart event history.
- A distinct pause control, redirect control, and user-visible task queue/history still need implementation. Existing cancellation and durable task handoffs remain available.
- Multi-hour task budgets and worker lifecycle/health monitoring still need end-to-end validation.


## 2026-12-26 — Phase 7 conversation clutter reduction

- Generic specialist/agent activity no longer forces the adaptive workspace sidecar open. The sidecar opens for explicit studio intent or actual project command/file activity, and the owner can open/close it from the top bar.
- Live tool activity is now collapsed by default in the conversation, with an update count and the existing compact working indicator.
- Verification: root TypeScript typecheck passed.

### Phase 7 remaining work

- The chat transcript still renders message bodies as plain text rather than rich Markdown. Assistant answers are delivered after completion rather than token-streamed.
- Voice input, file attachments, message editing/regeneration, conversation search, richer inline media/code-diff previews and contextual suggestion chips remain incomplete.


## 2026-12-26 — Phase 7 rich conversation rendering and input

- Added a reusable lazy-loaded Markdown renderer using `react-markdown` and `remark-gfm`: headings, lists, tables, blockquotes, inline/code blocks, safe external links, inline images, and HTTP(S) MP4/WebM/MOV previews. Raw HTML remains disabled.
- Added incremental assistant answer snapshots for Codex `item.updated` events in `partial_answer`/`final_answer` phases. These are surfaced through the conversation activity SSE stream and rendered as a live assistant response; commentary events are explicitly excluded.
- Added optional browser Web Speech input with microphone start/stop controls. The UI explicitly warns that the browser's speech service may process audio outside MycoMind; this is not represented as local-only.
- Kept Markdown out of the initial chat shell through lazy loading. Latest Vite build: main app chunk 491.56 kB, Markdown chunk 169.11 kB; Book Studio 653.97 kB and PDF 501.34 kB still trigger chunk-size warnings.
- Verification: Markdown tests 2/2; Codex adapter tests 6/6; root TypeScript typecheck passed; Vite production build passed; `npm audit --omit=dev` reports zero production vulnerabilities. Full development audit still reports two high-severity findings through `jsdom`/`parse5`; remediation requires a major jsdom upgrade and is deferred pending compatibility regression testing.

### Phase 7 remaining work

- Antigravity's current CLI protocol still returns the assistant response only at completion, so incremental answer streaming is currently Codex-protocol dependent.
- Message editing/regeneration, conversation search, attachments, voice output, richer document previews, code-diff review, and contextual suggestion chips remain incomplete.


## 2026-12-26 — Full-text conversation history search

- Added a debounced Search conversations workspace reachable from the sidebar. Search covers both conversation titles and saved user/assistant message content, returns one ranked snippet per conversation, and opens the selected conversation directly.
- Backend query is parameterized, bounded to 30 results, and limited to the local conversation database.
- Verification: chat/run-routing suite 11/11; ConversationSearch component tests 2/2; TypeScript typecheck passed; Vite production build passed. Main application bundle is 493.84 kB; Markdown remains a separate lazy chunk. Book Studio/PDF chunks still exceed the 500 kB warning threshold.

### Phase 7 remaining work

- Message editing/regeneration, attachments, voice output, contextual suggestions, richer document previews and code-diff review remain incomplete.
- Incremental assistant text remains Codex-protocol dependent; Antigravity currently returns final answer only.


## 2026-12-26 — Phase 8 memory isolation audit and correction

### Verified native memory architecture

- Durable memories live in local SQLite with scope (`global`, `project`, `conversation`, `agent`), memory type, confidence, provenance/source reference, timestamps and supersession. Confirmed global owner preferences are injected across conversations; project/conversation/agent records remain scoped. Retrieval uses FTS5 with BM25 ranking and bounded context.
- Task handoffs persist objective, current state, completed work, blockers, evidence, next action, source run, specialist assignments and resume lineage. These survive backend restarts.
- Cognitive memory stores typed nodes (goals, claims, hypotheses, plans, evidence, tools, skills, outcomes, concepts and observations) plus explicit relations and provenance. Retrieval is FTS5 and respects global/current-project/current-conversation scope.
- Project runs save verified checkpoints, capability learning, cognitive evidence/outcome links and world-model outcomes only after independent verification. Failed/unverified runs save unverified checkpoints and durable task-handoff blockers. Conversation-agent responses are explicitly saved as unverified checkpoints.
- Capability learning stores reusable patterns only after independent checks pass.

### Isolation defect fixed

- `searchCapabilityLearnings()` previously searched the latest 300 verified learnings across every project, and those results were injected into project runs and general capability search. That could disclose project-specific task summaries and file paths across project boundaries.
- Retrieval now requires a project ID and queries only that project's verified learnings. Project runs and project MCP search pass the active project ID. General conversation and global prompt-pack search with no project context receive no project-specific learnings. The prompt-pack capability-search tool accepts an optional `projectId` for explicitly scoped retrieval.
- Verification: capability-learning suite 4/4; chat/run-routing suite 11/11; root TypeScript typecheck passed.

### Remaining memory limitations

- Durable and cognitive recall are lexical/FTS5, not embedding-based semantic retrieval. No vector index or local embedding pipeline is currently operational.
- Failure evidence and next actions persist in task handoffs/run events, but there is not yet a dedicated cross-run, project-scoped failure-pattern/recovery-strategy library.
- Successful capability learning is recorded only for verified project runs; conversation answers remain unverified checkpoints unless separately reviewed.


## 2026-12-26 — Full regression suite recovery

- Updated server-startup mocks and recovery assertions for the new automatic project/conversation resume behavior. `recoverInterruptedRuns()` retains its compatibility contract of returning the number of interrupted runs processed, while emitting the replacement run ID for recovered runs.
- Updated the provider-router test to assert the current, more informative unavailable-provider message.
- Full repository test suite: **68 test files, 334 tests passed**.


## 2026-12-26 — Phase 9 regression and acceptance checkpoint

- Full automated suite: 68/68 test files and 334/334 tests passed.
- Original tool acceptance: verified 149 original tool schemas across 29 categories (68 low, 63 medium, 18 high); directly executed `current_time`, `find_files`, `grep`, and `append_file`, independently checked outputs, and verified medium-risk explicit-request auto-approval. Library acceptance verified search/inspect/read/stage, license/source notices, traversal rejection and idempotent staging; catalog contained 119 items and staged 94 UI files.
- Component acceptance: six Prompt Pack/document/media/book packages discoverable; staged-package React app typecheck and production build passed; Chrome rendered library Button/Card/StatCard/StepProgress and EvidenceExhibitCard/EvidenceTimeline; click state changed twice with no runtime errors or desktop/mobile overflow.
- Both acceptance scripts exited 0.

### Certification still outstanding

- These acceptance checks do not yet certify the complete user-facing browser-control workflow, all media pipelines, full specialist collaboration under real providers, long-duration task execution, or all deployment preparation paths. Provider quota/authentication limits currently prevent a full live multi-provider exercise.


## 2026-12-26 — Full skill and package execution inventory

- `scripts/verify-capability-execution.mjs` passed. It found 60 installed skills; all 60 have valid metadata and required sections, 394 MycoMind tool references, zero unresolved tool references, and zero missing source files.
- 34 packages accounted for: 30 package-level test suites passed; Book Studio and Media Download Engine are covered by root tests; Platform Foundations is a documented umbrella bundle; Shared is type-contract-only and covered by root TypeScript typecheck. Zero failed packages and zero unverified packages.
- Workflow Engine: 311 tests, 309 passed, 2 skipped, 0 failed.
- This audit validates skill/package metadata and test coverage; it does not claim every external provider or all real-world workflows are live.


## 2026-12-26 — Real Chrome embedded-browser acceptance

- Added `npm run test:acceptance:browser`, which launches the installed Google Chrome executable through Playwright and exercises the actual embedded-browser runtime.
- Verified external navigation, DOM/title/text/link inspection, screenshot capture (58,994 bytes), CSS-selector click, browser back, two-tab creation, tab switching and tab closure. The browser request router's SSRF/private-network guard remains active.
- Result: passed on local macOS host, exit code 0. The embedded runtime is real Chrome in headless mode rendered through MycoMind's browser workspace; it is not a visible standalone Chrome window. Browser download handling and a user-visible non-headless Chrome session remain separate gaps.


## 2026-12-26 — Live embedded Chrome acceptance

- Verified actual installed Google Chrome through Playwright. Public navigation to `https://example.com/` returned the expected title and DOM text; screenshot capture produced a 58,994-byte JPEG.
- Verified a temporary local form fixture served on loopback: browser opened the exact allowed local origin, inspected its DOM, filled `#name`, clicked `#submit`, and the page updated to `Hello MycoMind`. This confirms actual form interaction rather than only catalog presence.
- Opened a second tab at `https://example.org/`, inspected both tabs, switched back to the local page, closed the second tab, and verified the remaining active tab. Screenshot of the local fixture produced a 13,224-byte JPEG. Browser and fixture were closed after the test.
- One cold/repeated navigation attempt was transiently unsuccessful; a subsequent fresh session succeeded, and the full local interaction/tab sequence passed. Keep cold-start/network reliability as an item for ongoing monitoring.

### Phase 9 certification status

- Passed: unit/regression suite, tool acceptance, component acceptance, skill/package inventory, and live embedded Chrome navigation/inspection/screenshots/form interaction/tab lifecycle.
- Not yet certified end-to-end: real-provider specialist collaboration under available live credentials, hours-long autonomous task execution across an app restart, all media download/edit/preview paths, and deployment preparation. These remain explicitly open rather than inferred from unit tests.


## 2026-12-26 — Historical regression blockers closed

- Full suite includes and passes both Media Studio preview test files and the plugin-manager shared local gateway integration test. The two historical preview expectation failures and shared-access timeout are no longer reproducible.
- No tests were weakened. Live media pipeline and third-party provider certification remain distinct open items.


### 2026-12-26 — Native process safety review

- The native process runner now requires exact owner approval for package downloads/installers and remote Git operations, and passes child processes only a minimal runtime/OS environment rather than the full server environment.
- Each launched process now receives a unique ownership token persisted with its process record. Startup recovery verifies the process group and token before terminating an orphan; legacy/unverifiable PIDs are never signaled. Linked approvals are marked failed when process control is lost.
- Earlier native process-manager checkpoint: 9/9 passed, including detached orphan termination. This is superseded by the 15/15 restart-supervisor verification below. Remaining: host-reboot recovery, processes that escape the supervised group, broad local-app interaction, and OS-level isolation (not claimed).


## 2026-12-26 — MycoCommander browser download acceptance

- Embedded Chrome now accepts download events and exposes `mycomind_browser_download` through the shared MCP gateway. The operation requires an exact owner-approved read-write root and a public HTTP(S) URL (or the exact local origin already opened in the session).
- The browser inspector flags links with a download attribute or recognized file extension; the Browser workspace lets the owner choose the approved destination and start the download.
- Filenames are sanitized; collision-safe atomic linking prevents overwrite. Private-network targets remain blocked. Files larger than 2 GB are rejected from retention after completion; this is not a pre-transfer streaming cap.
- Real-Chrome download integration: 2/2 passed (download, duplicate-name handling, unapproved/read-only root rejection, private-network block, link classification). Shared gateway discovery assertion passed. Root typecheck passed.
- Current full regression: 69/69 test files, 342/342 tests passed. Tool acceptance: 149 schemas / 29 categories. Component acceptance passed staged package typecheck/build and Chrome desktop/mobile interaction. Embedded browser acceptance passed navigation, inspection, screenshot, click/back, tab lifecycle and SSRF guard. Skill/package verifier: 60/60 skills metadata-valid, 394 references resolved, 30 package suites passed, 34 packages accounted for.
- Still not certified: standalone visible Chrome, direct browser handling for streaming/segmented video, full media download/edit workflow, host-reboot recovery, processes that escape the supervised process group, live multi-provider specialist collaboration and OS-level process sandboxing.


## 2026-12-26 — Approval UI end-to-end acceptance

- Added `npm run test:acceptance:approvals`. It boots API and web servers with a fresh temporary `MYCOMIND_HOME`, creates an approved read-write test root and a high-risk cleanup command against one disposable fixture, then drives actual Chrome through Approvals and History while deliberately restarting the API during execution.
- The test asserts the fixture remains before owner approval, the UI exposes the exact approval, the command executes only after the owner clicks `Approve & run once`, the resulting process succeeds with exit code 0, the fixture is removed, and the page reports no runtime errors.
- Verified result across API restart: `status=executed`, `processStatus=succeeded`, `exitCode=0`, `fixtureRemoved=true`, `browserPageErrors=0`. Temporary servers, browser and files are cleaned up after the run.
- This certifies the approval UI to native process execution lifecycle for the tested disposable command. It does not certify broader desktop app automation.


## 2026-12-26 — Durable native-process supervisor

- Native process execution now runs under a detached supervisor process independent of the MycoMind API server. It writes a bounded output log, atomic status record, and startup identity file under the database home; the supervisor retains the timeout while the API is offline.
- On API restart, the process manager verifies supervisor process-group ID, exact `local-process-supervisor.mjs` command path and per-run environment token before reattaching. It restores output/status and resumes polling; cancellation works after reattachment. Original high-risk approval records are finalized after the recovered process completes.
- If the supervisor is gone, MycoMind only signals the command group if its per-run token is verified. Legacy/unverifiable PIDs are never signaled. Completion output is persisted to SQLite and temporary run artifacts are deleted.
- Focused process-manager suite: 15/15 passed, including success/output reattachment, cancellation after reattachment, timeout while the API is offline, and original approval completion after restart. Full regression: 69 files / 346 tests. Root typecheck, tool/component/browser/approval acceptance and production `npm run build` all passed; Vite emitted only the large PDF/BookStudio chunk advisory. Existing orphan cleanup, command restrictions, minimized environment, and HTTP approval lifecycle tests also pass.
- Boundaries: API-server restart recovery is supported while the host remains running; host reboot and children that escape their process group are not covered. No OS-level sandbox is claimed.



## PDF Platform consolidation audit — 2026-12-26

See docs/PDF-PLATFORM-CONSOLIDATION-AUDIT.md for the source-by-source inventory, repository preservation state, licensing decisions, architecture and phased backlog.

- Existing packages/pdf-engine remains the single reusable PDF foundation. It provides PDF.js viewing/annotations/search, pdf-lib page/form/image operations, selectable text extraction and optional browser OCR. It does not yet edit arbitrary existing PDF text or all PDF objects.
- Added the initial MCDF v1 structured model to packages/pdf-engine/src/document-model.ts and exported it from the package. It defines page geometry, text runs, images, paths/shapes, forms, annotations, preserved-object references, semantic structure, source anchors, asset hashes and revision metadata.
- MCDF now includes a ZIP archive, shared PDF import, typed element/page/form editing operations, revision history, undo/redo, transaction batches, stale-snapshot checks and an initial PDF overlay renderer. Unsupported original content remains in the immutable source PDF.
- Book Studio routes PDF import through @mycomind/pdf-engine, stores MCDF archives in a separate IndexedDB object store, and exposes a visible MCDF PDF editor for single-run text edits, undo/redo, preview and export. Its separate Tiptap manuscript model is not yet synchronized bidirectionally with MCDF.
- Current focused verification (2026-12-26): PDF engine 48/48 across eight files; Book Studio MCDF/import tests 8/8 across two files; package typecheck/build and Unified root typecheck passed. Browser E2E and real-document visual comparison remain unverified.
- Existing document-intelligence, document-security, document-packet and nine native document tools remain as previously inventoried. OCR service integration, real redaction, live malware scanning, signatures, PDF/A/PDF-UA and end-to-end browser journeys remain incomplete or unverified.
- AccessForge is MIT-licensed and is a candidate for selective accessibility integration after source/dependency review. RedactDesk has no repository-root LICENSE and is blocked from code reuse until its source license is resolved. The MailMyPDF Platform document-model candidate remains internal-only and pending ownership/licensing review; use as reference only.
- Local repository changes were preserved: Unified has unrelated uncommitted agent/database/Capability Genome work; AccessForge is one commit ahead; the legacy MailMyPDF checkout is 42 ahead / 23 behind. No merge, reset, push, deployment or deletion occurred.


## 2026-12-27 — LangGraph orchestration foundation (initial integration)

- Added LangGraph.js and its SQLite checkpointer. The checkpointer stores per-run graph snapshots in MycoMind's existing SQLite database; it is execution state, not a replacement for native long-term memory.
- Added a reusable StateGraph around the existing conversation-agent execution lifecycle: prepare, execute, check for a final response, and one bounded recovery pass. Existing provider routing/failover, specialist delegation, MCP tools, permissions, approvals, task handoffs and memory remain MycoMind-owned.
- Connected the chat agent to the graph. Existing streaming and provider/tool events continue to flow through the current conversation activity channel.
- Initial focused workflow tests: 4/4 passed, including SQLite persistence across connection close/reopen, bounded recovery, failure handling and run-thread isolation. Root TypeScript typecheck passed.
- Combined workflow/chat-routing/specialist-team regression: 25/25 passed after restoring the legacy `agent.recovery` activity event. The graph preparation node now runs the existing task-specific specialist selection and builds the enriched coordinated prompt. Root TypeScript typecheck and `git diff --check` passed.
- Not yet implemented: LangGraph interrupt integration with owner approvals, safe interrupted-node replay/idempotency, graph-thread restart recovery, graph-stage UI, retention, parallel specialist subgraphs, or independent task-output verification. See `docs/LANGGRAPH-ORCHESTRATION-PLAN.md`.
