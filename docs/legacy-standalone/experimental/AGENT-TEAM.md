# MycoMind agent team

## Runtime

MycoMind uses Codex CLI's native multi_agent_v2 subagent runtime. The coordinator remains the primary agent and owns the user request, task boundaries, final response, and quality gate. Custom role files are installed per project in .codex/agents/; the user's existing ~/.codex/config.toml and any project .codex/config.toml are not changed by the role installer.

MycoMind enables multi_agent_v2 for each CLI execution and sets a per-task adaptive concurrency ceiling of 1, 2, 3, 4, or 6 specialist threads. The coordinator can always use fewer or no specialists. Specialist threads use the parent's authenticated model and consume additional model usage. Small changes should remain with the coordinator.

## Build / test / review workflow

See [BUILD-TEST-REVIEW-WORKFLOW.md](BUILD-TEST-REVIEW-WORKFLOW.md) for the required stages and live job phase tracking. The Jobs inspector now displays the current workflow phase and coarse progress.

## Specialist roster

| Role | Responsibility | Default posture |
|---|---|---|
| Planner | Breaks non-trivial requests into outcomes, dependencies, and acceptance checks | Read and plan |
| Researcher | Verifies documentation, APIs, repositories, and technical options | Research only |
| Developer | Implements focused changes in the selected app | Single writer |
| QA Reviewer | Independently checks behavior, tests, accessibility, and regressions | Review only |
| Security Reviewer | Checks trust boundaries, secrets, and unsafe behavior | Review only |
| Library Curator | Finds compatible reusable packages and engines | Inventory and recommend |
| Computer Operator | Uses GhostDesk and Firefox for browser/visual work | Operate isolated desktop |

## Coordination rules

1. For complex work, delegate planning and library discovery first; add research only when it improves the decision.
2. Keep one writer for any overlapping files. Parallelize read-only exploration and review, not conflicting edits.
3. After substantial changes, collect QA and security findings, fix valid issues, and rerun the relevant checks.
4. Use the Computer Operator only when a real browser or desktop adds value.
5. Report which roles actually ran. A configured role is not proof that it was invoked.
6. Avoid spawning agents for trivial edits. Delegation consumes additional model usage.

## Permission and security model

Codex subagents inherit the coordinator's session permissions, model, tools, and MCP connections. Role instructions such as 'do not edit' guide behavior but are not independent security sandboxes. The coordinator's sandbox and approval policy remain the actual enforcement boundary.

GhostDesk is a separate Docker desktop with no host project directory mounted. Its MCP and noVNC ports are loopback-only. The noVNC interface is not password-protected in the current local development posture; do not expose it to LAN or public networks.

## Current limitations

- The specialist roster and project-local role definitions are installed and visible in MycoMind.
- The Codex CLI recognizes the multi_agent_v2 feature override and parses the project configuration successfully.
- A full live delegation run has not yet been verified because the signed-in Codex account reached its usage limit. The next successful model session should verify agent spawning, result collection, and screenshot/image return from GhostDesk.
- The current Computer Operator shares parent permissions; a separate per-agent tool firewall is not implemented.

## Persistent task management

MycoMind now records build requests in a SQLite-backed job manager. See [JOB-MANAGER.md](JOB-MANAGER.md) for job lifecycle, API controls, pause/cancel behavior, checkpoints, and restart recovery. The Jobs inspector displays recent work and exposes cooperative pause/resume and cancellation controls. A process restart marks active jobs interrupted rather than pretending they resumed.

## External-action approval

MycoMind now has a persistent request-level approval gate for recognized publishing, source-control, communications, financial, destructive, and production-infrastructure actions. See [APPROVAL-GATE.md](APPROVAL-GATE.md) for the exact lifecycle and limitations. This is not yet a per-tool firewall for GhostDesk or arbitrary shell/network behavior.


## Adaptive swarm orchestration

MycoMind now computes a conservative task-sizing hint before each Codex run and persists it in the job execution context. The hint chooses a maximum native-subagent concurrency ceiling (1/2/3/4/6) from task complexity and bulk/independent-work signals. It is not an agent-spawn simulation: Codex remains the execution runtime, and the coordinator decides whether to create temporary task-specific specialists, what each specialist receives, and when to parallelize.

The coordinator is instructed to:
- Spawn temporary specialists only for useful, independent work; avoid fixed-role staffing for every task.
- Give each specialist a narrow objective, relevant context, expected artifact, and boundary.
- Keep dependent steps ordered, use one writer for overlapping code areas, and have reviewers work independently after implementation.
- Optimize the critical path and result quality rather than raw agent count.
- Keep each subagent's working context separate and return concise findings/artifacts to the coordinator.

A structured job timeline stores observed agent-related runtime events using allowlisted metadata only; raw prompts, full agent transcripts, and arbitrary tool arguments are not copied into this timeline. Native subagents still inherit the coordinator's permissions and are not separate security sandboxes.

GhostDesk is not the default computer interface. Agents should prefer direct application APIs, project/workspace tools, and isolated browser automation. GhostDesk is reserved for desktop-only interactions that cannot be completed through those methods.


## Live swarm visibility

Each live request now adds a compact, collapsible swarm console beneath the assistant message. It renders the sizing ceiling separately from actual agent counts, then updates specialist names/roles and lifecycle states from Codex collaboration-tool events. Coordinator MCP, workspace command, web-search and file-change events appear as a compact activity feed. The Jobs and Agents panes expose lazily loaded persisted execution timelines.

The current Codex exec JSON stream does not provide a full per-child tool transcript or every child message as separate public events. MycoMind therefore labels coordinator tool activity accurately and does not fabricate per-specialist tool usage. A richer app-server event adapter would be needed for deeper subagent telemetry.


## Swarm simulation mode

The Agents pane includes a clearly labeled simulated swarm pipeline test. It replays Codex-shaped collaboration, MCP-call, and file-change fixtures through the same codex_item_updates mapper used by real Codex events, then sends the resulting events through MycoMind's SSE event channel to the live swarm renderer. If a project is selected, the simulation creates a clearly labeled simulation job and persists event metadata in the normal job timeline. It never starts Codex, tools, browser/desktop sessions, network requests, or project file edits.

This validates event mapping, UI stream consumption, status rendering, and (with a selected project) job-history persistence. It does not validate Codex CLI startup, real subagent spawning, authentication/quota, actual tool execution, or live child-agent handoffs. Those require a separate real-runtime integration test.
