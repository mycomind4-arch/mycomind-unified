# MycoMind Ultimate Problem Solver — Operating Mandate & Roadmap

**Status:** Living engineering directive
**Last audited:** 2026-12-24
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
| MCP/tool ecosystem | Local MCP gateway, plugin manager, 149 imported tool definitions and native document tools | Catalog exists; actual availability and execution must be reconciled and tested |
| Browser/search | Playwright adapter, GhostDesk wrapper, live search, Deep Research and SearXNG integration | Partial; SearXNG requires Docker and browser journeys need certification |
| Media | Image/video search, yt-dlp, FFmpeg, thumbnails, conversion and trimming | Implemented in parts; end-to-end media workflow needs verification |
| Book Studio | Native editor, import/export, PDF tooling and manuscript workflows | Implemented; continue quality and publishing validation |
| Other studios | Marketing, Soundscape, Video, Image and adaptive workspaces | Existing; verify each complete workflow |
| App building | Project builder, templates, previews and verification | Implemented; broaden end-to-end certification |
| Git/deployment | Checkpoints, guarded rollback and GitHub integration | Implemented; validate full release path |
| Document intelligence | Existing PDF engine plus extracted document-intelligence, security and packet engines; eight native MCP tools and four task-specific skills | Core local PDF/text and packet workflows integrated and focused-tested; OCR, redaction, live providers and deployment remain incomplete |
| Component/engine library | 31 first-party package directories; component-foundry catalog reported 44 reusable entries | Existing; reconcile catalog metadata and actual integration status |
| Geospatial/evidence | Geospatial packages, evidence graph, CivicSignal contracts and legal component library | Existing specialist foundations; verify current use cases |

### Skills baseline

The initial 2026-12-23 baseline found only one actual reusable skill file (build-an-app.md). Since then, four document-specific skills have been added under backend/app/skills and are dynamically loaded into chat/project task context only when relevant. This is the first domain slice, not a complete specialist skill catalog.

Continue building a curated, tested, searchable skill catalog whose skills call existing MycoMind engines and tools; do not import generic prompts indiscriminately.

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
- [x] Deduplicate against existing MycoMind capabilities and support explicit skill-to-engine/tool references from frontmatter; unresolved references stay visible and no dependencies are inferred.
- [x] Build a read-only catalog-backed engine registry (not yet authoritative package-manifest/runtime truth) and annotate search results with catalog-resolved, schema-observed or unresolved reference states; none of these imply runtime verification.
- [ ] Add skill-level test fixtures and acceptance criteria. Skills become trusted only after independent tests pass.
- [ ] Enable the coordinator to select and combine multiple skills dynamically; do not load the entire catalog into every prompt.
- [ ] Turn verified task procedures into candidate skills through the existing learning/compiler foundation, then require validation and owner policy before activation.


### P1 — Document intelligence and secure processing

- [x] Reuse the existing PDF engine rather than importing a competing editor.
- [x] Extract provider-neutral Docling and Anthropic vision adapters with structured extraction schemas and source-evidence validation.
- [x] Extract SHA-256/provenance, conservative PII candidate detection and human-reviewed privacy-release contracts without MailMyPDF's Supabase vault.
- [x] Extract storage-injected packet assembly, enclosure manifests and exhibit-index helpers.
- [x] Expose local document extraction, PDF transformations, mail-ready PDF validation, form inspection, privacy scanning, packet assembly, optional malware scanning and gated remote vision through the native MCP gateway.
- [x] Add four document skills and task-relevant skill retrieval for chat and project runs.
- [x] Preserve MailMyPDF MIT notices and record exact source provenance.
- [ ] Integrate server-side OCR or a fully local OCR provider; keep scanned PDFs explicitly marked OCR-required until then.
- [ ] Implement and independently test a real PDF redaction renderer; privacy-review contracts alone do not redact bytes.
- [ ] Configure and certify the optional ClamAV service with current signatures; scanner code/tests are not proof of a live scanner.
- [ ] Add a native encrypted/quarantine vault, ownership lifecycle and retention controls if future workflows require them; MailMyPDF's Supabase-specific vault was intentionally not copied.
- [ ] Exercise live Docling/Anthropic provider calls only with explicit remote-processing authorization and real document fixtures.
- [ ] Complete browser-driven acceptance journeys for extraction, privacy review, PDF transformation and packet assembly.

Details: docs/DOCUMENT-CAPABILITY-TOOLKIT.md.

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

### 2026-12-23 — MailMyPDF document capability extraction

- Extracted selected code from the owner's local MailMyPDF repository at commit d10dac47e831060bd2437306b4bd30271f67a994; preserved MIT license notices and source provenance.
- Added packages/document-intelligence-engine, packages/document-security-engine and packages/document-packet-engine. Reused the existing packages/pdf-engine rather than importing a duplicate PDF editor.
- Added the optional services/document-malware-scanner ClamAV service with a local-only Docker Compose port binding. It was not started or deployed.
- Added eight native MCP document tools and four task-specific skills. Relevant skill content is loaded on demand for chat and project tasks.
- Added bounded binary read/create functions to the existing approved-root filesystem provider; file writes require a read-write grant and exclusive no-overwrite creation.
- Focused tests: 44 engine/service tests passed; 17 agent-workspace/filesystem/document-tool tests passed. Final monorepo typecheck is tracked separately in the current change audit.
- Not verified: live ClamAV/definitions, Docling, Anthropic, OCR, real redaction, hosted deployment, or complete browser-driven document journeys.
- Known limitations and environment variables are recorded in docs/DOCUMENT-CAPABILITY-TOOLKIT.md.

### 2026-12-23 — Autonomous-agent architecture optimization pass

- Re-read the root engineering instructions, owner-approved architecture decisions, capability inventory, build roadmap and this operating roadmap. Rechecked the active MycoMind Unified source path, runtime entry points, provider adapters, skills, MCP registry, engine/package catalogs, local private Prompt Pack catalog and live process state.
- Preserved the existing dirty worktree. At inspection start, branch was `main`, local HEAD and `origin/main` both resolved to `7cec846`; 14 tracked files were modified and 22 paths were untracked. No existing user edits were discarded. No commit, push or deployment was performed.
- Confirmed that task classification was being performed inside the Codex adapter against the fully composed prompt. Reproduced a simple request (`Tell me a joke`) being reclassified as `review` when internal security/verification instructions were prefixed. Fixed both conversation and project paths to classify the raw user request first, propagate `taskClass` explicitly through provider routing, and derive default concurrency from that task class before context injection. Team-plan concurrency is now clamped by the task-class ceiling.
- Verification: focused suites `agent-runtime.test.ts`, `codex.test.ts` and `provider-router.test.ts` passed **17/17**; `npm run typecheck` passed. No full monorepo suite/root production build or live specialist delegation was run in that pass; the separate generated-app library/browser acceptance is recorded below.
- Confirmed architecture work still needed before scaling capability acquisition: federated capability metadata over existing catalogs; one budgeted context assembler; provider-independent task/role planning with provider-specific adapters; independent task acceptance contracts; explicit local Git checkpoint policy; task-aware cost/latency routing; measured MCP process overhead; and associative-memory retrieval benchmarks.
- Do not replace the current architecture with LangGraph/CrewAI or another framework. The next capability layer should compose the existing Python planner, TypeScript coordinator, Codex adapter, SQLite memory, MCP gateway, skill sources and independent verifier.
- Next execution sequence: (1) design acceptance contracts outside generated project folders and strengthen feature verification; (2) implement the federated Capability Exchange without moving source-of-truth catalogs; (3) centralize context selection/budgets for both run types; (4) fix provider-failover delegation preparation and certify actual specialist lifecycle; (5) review checkpoint snapshots and tool process cost; then resume deeper local/public source extraction with compatibility tests.

### 2026-12-23 — Reusable-library discovery compatibility

- Refreshed the existing `packages/component-foundry/library-index.json` from 44 to 50 package/engine/studio records by surfacing the Prompt Pack engine, three extracted document engines, Media Download Engine and Book Studio. Existing source-of-truth package folders remain unchanged.
- Normalized search and item matching so ordinary phrases find scoped package names and hyphenated paths.
- Updated inspection and staging to recognize `LICENSE-MAILMYPDF` and `UPSTREAM-NOTICES.md`. MIT document-engine notices are copied unchanged; packages without a verified redistribution license remain `internal-only` and receive an internal-source notice when staged.
- Extended and ran `node scripts/component-composition-acceptance.mjs`. It passed library discovery, inspection, license preservation, internal-only staging, traversal rejection, duplicate staging protection, generated React typecheck/build, Chrome interaction, runtime-error and desktop/mobile overflow checks.
- The library is still a curated index, not yet a unified capability registry. Skills, prompt catalog records, MCP tools and agent capability records remain federated work for Phase 7.

### 2026-12-23 - Cross-conversation capability acquisition and compatibility continuation

- Read both desktop source archives: skills.pdf (46 pages) and systems.pdf (6 pages). Consolidated them into ~/Desktop/plan.pdf and added a root AGENTS.md instruction to read the handoff when present. This roadmap remains the canonical live status.
- Reconciled the prompt-pack conversion model: skills are on-demand procedures, engines are reusable logic/services, tools are callable operations, and agents/workflows coordinate them. Do not bulk-install prompts or create a parallel runtime.
- Confirmed current library baseline: 51 prompt-pack records, 26 installed specialist skills, 15 Prompt Pack MCP tools, 50 component-foundry entries, nine document MCP tools, four built-in document skills and the existing engine/tool architecture.
- Fixed native task-context retrieval so the persistent MycoMind workspace dynamically selects relevant installed skills (bounded to six skill files per task). Codex mirrors remain optional.
- Changed the Prompt Pack installer to preserve every existing skill file on reinstall; generated markers no longer authorize overwriting owner edits.
- Replaced the remote document-processing boolean with one-time high-risk approvals in the existing approval store. Requests bind exact file hash/path/MIME, provider endpoint/model and credential fingerprint; execution checks approval state/expiry and revalidates the file/provider before any bytes are sent.
- Corrected ClamAV parsing to accept the documented status field, accept a legacy verdict only if consistent, and fail closed on conflicting/inconclusive responses.
- Changed privacy scan behavior so image-only/text-empty PDFs report an inconclusive OCR-required state, null finding count and no privacy clearance.
- Verification: focused agent-workspace/document-tool tests passed 14/14; monorepo TypeScript typecheck passed after source fixes and again after the final test additions. The full monorepo suite, root production build, live providers and browser-driven document journey were not run. No commit, push, merge or deployment was performed.
- Reconciled docs/capability-acquisition-manifest.json: the three acquisition automations are disabled pending explicit owner resumption; prompt-pack tool count is 15, library index count 50 and native document tool count nine.
- Next: rerun git diff --check; complete owner-approval UX acceptance, installer owner-edit preservation acceptance, cross-domain skill retrieval evaluation, and the federated Capability Exchange metadata/dependency/lifecycle contracts. Continue tool-factory/sandbox/immutable-verifier prerequisites before autonomous self-extension.

### 2026-12-23 — Capability Exchange: first metadata slice
- Read Desktop plan.pdf and repository instructions; preserved existing dirty worktree on main (7cec846). No commit, push or deployment.
- Added read-only capability descriptors and search in apps/server/src/providers/capability-exchange.ts, exposed as mycomind_capability_search through the existing prompt-pack MCP server. Federates the existing library index and private prompt-pack catalog without copying source content or creating a second registry. Carries declared engine/tool references; pointer-only and review-required sources are blocked. Other records are not assessed for activation.
- Verification: capability-exchange.test.ts 2/2 passed; npm run typecheck -- --pretty false and git diff --check passed.
- Partial only: live MCP invocation, dependency resolution, skill/tool/agent federation, provenance enrichment and lifecycle operations remain unverified or unimplemented. No activation or installation is performed by this search.

### 2026-12-23 — Capability reference inspection
- Added metadata-only reference resolution and mycomind_capability_references to the prompt-pack MCP server. Tool names are checked against this server's declared definitions, not live availability. Engine registry is not yet connected; engine references remain unresolved. Restricted source status is never promoted by matching references.
- Verification: capability-exchange.test.ts 4/4 passed; npm run typecheck -- --pretty false and git diff --check passed. Live MCP invocation and authoritative engine resolution remain pending. No commit, push or deployment.

### 2026-12-24 — Capability Exchange: engine aliases and built-in skills
- Added explicit aliases for nine prompt-pack engines backed by declared MCP tool definitions. These are tool-backed metadata aliases, not an authoritative engine registry or runtime health/activation check.
- Federated the four built-in document skill definitions into capability search using the same definitions as native agent context selection. Persistent workspace skill discovery and agent-role federation remain pending.
- Focused capability-exchange and agent-workspace tests: 11/11 passed; TypeScript typecheck and git diff --check passed. Live MCP invocation remains unverified. Changes are local and uncommitted.


### 2026-12-24 — Capability Exchange: persistent specialist skills
- Extended the existing read-only Capability Exchange to include persistent MycoMind skill metadata from the existing `~/.mycomind/workspace/agent/skills` source of truth. No skill content is copied, executed or activated by search.
- Discovery reads YAML frontmatter only, rejects symlinked skill directories/files, caps the result at 200, and labels records `installed_unreviewed`. A local runtime inspection found 26 persistent skills.
- Search now covers the component-foundry index, Prompt Pack catalog, four built-in document skills and persistent skill metadata. The canonical seven-role Python roster is now searchable through a read-only bridge; role execution is not implied. Live MCP schema discovery and verified learning federation are now part of one cross-source gateway search; explicit skill dependencies, an authoritative engine registry and lifecycle operations remain open.
- A live MCP smoke test initially exposed a pre-existing catalog-validator mismatch: 39 catalog records use `promptCount: null` for unknown source quantity, while validation treated null as invalid. Updated the optional field contract to accept null as unknown while continuing to reject invalid numeric values; no private catalog records were rewritten.
- Verification: focused agent-workspace and capability-exchange suites passed 16/16; monorepo TypeScript typecheck and `git diff --check` passed after the validator correction. The 51-record private catalog validates without issues. Live stdio MCP calls to `mycomind_capability_search` returned both the FundFlow prompt-pack and persistent-skill descriptors for `grant`, and the canonical Researcher role for `researcher`. Full test suite, production build and specialist delegation were not run.
- Changes remain local and uncommitted; no push or deployment.


### 2026-12-24 — Live MCP schemas and verified learning federation
- Added `mycomind_live_tool_search` and unified `mycomind_capability_search` to the existing project MCP gateway. The unified search combines library, Prompt Pack, built-in and persistent skills, specialist roles, verified learning, native tool schemas and live schemas from enabled MCP servers. It inventories native gateway tool schemas and queries `tools/list` from every enabled local MCP server at discovery time. It does not call tools.
- External MCP schemas are bounded to 24 KB each, names are validated, server IDs/names and observation time are attached, and external schemas are marked `external-untrusted`. Unavailable enabled servers are reported separately.
- Live unified gateway smoke test discovered the actual `github_search_code` schema from the connected Original MycoMind Tools server, including its JSON input schema; no GitHub action was executed. The same result reported 50 component-library entries, 51 Prompt Packs, four built-in skills, 26 persistent skills, seven specialist roles and 218 native/live MCP tool schemas. The verified-learning table currently contains zero records.
- Federated the existing SQLite capability-learning store into `mycomind_capability_search`. Only records created after independent verification passed are included; passed checks and reusable asset paths remain attached. Historical learning is presented as a lead, not proof for current work.
- Focused capability-exchange and capability-learning tests passed 18/18; monorepo TypeScript typecheck and `git diff --check` passed.
- Found a stdio lifecycle leak: the installed MCP SDK `StdioServerTransport` listens for data/error but not stdin EOF. The project gateway and Original MycoMind Tools server therefore left child processes alive when their host agent disconnected. Added explicit EOF shutdown; the gateway closes upstream MCP clients/transports and browser resources, while Original Tools terminates its Python worker gracefully.
- Cleaned 54 orphaned MCP roots (51 Original Tools servers and three gateways), including 174 process-tree members with approximately 237.5 MB combined RSS. The gateway roots had no HTTP listener. After cleanup and a new live gateway/client disconnect acceptance, zero orphaned MycoMind MCP roots remained.
- EOF acceptance passed: Original Tools with the configured MycoMind Python venv exited with code 0; a live `StdioClientTransport` gateway session returned the GitHub tool schema and unified source counts, then exited cleanly after client close.
- Remaining at this checkpoint: explicit skill-to-engine/tool dependency mapping, package-manifest federation, catalog-backed engine registry, schema version/change tracking, and review/approval/lifecycle operations. The next two dated increments below complete the first mapping/registry slice and engine-manifest federation; wider package coverage remains open.
- Changes remain local and uncommitted. No commit, push or deployment.


### 2026-12-24 — Skill dependency mapping and engine registry
- Extended persistent-skill metadata discovery to read only explicit dependency fields from bounded frontmatter (`engineIds`/`engine_ids`/`engines` and `toolNames`/`tool_names`/`tools`). Skill bodies remain unread by discovery; dependencies are never inferred from names or descriptions.
- Added engine descriptors for component-foundry entries whose catalog kind is `engine`, plus a read-only registry of lookup keys derived from engine paths/package names and the nine explicit prompt-pack tool-backed aliases when their backing tool schemas are observed.
- Unified capability results now annotate references as `catalog-resolved` (engine metadata), `schema-observed` (tool schema), or `unresolved`. `runtimeVerified` remains false; no package is imported, executed, installed or activated.
- Verification: focused capability exchange, capability learning and agent-workspace tests passed 24/24; monorepo TypeScript check passed; `git diff --check` passed. The current installed skill catalog has no explicit engine/tool dependency declarations yet, so no skill-to-engine links are asserted today.
- Remaining: extend manifest federation from the eight catalogued engines to all library package/studio entries; validate internal dependency edges, versions and export targets; add schema version/change tracking, provenance/license/security review, and explicit review/approval/lifecycle operations.


### 2026-12-24 — Engine package manifest federation
- Added bounded read-only parsing for `package.json` and the supported PEP 621 subset of `pyproject.toml` across all component-library entries. Captures package identity, version, description, license, Python requirement, dependency names, optional/dev dependency names, script names and export names.
- The parser does not return executable script bodies, evaluate TOML, import package code, or install dependencies. Paths are resolved against the active project root before reading. Invalid, unsupported and missing manifests are represented explicitly.
- The unified capability response now includes the engine manifest registry, all library package manifests and searchable manifest metadata. Declared internal `@mycomind/*`/`@mailmypdf/*` dependencies are linked to catalog entries (33 edges, zero uncatalogued names); this is name mapping, not version compatibility. All 50 component-library entries were inspected: 48 manifests parse successfully and two entries have no manifest.
- Verification: focused capability, manifest, learning and workspace tests passed 28/28; monorepo TypeScript check passed; `git diff --check` passed.
- Remaining: validate internal dependency edges, versions, export targets, licensing and provenance across the now-federated library manifest graph.


### First user-facing specialist agent — Autonomous Entrepreneur (2026-12-24)

- [x] Add a persistent autonomous-entrepreneur agent identity to the local SQLite registry, seeded idempotently without overwriting owner data.
- [x] Link conversations to an agent identity while preserving existing unassigned conversations and provider-session continuity.
- [x] Add the Autonomous Entrepreneur entry to the existing collapsible sidebar and give it its own persistent conversation history.
- [x] Inject its business-operator mandate into its conversations: evidence-led opportunity discovery, validation, product creation, marketing, measurement, and truthful revenue reporting.
- [x] Preserve existing MycoMind tool permissions, approval gates, local-first policy and deployment controls.
- [x] Verify fresh-database startup migration, agent-owned conversation persistence, and injection of the persisted business mandate through the focused chat-routing integration test (4/4 passed).
- [x] Monorepo TypeScript typecheck passed after the implementation and final UI copy adjustment.
- [x] Root production build passed, including shared UI package builds, typecheck and Vite production bundling (existing large-chunk warning only).
- [x] Live local API returned the seeded Autonomous Entrepreneur profile from GET /api/agents.
- [ ] Verify migration against an existing owner database, restart persistence and the actual browser sidebar/chat journey. The local browser smoke could not launch because the Playwright Chromium binary is not installed; the configured web port was already occupied.
- [ ] Build the actual autonomous operating loop: durable business objectives, daily work cycles, opportunity/experiment pipeline, monitoring, bounded task budgets, reporting and safe recovery.
- [ ] Do not describe the agent as continuously operating or generating revenue until scheduled execution and measured business outcomes are verified.

Current scope is identity + dedicated chat entry point only. It does not yet run unattended, schedule daily work, independently publish campaigns or guarantee revenue.
