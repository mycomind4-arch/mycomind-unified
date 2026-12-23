# MycoMind Unified — Capability Inventory

**Last inspected:** 2026-12-19  
**Scope:** Repository evidence only. A module, role definition, test, or UI surface is not proof of live end-to-end operation.

Status meanings:
- **Implemented (code evidence):** relevant code exists.
- **Partially integrated:** some runtime path is wired, but important behavior or scope is missing.
- **Unverified live:** code/tests exist but real provider/runtime operation has not been certified.
- **Missing:** required capability has not been found in the inspected active path.
- **Legacy/reference:** preserved older implementation; not assumed to be active Unified runtime.

## Agent workforce and orchestration

| Capability | Evidence | Status / gap |
|---|---|---|
| Python specialist roster | `backend/app/agent_team.py` defines Planner, Researcher, Developer, QA, Security, Library Curator and Computer Operator roles | Implemented as role definitions; not a permanent fixed team requirement |
| Adaptive swarm sizing | `backend/app/swarm_orchestrator.py` plus `apps/server/src/agents/agent-runtime.ts` task profiles | Implemented; provider-independent task classes now cap specialist count, concurrency and run duration |
| Native Codex subagents | TypeScript Codex adapter enables features.multi_agent_v2, native concurrency limits and total child-assignment budget checks | Enabled and budget-guarded in run configuration; real specialist spawn/completion remains unverified because the last live attempt hit the account usage limit |
| TypeScript bridge | `apps/server/src/agent-team-bridge.ts` calls the existing Python roster/planner and installs project-local role files | Implemented and covered by a focused test |
| Project-run integration | `apps/server/src/run-manager.ts` invokes `prepareAgentTeam`, records roster/plan events and supplies adaptive instructions to Codex | Partially integrated; real specialist delegation has not been certified end-to-end |
| Specialist activity events | Codex adapter maps sub_agent_activity lifecycle events into agent activity updates | Mapping covered by unit tests; live event behavior remains unverified |
| Ordinary conversation delegation | chat-agent runs Codex in a private conversation workspace and calls prepareAgentTeam | Integrated in code; live native specialist execution remains unverified |
| Task-specific agent creation | Adaptive instructions tell coordinator to create temporary task-specific specialists | Depends on actual native Codex subagent capability; not a MycoMind-owned general agent factory yet |
| Independent QA/security | Role definitions and task-aware review profile exist | Reviewer identity/evidence attribution and separation from implementers still need runtime enforcement |
| Model routing and execution budgets | `apps/server/src/agents/agent-runtime.ts` and Codex adapter | Task-aware model default, bounded concurrency, total specialist assignment caps and hard run timeout implemented; per-agent token/cost metering and least-cost multi-provider selection remain open |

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
| Adaptive Workspace UI | AdaptiveWorkspace receives project-run and ordinary-conversation activity signals from App | Event-driven activation implemented in code; live browser journey and mode correctness still need certification |
| Preview and verification | Run manager, preview manager, verification manager, bounded repair and Git checkpoint code | Implemented for project-run path; verify per workflow |
| Reusable package/library | Component foundry catalog and library MCP tools | Implemented; inspect item/license before staging |
| Minimal chat-first interface | App and Adaptive Workspace work in progress | Preserve current direction; no dashboard expansion |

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
