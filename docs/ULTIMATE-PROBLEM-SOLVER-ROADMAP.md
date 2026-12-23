# MycoMind Ultimate Problem Solver — Operating Mandate & Roadmap

**Status:** Living engineering directive
**Last audited:** 2026-12-23
**Repository:** MyCoMind-Unified
**Branch:** main

This document is the persistent source of truth for the capabilities MycoMind is intended to develop, what already exists, what remains incomplete, and how future audits and implementation work must be conducted.

## 1. North-star objective

Build MycoMind into a dependable, adaptable problem-solving agent platform that can take an unfamiliar problem from understanding through verified resolution.

MycoMind should be able to:
- Understand the user's actual goal, constraints, context, and definition of success.
- Recognize when a problem crosses disciplines and combine methods from different fields.
- Decompose large or ambiguous problems into manageable work, identify unknowns, and form testable hypotheses.
- Search and evaluate all relevant resources it is authorized and technically able to use: its own engines, local files, project history, installed skills, component libraries, MCP tools, approved providers, browsers, APIs, and carefully evaluated external repositories.
- Select or assemble the right specialist agents, skills, tools, and workflows dynamically rather than forcing the user to choose them.
- Think creatively when the obvious approach fails: reframe the problem, test alternative hypotheses, transfer methods from adjacent disciplines, build small experiments, and compare unconventional but responsible approaches.
- Execute multi-step work, monitor progress, recover from failures, and request owner input only when a real permission, ambiguity, risk, or decision boundary requires it.
- Independently verify important results using evidence separate from the executing agent's self-report.
- Explain what was achieved, what was not achieved, confidence, limitations, and any remaining work.
- Preserve useful, provenance-aware learnings so future work becomes more capable without treating guesses or failures as facts.

"Ultimate problem solver" is an engineering ambition, not a claim of omniscience or guaranteed success. MycoMind must be candid about uncertainty, capability gaps, unavailable resources, and failed verification.

## 2. Non-negotiable operating principles

1. **Local-first and independent core.** MycoMind owns its core runtime, memory, orchestration, filesystem/workspace access, approvals, task continuity, and verification. External products are optional extensions, not required dependencies.
2. **Conversation-first experience.** The user states the outcome; MycoMind selects and coordinates capabilities. Keep the interface minimal and reveal workspaces only when useful. Do not solve capability gaps by adding unnecessary dashboards or panels.
3. **Discover before building.** Inspect the existing repository, engines, component library, skills, and connected tools before creating or acquiring an equivalent.
4. **Use the best available resource, not the newest framework.** Prefer proven, maintained, compatible components. Acquire narrowly, pin provenance, preserve licenses, and avoid duplicate infrastructure.
5. **Dynamic specialist workforce.** Use one accountable coordinator and task-specific specialists when useful. Parallelize independent tasks; use one writer for overlapping changes; apply independent review where proportionate.
6. **Creative, evidence-led reasoning.** When blocked, try alternate approaches and cross-disciplinary techniques. Distinguish evidence, assumptions, hypotheses, and speculation. Never invent tool results or citations.
7. **Controlled autonomy.** Preserve owner approvals, filesystem boundaries, credential isolation, sandboxing, risk controls, task budgets, and provider-specific restrictions. Never bypass safeguards to appear more autonomous.
8. **Verification is mandatory.** A successful process exit, agent assertion, screenshot, or build alone is not proof that the requested outcome works. Define acceptance criteria and test the real user-facing behavior.
9. **Learn only from verified outcomes.** Record provenance, reusable steps, test evidence, limitations, and version information. Failed or unverified runs must not become trusted skills.
10. **No unnecessary cost.** Prefer local/free options where practical. Show costs and obtain approval before introducing paid services or usage.
11. **Preserve the user's work.** Inspect Git state before editing. Never discard uncommitted changes, rewrite history, or push/deploy without explicit authorization.
12. **Truthful status.** Mark a capability complete only after implementation and independent verification. Use labels such as implemented, integrated, partially verified, blocked, and not started.

## 3. Current capability baseline (2026-12-23)

The following is a repository-level inventory, not a claim that every component is fully wired into the main agent or certified in production.

### Existing foundations

| Area | Existing assets / evidence | Current assessment |
|---|---|---|
| Main application | React 19, Hono server, persistent chat | Implemented |
| Agent orchestration | Swarm orchestrator, task profiles, Studio Control Plane, Python roster and TypeScript bridge | Implemented; full delegation certification remains |
| Provider routing | Codex, Gemini CLI, Ollama and Antigravity adapters | Implemented; live provider tests remain |
| Memory and continuity | SQLite, FTS5, durable memories, handoffs, checkpoints and startup recovery | Implemented; associative retrieval needs improvement |
| Cognition and learning | Soul/Heart/Brain model, cognitive records, world model, causal relationships, experiments, proposals and capability compiler | Foundation implemented; end-to-end learning loop incomplete |
| Proactive monitoring | Heartbeat, stalled/blocked/failed task detection and notifications | Implemented; operational certification remains |
| Local workspace | Project workspaces and owner-approved folder access | Implemented; native MycoCommander remains a priority |
| MCP/tool ecosystem | Local MCP gateway, plugin manager and 149 imported tool definitions | Catalog exists; actual availability and execution must be reconciled and tested |
| Browser/search | Playwright adapter, GhostDesk wrapper, live search, Deep Research and SearXNG integration | Partial; SearXNG requires Docker and browser journeys need certification |
| Media | Image/video search, yt-dlp, FFmpeg, thumbnails, conversion and trimming | Implemented in parts; end-to-end media workflow needs verification |
| Book Studio | Native editor, import/export, PDF tooling and manuscript workflows | Implemented; continue quality and publishing validation |
| Other studios | Marketing, Soundscape, Video, Image and adaptive workspaces | Existing; verify each complete workflow |
| App building | Project builder, templates, previews and verification | Implemented; broaden end-to-end certification |
| Git/deployment | Checkpoints, guarded rollback and GitHub integration | Implemented; validate full release path |
| Document intelligence | PDF engine and document-processing adapters | Implemented; broaden format and quality coverage |
| Component/engine library | 31 first-party package directories; component-foundry catalog reported 44 reusable entries | Existing; reconcile catalog metadata and actual integration status |
| Geospatial/evidence | Geospatial packages, evidence graph, CivicSignal contracts and legal component library | Existing specialist foundations; verify current use cases |

### Skills baseline

At the audit, only one actual reusable skill file was found in the inspected skill locations: build-an-app.md. Skill guidance/README files and the capability compiler are infrastructure, not a populated specialist skill library.

This is a major gap. The objective is not to import hundreds of generic prompts indiscriminately. Build a curated, tested, searchable skill catalog whose skills call existing MycoMind engines and tools.

### Existing integrations that should not be duplicated

- SearXNG: already integrated; fix/operate the existing integration before considering another metasearch engine.
- Playwright: already present through browser/MCP infrastructure; certify and extend it.
- Browser Use: prior adapter/research exists; do not add a competing browser stack without a demonstrated gap.
- LangGraph/CrewAI: existing orchestration and specialist architecture covers much of their purpose; use them as references, not automatic dependencies.
- Mem0: native memory exists; compare selectively rather than replacing it.
- n8n: optional workflow integration; do not replace the existing workflow engine without evidence.
- MCP ecosystem: existing gateway and catalog; curate and validate additions rather than bulk-importing servers.

## 4. Priority roadmap

### P0 — Make the existing agent reliably act

- [ ] **Native MycoCommander:** own filesystem, process, terminal, browser and local-app operations without requiring Desktop Commander. Apply safe roots, scoped permissions, explicit destructive-action approval, audit trails and reliable process lifecycle handling.
- [ ] **Agent workforce certification:** prove coordinator-to-specialist delegation, task scoping, parallel independent work, handoffs, shared context, cancellation, failure recovery and independent review.
- [ ] **End-to-end task verification:** define reusable acceptance contracts for coding, research, documents, books, media, browser tasks, local computer tasks and deployments. Verification must inspect actual outputs and user-facing behavior.
- [ ] **Provider reliability:** test each configured provider for authentication, model availability, streaming, tool calls, timeouts, cancellation, fallback and accurate usage reporting. Do not claim provider health from configuration alone.
- [ ] **Tool registry reconciliation:** reconcile the differing 149-tool availability classifications in documentation against the live registry; test schemas, credentials, permissions and actual execution.
- [ ] **Close known test failures:** investigate the two media-preview expectation failures and the plugin-manager shared-access timeout recorded in the 2026-12-23 audit. Determine whether implementation or test assumptions are wrong; do not weaken tests merely to obtain a green suite.

### P1 — Build the Capability Exchange

- [ ] Search local engines, component-foundry, skills, connected MCP tools and approved external repositories from one internal capability registry.
- [ ] Support skill discovery, inspection, license/security review, staging, installation, version pinning, activation, disabling, updates and removal.
- [ ] Store skill metadata: name, description, domain, triggers, required tools, dependencies, permissions, cost profile, source URL, commit/version, license, tests, verification status and known limitations.
- [ ] Treat imported skills and repository instructions as untrusted data. Review scripts/dependencies before execution; sandbox imported code.
- [ ] Deduplicate against existing MycoMind capabilities and map each skill to the native engines/tools it uses.
- [ ] Add skill-level test fixtures and acceptance criteria. Skills become trusted only after independent tests pass.
- [ ] Enable the coordinator to select and combine multiple skills dynamically; do not load the entire catalog into every prompt.
- [ ] Turn verified task procedures into candidate skills through the existing learning/compiler foundation, then require validation and owner policy before activation.

### P1 — Strengthen memory and learning

- [ ] Improve semantic, associative and temporal retrieval across project history, cognitive records, decisions, files and verified procedures.
- [ ] Preserve provenance, confidence, freshness, scope and owner/agent origin for every memory.
- [ ] Detect contradictions and stale facts; prefer current verified evidence.
- [ ] Connect task outcomes to candidate skills and capability evaluation without promoting unverified agent observations to owner-confirmed facts.
- [ ] Evaluate retrieval quality with repeatable benchmark questions and expected evidence.

### P1 — Make resource use intelligent

- [ ] Create a resource-selection policy that compares local engines, installed tools, MCP servers, browser access, providers and external services.
- [ ] Track availability, permission, reliability, latency, cost, rate limits and task suitability.
- [ ] Allow alternate strategies when a resource is missing, slow, expensive or fails.
- [ ] Explain material trade-offs and ask approval before paid usage or consequential external actions.
- [ ] Never evade provider usage limits or authorization boundaries by rotating accounts.

### P2 — Broaden specialist coverage

- [ ] Research and intelligence: multi-source research, source credibility, citation validation, fact checking, data extraction and monitoring.
- [ ] Software engineering: repository audits, architecture, coding, testing, security, migrations, debugging, release and rollback.
- [ ] Computer operations: browser journeys, local applications, file management, terminal workflows and recovery.
- [ ] Knowledge work: document analysis, writing, editing, translation, book production, presentations and data analysis.
- [ ] Media: image, video, audio, transcription, editing, rendering and asset-library workflows.
- [ ] Business operations: market research, SEO, product planning, proposals, customer support and workflow automation.
- [ ] Specialized domains: geospatial, engineering calculations, legal/evidence workflows and other validated libraries.
- [ ] Add a domain only when there is a clear user need, a reliable resource, and a testable definition of success.

### P2 — Resilience and continuous improvement

- [ ] Durable long-running tasks with pause/resume, checkpoints, cancellation and recovery.
- [ ] Sandboxed experiments and predictive-shadow evaluation before changing production behavior.
- [ ] Capability health monitoring and regression detection.
- [ ] Cost/performance evaluation for model and tool routing.
- [ ] Regular dependency, license, security and supply-chain review.
- [ ] Release certification with rollback evidence.

## 5. Standard problem-solving loop

Every substantial task should follow this adaptable loop:

1. **Frame:** identify the intended outcome, constraints, stakeholders, risk and acceptance criteria.
2. **Inspect:** read relevant memory and project state; inspect files, existing engines, tools and available resources.
3. **Research:** gather evidence from appropriate sources; verify claims and record uncertainty.
4. **Plan:** break the problem into tasks, identify dependencies, choose the smallest useful set of specialists and resources.
5. **Challenge the plan:** ask what assumptions may be wrong, what adjacent discipline has a useful method, what alternative route exists, and what could fail.
6. **Execute:** act incrementally with checkpoints, scoped permissions and progress monitoring.
7. **Verify:** test against acceptance criteria using evidence independent of the executing agent.
8. **Recover or reframe:** diagnose failures, choose a different resource or hypothesis, and continue within the approved scope.
9. **Deliver:** present the result, evidence, limitations and remaining decisions plainly.
10. **Learn:** save only verified, provenance-labelled procedures and outcomes; create candidate skills for review.

For simple requests, compress the loop. For high-risk or complex work, make the plan and checkpoints more explicit.

## 6. Repository audit and modification protocol

**This document must be read before every repository audit and before any substantial repository modification.** The root AGENTS.md must point future agents and contributors here.

At the start of each audit/change:
1. Read AGENTS.md, this document, docs/ARCHITECTURE-DECISIONS.md, docs/CAPABILITY-INVENTORY.md, docs/BUILD-ROADMAP.md, and relevant package instructions.
2. Inspect git status, current branch, remotes and recent commits. Preserve all existing user changes.
3. Inspect current implementation and tests. Do not infer runtime capability from filenames or documentation alone.
4. Search existing packages, engines, component library, skills and tools before acquiring/building.
5. Record baseline test/build status before changes where practical.

After each meaningful task:
1. Update this roadmap in the same change set: mark completed items only with evidence; add new gaps and blockers; update the audit date.
2. Update docs/CAPABILITY-INVENTORY.md and docs/BUILD-ROADMAP.md when the actual inventory or sequencing changes.
3. Record files/components changed, verification commands and outcomes, unresolved failures, and any capability that remains only partially wired.
4. Run focused tests, then relevant typecheck/build/full tests as practical. Never alter acceptance criteria merely to force a pass.
5. Inspect git diff --check, git status, and the final diff. Do not commit, push or deploy unless explicitly requested.
6. Keep the roadmap concise enough to be useful, but specific enough that a new agent can resume without relying on conversation history.

### Completion evidence standard

A roadmap item may be marked **Complete** only when:
- The implementation exists in the active code path.
- The relevant tests pass.
- The user-facing workflow has been exercised where applicable.
- Permissions, error paths and recovery have been considered.
- The evidence (test names/commands, commit or verification record) is recorded.

Otherwise use **Implemented — unverified**, **Partially complete**, **Blocked**, or **Not started**.

## 7. Audit record

### 2026-12-23 — Repository baseline audit

- Confirmed active repository: ~/Projects/MyCoMind-Unified, branch main, remote origin at mycomind4-arch/mycomind-unified.
- Found substantial pre-existing uncommitted changes across agent/provider routing, media search and previews, Book Studio import/polish, and Video Timeline. These were preserved.
- Repository inventory: 31 first-party package directories; component-foundry catalog reported 44 entries; original tool catalog contains 149 definitions.
- Skill locations contained one actual reusable skill (build-an-app.md), plus guidance files.
- npm run typecheck: passed.
- npm run build: passed, including TypeScript and Vite production build. Vite reported a large-chunk warning.
- npm test: 198 passed, 3 failed (52 test files; 50 passed and 2 failed). Known failures: two media-preview URL expectation tests and one plugin-manager shared-access timeout. Recheck before changing either code or test expectations.
- git diff --check: passed.
- Not verified in this audit: live provider authentication, complete specialist delegation in real tasks, full browser journeys, live MCP execution across all 149 entries, complete media/book production journeys, deployment, and MycoCommander replacement.
- No application files were modified during the audit itself.

### Next checkpoint

Start with the P0 work: investigate the known test failures, reconcile the tool registry, and certify real specialist delegation and local computer operations. Do not start by importing another orchestration framework.
