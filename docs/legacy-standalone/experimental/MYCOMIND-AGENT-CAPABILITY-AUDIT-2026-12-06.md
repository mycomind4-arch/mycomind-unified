# MycoMind Deep Architecture & Capability Audit
Date: 2026-12-06
Scope: original main app, experimental workspace, shared library, and selected public agent infrastructure.
Safety/scope: read-only audit. No application source was modified. This report is stored in the experimental workspace only.

## Executive assessment

MycoMind already has a substantial capability base. The main app exposes a 7-role Codex specialist team, a 149-entry Manus-derived tool catalog (123 enabled, 26 blocked), isolated browser and desktop MCP bridges, approval gates, persistent job/event records, project management, library staging, and a large local engine/component library.

The bottleneck is not a lack of tools or another agent framework. It is the absence of one explicit capability/execution layer that makes all of these systems discoverable, consistently permissioned, context-aware, observable, and recoverable.

Current architecture is best described as a Codex-led agent runtime with several adjacent capability systems, not yet a unified agent operating system. The experimental UI is primarily a workspace/navigation redesign over a backend that largely mirrors the original. The library contains useful engines and adapters, but maturity and runtime availability vary widely.

**Recommendation:** keep Codex native multi-agent as the primary reasoning/delegation runtime for now. Build a thin, provider-neutral Capability Fabric around the existing tools and bridges. Do not replace the working runtime with LangGraph, CrewAI, AutoGen, or OpenHands wholesale. Borrow their best patterns and selectively reuse code only after a focused compatibility test.

## 1. Audit coverage and verification

### What was inspected
- Original app: Python/FastAPI server, Codex builder/runtime integration, specialist roles, job and approval managers, tool catalog/manager, Manus MCP bridge, browser MCP bridge, GhostDesk proxy/runtime, custom-tool builder, preview bridge, tests, and live API responses.
- Experimental app: same backend areas, current UI source and recent UI work, tests, live API responses, and differences against the original.
- Library: full file/package census, package catalog and manifests, selected component/adapter/engine READMEs and status records, and prior library audit/addendum.
- Public infrastructure: official LangGraph documentation, OpenHands SDK/architecture, Browser Use project, and A2A protocol/specification.

### Verification run on the Mac
| Check | Original main app | Experimental workspace |
|---|---:|---:|
| pytest | 47 passed, 5 warnings | 51 passed, 5 warnings |
| Ruff | Passed | Passed |
| Python compileall | Passed | Passed |
| JavaScript syntax check | Passed | Passed |
| Live /api/health | HTTP 200 | HTTP 200 |
| Live /api/agents | 7 roles | 7 roles |
| Live /api/tools | 149 catalog entries | 149 catalog entries |
| Live /api/jobs | HTTP 200 | HTTP 200 |
| Live /api/library | HTTP 200 | HTTP 200 |

Warnings are FastAPI on_event lifecycle deprecations and Starlette's httpx TestClient deprecation. These did not fail tests.

### What this does not prove
- No real model-driven end-to-end task was run during this audit.
- No live browser/desktop interaction or actual human approval round-trip was performed in this audit.
- The 47/51 tests are application tests, not a complete integration certification of all 149 tools.
- The 10,554-file library was inventoried and selected packages inspected; every vendored upstream file was not line-by-line audited.
- Library package build/test claims in READMEs and status files are treated as recorded historical evidence unless rerun during this audit.

## 2. Original main app — architecture and findings

### Existing strengths

**Primary runtime and delegation**
- Codex CLI is the main reasoning and coding runtime.
- Native Codex multi-agent delegation is enabled, with concurrency capped at three specialist threads.
- Seven specialist roles are configured: Planner, Researcher, Developer, QA Reviewer, Security Reviewer, Library Curator, and Computer Operator.
- The coordinator instructions describe a sensible plan → library discovery → implementation → browser QA → independent QA → security review → remediation → final verification sequence.
- The original app is a stronger functional baseline than the experimental UI alone suggests.

**Tool and integration surface**
- Live catalog: 149 tools across 29 categories; 123 enabled and 26 blocked.
- Risk distribution: 68 low, 63 medium, 18 high.
- Categories include GitHub, Lab, Browser, Discovery, Devtools, Files, Schedule, Machine, Appbuilder, Jobs, Records, Evolution, Knowledge, Capabilities, Checkpoints, Memory, Permissions, Simulation, Web, Workflows, and others.
- Codex connects to the Manus compatibility MCP server. When GhostDesk is running, it also connects to separate GhostDesk and Playwright browser MCP servers.
- The 26 blocked compatibility tools are deliberately replaced by safer/current paths: arbitrary shell/Python, legacy browser controls, legacy project lifecycle commands, generic HTTP/fetch/research, and legacy task/delegate are blocked.
- Custom tools are restricted to predefined safe operations and JSON schemas; arbitrary code creation is rejected by tests.
- Tool enable/disable preferences and a SQLite execution history exist.

**Computer and browser**
- GhostDesk runs in a Docker container with loopback MCP/desktop ports, resource limits, and a generated private token.
- Playwright browser automation is a separate isolated Chromium environment. GhostDesk desktop interaction and browser interaction are intentionally separate.
- Preview bridge only routes registered project previews and uses a persistent private token.
- Host project editing is handled by Codex workspace tools, not by giving the isolated browser direct access to the host filesystem.

**Safety**
- The app has a request-level approval manager, a tool-gate approval ledger, and separate browser/desktop approval logic.
- Medium/high-risk Manus tools pause for explicit approval; the legacy registry marks tool risk and read-only hints.
- Approval consumption is tied to a project and exact prompt hash in the request-level manager.
- Browser previews redact sensitive values and some content fields.
- Local-only host checking and loopback binding reduce exposure; this is not a substitute for authentication if the app is ever exposed beyond the local machine.

### Important weaknesses / integration gaps

1. **No single capability registry across all execution surfaces.**
   - Manus tools, Codex built-ins, Playwright, GhostDesk, custom tools, project APIs, and library engines are separate surfaces.
   - The UI tool catalog is primarily a view of the Manus registry; it is not a complete map of every action an agent can perform.
   - Tool history is recorded for Manus calls, but there is no unified trace covering every Codex action, browser action, desktop action, approval, artifact, and retry.

2. **Too many tools are presented as a flat list.**
   - 123 enabled tools are a lot for one undifferentiated tool-selection context.
   - Categories exist, but category metadata is not yet a full intent router or a task-aware capability profile.
   - A model can choose from many names, but there is no common planner that first resolves the goal into capability requirements and then activates the smallest suitable set.

3. **Policy is distributed and partly duplicated.**
   - Request-level approval, Manus tool-gate approval, browser approval, GhostDesk approval, Codex sandbox/approval behavior, and legacy permissions are separate mechanisms.
   - Manus bridge approval risk is inferred by parsing risk metadata from a description string, despite the runtime also emitting structured annotations. This is brittle.
   - A unified policy decision should be based on structured metadata and exact invocation arguments, not descriptions or separate hand-maintained name lists.

4. **Agent roles are guidance, not hard isolation.**
   - The specialist TOML files define role behavior, but specialists inherit the parent session's permissions and MCP tools.
   - They are not separate security sandboxes. The code explicitly documents this.
   - The single-writer rule is prompt guidance; it is not a file-lock or branch/worktree enforcement mechanism.

5. **The workflow phases are not independently verified.**
   - Phase progress is inferred from coordinator-emitted text markers.
   - A phase marker is useful UI feedback, but it does not prove that a specialist was actually invoked or that its review was completed.
   - The final report instructions ask the model to be honest, but the event model should record real delegation start/completion and reviewer outputs.

6. **Job persistence is not durable execution/resume yet.**
   - The job manager persists jobs, events, status, pause/cancel flags, and detects jobs left running on restart.
   - On restart, running jobs are marked interrupted; the code asks the user to review a checkpoint before retrying.
   - This is not automatic resume from a precise execution checkpoint. The Codex thread ID and project state are useful continuity anchors, but there is no durable graph/node state that can reliably resume the exact unfinished step.
   - Pause is cooperative and checked between process output reads; it cannot safely interrupt an already-running external tool at an arbitrary point.

7. **Approval waits can stall a tool server.**
   - The Manus bridge waits synchronously, polling for a decision for up to 15 minutes.
   - Browser and desktop bridges also have approval waits.
   - This is understandable for a single task, but it is not an asynchronous suspend/resume protocol and can hold that server's request loop while waiting.

8. **Legacy Manus memory is not the active coordinator's automatic context layer.**
   - The legacy runtime has durable memory, episodic summaries, knowledge search, plans, snapshots, permissions, jobs, scheduling, discovery, and capability staging.
   - MycoMind exposes many of these as tools, but the active Codex prompt does not automatically retrieve and inject relevant memories/knowledge in the same way the old Manus agent did.
   - The bridge context includes a workspace/source marker, but does not consistently pass a unified project/session/job/agent context to every tool.
   - Memory can be used manually by the coordinator; that is not the same as automatic context continuity.

9. **One active Codex thread per project is a limitation.**
   - The current project data model stores one active thread per project, with a reset operation.
   - Recent conversations are effectively project recency, not a true multi-thread conversation history per project.
   - This can become awkward when multiple jobs or independent agent tasks share a project.

10. **The custom tool system is intentionally narrow.**
    - This is a good safety boundary, but it is not yet a complete plugin/capability SDK for registering new providers, engines, or tools with health checks, lifecycle, scopes, and audit hooks.

### Main app conclusion
Keep this app as the current functional/backend baseline. The best improvements are architectural integration and reliability, not replacing the Codex runtime or adding a second competing agent loop.

## 3. Experimental UI — findings

### What is actually different
- The experiment is a distinct working copy at <local-user-home>/MycoMind-Experiments/MyCoMind-Adaptive-Workspace, port 4323. The original remains <legacy Standalone checkout>, port 4321.
- Both apps returned HTTP 200 and the same 149-tool catalog, 7-agent roster, and core API surface during the audit.
- Most backend modules are shared in design and many are identical. The experiment adds voice transcription files/tests and has differences in server.py, mycomind_builder.py, ghostdesk.py, and preview_bridge.py.
- The UI files are substantially different: the experiment contains the newer adaptive workspace, collapsed text-first sidebar, always-visible low-profile composer, recent conversations, and the preview-pane behavior fixes.
- Recent UI smoke checks in the prior work confirmed the black surfaces, navigation scale, sidebar expand/collapse, and explicit-only preview behavior. This audit reran the automated suite and live API checks, not a fresh full browser interaction suite.

### Strengths
- The redesigned workspace provides a better foundation for exposing project context and agent activity without turning every feature into a large button.
- The composer and sidebar are closer to the intended ChatGPT-like interaction model.
- Adaptive workspace layouts give a path to task-specific work surfaces rather than one static screen.
- The experimental backend still exposes the same main tool and agent surfaces, so the UI is not currently a separate weaker tool system.

### Gaps
- The UI redesign does not itself make tool routing, handoffs, memory, or job recovery more intelligent. Those are backend/runtime responsibilities.
- The experimental UI should become a control surface for the capability fabric: show what the agent is doing, which capability it selected, why it selected it, whether approval is needed, what artifact/result came back, and what the next step is.
- Do not merge the experimental shell into the original until the capability and workflow behavior is verified. Continue using the original as a comparison baseline.

### Experimental UI conclusion
Continue the experiment, but avoid adding many new panes or controls before the backend execution model is clearer. The UI should reveal the agent's work naturally, not force the user to manually orchestrate tools.

## 4. Library — inventory and reuse assessment

### Inventory
- Approximately 10,554 files under library/ in the current working copy; approximately 393 MB in the prior inventory.
- 95 package manifests were found in the wider project/library census.
- The library catalog reports 97 catalog entries and 12 top-level families.
- The library contains reusable UI packages, application foundations, workflow/evidence/document engines, adapters, and upstream source projects.
- Existing UI library and selected components are already used by the app; the approval-card custom element is the proven vanilla-shell integration pattern.

### Highest-value existing assets

| Asset | Useful capability | Current maturity / caution | Recommendation |
|---|---|---|---|
| UI Components 0.4.0 | Navigation, CommandPalette, overlays, chat/agent activity, approval cards, document workspace, forms, data tables | React package; compiled dist exists; 29 tests are documented; current shell is vanilla JS | Reuse selected parts via isolated React island or custom elements; do not import React components directly into static JS |
| Component Foundry / ReUI | Advanced filters, data grid, Kanban, calendar, Gantt, tree, sortable, timeline, signature pad | React 19/Tailwind v4 sandbox; full dependency stack; production accessibility review not certified | Select individual components only when a concrete workflow needs them |
| Legal Evidence Components | Provenance, citations, evidence timeline, exhibit cards, claim/evidence matrix, document comparison | Presentation layer only; not a legal reasoning or verification engine | Reuse for evidence-heavy specialist workflows |
| Platform Foundations | Backend, forms, search/knowledge, notifications, observability foundations | Provider-neutral abstractions; production services/adapters must be injected | Strong candidate for a shared capability/runtime foundation after interface review |
| Workflow Engine | Reusable workflow execution | Extraction verification pending; source ownership/licensing review unresolved | Do not wire into production until tests/build/license are rerun |
| Document Platform | PDF/document parsing, packet assembly, document intelligence | Four-package extraction; 170 tests/typecheck/build are recorded as passing; external OCR/layout service not included | Good specialist tool family; clearly mark external runtime dependencies |
| Browser Agent Adapter | Browser Use adapter | 4 tests were against fake Browser Use modules; Browser Use runtime not installed | Keep experimental; do not replace Playwright/GhostDesk yet |
| OpenHands SDK source | Agent/workspace/event/MCP patterns and code-agent infrastructure | Source saved locally; not integrated or certified in this app | Reference architecture and selectively prototype in a separate branch |
| Web Ingestion Adapter | Firecrawl Local adapter | Firecrawl service/binary not installed; upstream is AGPL-3.0 | Optional research capability; licensing and runtime must be explicit |
| Document Intelligence Adapter | Docling integration | Adapter exists; Docling runtime not installed; benchmark pending | Add only after a representative local document benchmark |
| Evidence Graph / Veritio | Evidence provenance and audit graph | Focused tests/build recorded; production storage, concurrency and licensing limits remain | Useful for evidence workflows, not a generic agent router |

### UI component guidance
- The strongest next UI component candidate remains the Command Palette, because it can make navigation/actions discoverable without adding persistent buttons.
- AgentActivity/ChatMessageList patterns can inform the new interface, but should not replace the current SSE transport or chat renderer without a clear need.
- Advanced Filters and Data Grid are useful later for tool inventory, job history, or library management; they are not the missing agent orchestration layer.
- Do not add Tremor, Plate, assistant-ui, or a second component framework simply because they are available. Each adds integration and maintenance cost.

### Library conclusion
The library is valuable, but it is not a uniformly production-ready monolith. Treat every package as a candidate with a status, tests, license, runtime dependencies, and adapter boundary. The library should supply capabilities to the runtime; it should not become a second runtime.

## 5. Public repositories and standards worth using

### 1. LangGraph — orchestration patterns, not an immediate wholesale migration
Official docs: https://langchain-ai.github.io/langgraph/
- Strong patterns: explicit state graph, deterministic steps mixed with model-driven nodes, durable checkpoints, interrupts/human approval, streaming, subgraphs, and resume.
- These patterns directly address MycoMind's job recovery and workflow-state gaps.
- LangGraph does not require LangChain and does not dictate a fixed agent architecture.
- Recommendation: use its design as a reference. First implement a small persistent state machine on the existing SQLite/job layer. Reconsider LangGraph if the workflows become deeply branching, cyclic, and difficult to maintain.

### 2. OpenHands Software Agent SDK — reference for execution/event/workspace boundaries
Repository: https://github.com/OpenHands/software-agent-sdk/
- Strong patterns: conversations, workspaces, typed events, tool registration, MCP integration, REST/WebSocket API, and remote/ephemeral workspaces.
- It is a capable code-agent runtime in its own right and overlaps with Codex's current role.
- Recommendation: reuse architecture ideas and test a narrow adapter in isolation. Do not run OpenHands and Codex as competing primary coding agents in the same project until a deliberate runtime abstraction exists.

### 3. A2A — future protocol for independent agents
Specification: https://github.com/a2aproject/A2A
- A2A provides agent discovery via Agent Cards and task-oriented communication, streaming, asynchronous task updates, and artifact exchange between independent agent systems.
- A2A is complementary to MCP: MCP connects an agent to tools; A2A connects one agent to another.
- Recommendation: do not use A2A for the current in-process Codex specialist delegation. Add it when MycoMind needs to call independently deployed agents or expose its own specialist services to other agent systems.

### 4. Browser Use — alternative browser agent, not an immediate replacement
Repository: https://github.com/browser-use/browser-use
- The local library copy describes a Python/TypeScript browser agent using a persistent REPL and Chrome DevTools Protocol.
- It may help for complex browser tasks that are awkward with explicit Playwright actions.
- Recommendation: benchmark it against the current isolated Playwright bridge on a small set of representative tasks. Preserve the current isolation and approval boundaries; do not give a new browser agent unrestricted local filesystem or network access.

### 5. Agent infrastructure directories
- https://github.com/backblaze-labs/awesome-agent-infrastructure
- https://github.com/erson/awesome-agent-orchestrators
Use these as discovery indexes, not proof of quality or security. Verify upstream license, recent maintenance, dependencies, and runtime behavior before adopting anything.

## 6. Recommended architecture: MycoMind Capability Fabric

The target should be one coordinator with a common way to discover and execute capabilities, not a swarm of unrelated agents.

### A. Capability Registry (single source of truth)
Create one structured manifest for every callable capability, including:
- Stable capability ID and human-readable name
- Domain/category and intent tags
- Description and typed input/output schema
- Adapter/transport: native Codex, MCP, HTTP, local engine, browser, desktop, or library
- Required context: project, workspace, session, job, files, account, browser, etc.
- Risk classification and required approval scope
- Read-only, destructive, idempotent, external-side-effect and network annotations
- Required permissions/scopes and allowed workspace boundaries
- Dependencies, health check, timeout, retry policy and concurrency limit
- Result/artifact types and provenance requirements
- Version, license, enabled state, owner and verification status

This registry should describe every capability, not just Manus tools.

### B. Task-aware Capability Router
For each user request:
1. Parse the outcome and acceptance criteria.
2. Identify the required capability domains (for example: repository inspection + file edits + tests + browser QA).
3. Search the registry for compatible tools.
4. Check capability health, scopes, risk and current context.
5. Select the smallest sufficient tool set.
6. Delegate independent work to specialists only when useful.
7. Keep the same task/project/session identifiers through every handoff.
8. Replan when a tool fails or returns incomplete evidence.

Avoid putting every tool in every specialist's active context. Use task profiles and domain packs. Keep a small always-available core, and activate GitHub, browser, documents, research, scheduling, or other packs as needed. If the Codex/MCP client cannot refresh a dynamic tool list reliably, use explicit domain MCP servers or a small typed discovery/execute gateway rather than pretending a tool is available after it has been hidden.

### C. Unified Tool Adapter interface
Wrap Manus tools, browser, GhostDesk, custom tools, and library engines behind a common execution contract:
- validate input
- attach task context
- authorize before execution
- execute with timeout/cancellation
- normalize errors and outputs
- store redacted audit events
- return typed artifacts and provenance
- expose health and availability

Keep existing MCP servers as adapters. Do not rewrite every tool.

### D. Shared execution context
Every agent and tool call should receive a common context object:
- task_id / job_id
- project_id and workspace path
- conversation/thread/session ID
- parent agent and current role
- trace/correlation ID
- permitted capability scopes
- approval grant/reference
- cancellation signal and deadline
- budget/step limits
- relevant memory references
- artifact references

This is the missing connective tissue for seamless handoffs.

### E. One approval and policy service
Use structured tool metadata and a single policy evaluator. A tool call should have one auditable decision:
- allow
- deny
- ask user
- require stronger confirmation
- not available in this workspace

Approval must bind to the exact capability, normalized arguments, target, project, and intended consequence, with expiry and one-time consumption. Browser and desktop actions should use the same ledger while retaining their own enforcement adapters. A low-risk read must never inherit a broad approval for a later write.

### F. Durable task state and artifacts
Extend the existing job manager rather than creating another job database:
- persist plan steps, current step, inputs, outputs, retries and checkpoint references
- distinguish queued, running, waiting_for_approval, paused, retrying, failed, interrupted and completed
- support safe resume after app/process restart
- persist handoff envelopes and specialist results
- store artifacts (files, screenshots, reports, URLs, test results) with hashes and provenance
- make cancellation cooperative across child agents and tool adapters

A task should resume from the last verified completed step, not simply restart the whole prompt and hope the model reconstructs its progress.

### G. Unified event/trace stream
Every action should emit a common event:
- task accepted / plan created
- specialist delegated / returned
- capability selected / invoked
- approval requested / granted / denied / expired
- tool started / completed / failed / retried
- artifact created / verified
- checkpoint saved / resumed
- QA/security finding
- final result

The UI can then display the true execution timeline rather than inferred progress text alone. Store redacted inputs, policy decisions, duration, status, error class, output references and provenance. Never store secrets or raw sensitive form values in ordinary activity logs.

### H. Memory and knowledge
Separate:
- working state: current task, plan, tool results and artifact refs
- project memory: architecture, conventions, decisions and known issues
- user preferences: persistent standing preferences
- knowledge base: indexed files and research sources
- episodic summaries: completed task outcomes

Retrieve only relevant memory for the current task and record the source of every recalled item. Do not indiscriminately inject the entire memory store into every model call.

## 7. How the agents should hand work to one another

Use a consistent handoff envelope, whether the recipient is a native Codex subagent or a future remote A2A agent:

- Goal: one measurable outcome
- Context: project, branch/workspace, relevant decisions and artifact references
- Inputs: exact files/URLs/data to inspect
- Allowed capabilities: explicit scopes
- Forbidden actions: explicit constraints
- Acceptance criteria: how success is measured
- Output contract: report, patch, files, structured data or evidence
- Deadline/budget: max steps/time/tool calls
- Return state: completed, blocked, needs approval, partial, failed
- Evidence: tests run, screenshots, citations, changed-file list

Suggested roles:
- Coordinator: owns the user outcome and integrates results.
- Planner: plan only; no writes.
- Researcher: read-only source research.
- Builder: one writer for a given file set.
- Browser operator: isolated web/desktop operations.
- QA reviewer: independent read-only verification.
- Security reviewer: independent read-only trust-boundary review.
- Library curator: package/license/compatibility discovery.

Only create parallel tasks when their inputs and output boundaries are independent. Do not have two writers edit the same files. The coordinator should keep control of shared state and merge returned artifacts.

## 8. Priority implementation plan

### P0 — Establish the real capability map
- Export all 149 catalog entries, enabled/blocked state, risk, category, source module and adapter.
- Add all non-Manus capabilities: Codex filesystem/terminal, GhostDesk, Playwright, approvals, jobs, preview, project import, library staging and voice.
- Identify duplicate or overlapping functions and define one canonical capability ID per outcome.
- Add explicit capability verification states: untested, unit-tested, integration-tested, browser-verified, production-certified.

### P1 — Unify context, policy and observability
- Add shared execution context to every adapter.
- Normalize risk and approval metadata; stop parsing risk out of description strings.
- Correlate every event with task/project/session/agent/tool IDs.
- Consolidate approval records and redaction policy.
- Record real specialist delegation events rather than relying only on prompt phase markers.

### P2 — Make tasks recoverable
- Extend job state to persist plan steps, handoffs, checkpoint references, outputs and retry state.
- Add asynchronous waiting-for-approval and resume.
- Make pause/cancel propagate to tools and subagents.
- Support multiple conversations/jobs per project without overwriting one active thread.

### P3 — Add task-aware tool routing
- Build domain capability packs and a router that selects the smallest relevant tool set.
- Keep native Codex delegation as the first execution choice.
- Use MCP for tool adapters; add A2A only for independent remote agents.
- Add a safe tool-call simulator/dry-run for high-impact actions.

### P4 — UI becomes the live control surface
- Show task plan, current phase, active agent, selected capability, tool status, approval request, artifact output and verification result.
- Keep detailed traces collapsible; default UI remains quiet and low-profile.
- Allow users to inspect/approve/reject, pause/resume/cancel, and reopen task artifacts.
- Keep the experimental UI separate until end-to-end flows pass.

### P5 — End-to-end capability test suite
Build automated scenario tests for:
1. Research → source capture → report artifact.
2. GitHub inspect → edit → tests → independent review.
3. Browser navigate → inspect → approval-gated form interaction (test fixture only).
4. File upload → document extraction → evidence summary.
5. Specialist handoff → artifact return → coordinator integration.
6. Approval wait → user decision → resume.
7. Process restart during a job → recover from checkpoint.
8. Tool unavailable/fails → router chooses fallback and records why.
9. Disabled capability → model receives a clear unavailable result and selects safe alternative.
10. Project switch → no cross-project context or file leakage.

## 9. What not to do

- Do not install LangGraph, CrewAI, AutoGen, OpenHands and another agent framework all at once.
- Do not replace Codex native delegation until a measured test shows it is the limiting factor.
- Do not expose all 123 enabled tools to every specialist on every task.
- Do not re-enable legacy shell/browser/project-build tools just to increase the catalog count.
- Do not treat role prompts as security boundaries.
- Do not let a browser agent access the host filesystem or arbitrary private-network destinations.
- Do not promote an engine because its README says tests passed; rerun tests, build, license and runtime checks.
- Do not change the original main app while the experimental interface is being evaluated.

## 10. Final recommendation

The highest-leverage path is:

**Codex native coordinator + specialist roles**
→ **Capability Registry and task-aware router**
→ **Unified policy/approval service**
→ **MCP/native tool adapters with shared execution context**
→ **Durable jobs, checkpoints and artifacts**
→ **Unified event stream**
→ **Experimental UI as the live control surface**

This uses what MycoMind already owns, borrows the strongest ideas from LangGraph and OpenHands, keeps MCP as the tool integration layer, and reserves A2A for future independent agents. It avoids paying the complexity tax of a full framework replacement.

The first implementation should be the capability map and shared execution context—not another UI overhaul or another swarm framework.


## 11. Implementation progress — first Capability Fabric foundation

Implemented in the experimental workspace only (the original app remains untouched):

### Unified capability inventory
- Added `app/capability_registry.py`.
- Added read-only `GET /api/capabilities`.
- Normalizes the 149 Manus catalog tools and adds nine MycoMind core execution surfaces: Codex, Playwright, GhostDesk, projects/workspace, jobs, approvals, library, preview, and local voice transcription.
- Each entry includes a stable ID, domain, adapter, status, risk, description, operation hints, approval expectation, context requirements, and verification label.
- Live experimental endpoint currently reports 159 entries: 129 available, 4 conditional, 26 blocked.
- The endpoint is descriptive only; it does not activate blocked tools or bypass approvals.

### Shared execution identity
- Added `app/execution_context.py` with a versioned context envelope and environment reader.
- Jobs now persist `context_json` with job/task ID, project ID, workspace path, Codex conversation/thread ID, parent/current agent, trace ID, and linked approval ID.
- Existing job databases receive a safe additive migration.
- Context is passed into the Codex run prompt and inherited environment for child MCP adapter processes.
- Tool execution history now stores project/job/trace correlation fields.
- Browser/desktop/Manus tool-gate requests now store project/job/trace/parent-agent metadata.
- Request-level approvals now carry a trace ID and parent-agent metadata; when approved, the resulting job reuses that trace ID and links the approval ID.

### Verification
- Full experimental suite: 57 passed, 5 warnings.
- Ruff: all checks passed.
- Python compileall: passed.
- JavaScript syntax check: passed.
- Git diff whitespace check: passed.
- Experimental live API: health 200, capabilities 200, tools 200, jobs 200.
- Original main app: health 200, tools 200; `/api/capabilities` remains 404, confirming this feature was not added to the original.
- The experimental server was restarted and is running on port 4323 with the new endpoint.

### Remaining work — not yet claimed as complete
- The capability registry is currently a normalized inventory, not yet an intent router. The next step is task-to-capability matching with a safe recommendation/plan mode before any automatic tool selection.
- The shared context currently propagates identity metadata; it is not a permission grant and does not enforce per-specialist scopes. Capability-level authorization remains a separate next step.
- Specialist delegation is still Codex-native; actual child-agent start/return events and artifact handoffs need structured capture.
- Durable job execution still needs persisted step state and a safe restart/resume design. The current job manager continues to mark in-flight jobs interrupted on restart.
- Browser/desktop adapters are conditionally available; no live end-to-end computer task was executed during this implementation.
- No production deployment, remote action, commit, or original-app modification was performed.


### Task-aware capability recommendation added
- Added `app/capability_router.py`, a conservative task-to-capability ranker.
- Added `POST /api/capabilities/recommend` for the experimental app.
- Added an MCP tool, `mycomind_capabilities_recommend`, to the Manus compatibility MCP server. Codex can call it directly during a task.
- Updated the coordinator instructions to consult this recommendation before choosing Manus tools.
- The router ranks only available/conditional capabilities, excludes disabled/blocked tools, returns reasons and matched domains, and explicitly marks itself recommendation-only.
- The router itself is also registered as a first-class capability, bringing the live inventory to 159 entries.
- This is a discovery aid, not an autonomous executor or authorization mechanism. The agent must still inspect the actual tool schema and obey the existing approval gate.
- Added unit tests for routing, blocked-tool exclusion, MCP tool response, and empty-task handling.


Router safety refinement:
- Tokenizes compound capability IDs (for example, `github_create_pull`) into action and target terms.
- Write/side-effect tools are excluded unless the task explicitly names both the action and its target; category similarity alone is not enough.
- Verified on a live mixed GitHub/code/preview task: the recommendation response contained read-oriented GitHub discovery tools and the preview surface, and did not recommend commit/create/delete actions.

Final verification after router safety refinement: 61 tests passed; Ruff, compileall, JavaScript syntax, and diff checks passed.


## Adaptive swarm implementation update

The experimental app now includes swarm_orchestrator.py, which sizes a task's native Codex subagent concurrency ceiling (1, 2, 3, 4, or 6), persists that plan with the job execution context, and supplies a coordinator delegation contract. The coordinator is instructed to create task-specific specialists dynamically, parallelize only independent work, keep context focused, and optimize critical-path duration rather than agent count. POST /api/agents/plan exposes the sizing recommendation for inspection.

Codex's native subagent runtime remains the actual executor; this is not a separate Kimi-equivalent learned PARL controller. The adaptive sizing policy is deterministic and conservative. Structured runtime events persist allowlisted agent metadata without storing raw prompts or transcripts. GhostDesk is explicitly last-resort; direct APIs/workspace tools and isolated Playwright take precedence.
