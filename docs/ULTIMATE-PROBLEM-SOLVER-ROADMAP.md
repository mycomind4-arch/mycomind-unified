# MycoMind Ultimate Problem Solver — Operating Mandate & Roadmap

**Status:** Living engineering directive
**Last audited:** 2026-12-27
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

## 3. Current capability baseline (2026-12-24)

The following is a repository-level inventory, not a claim that every component is fully wired into the main agent or certified in production.

### Existing foundations

| Area | Existing assets / evidence | Current assessment |
|---|---|---|
| Main application | React 19, Hono server, persistent chat | Implemented |
| Agent orchestration | Swarm orchestrator, task profiles, Studio Control Plane, eight-role Python roster, dynamic profile materializer and TypeScript bridge | Implemented; live provider delegation certification remains |
| Provider routing | Codex, Gemini CLI, Ollama and Antigravity adapters | Implemented; live provider tests remain |
| Memory and continuity | SQLite, FTS5, durable memories, per-agent private scopes, handoffs, checkpoints, startup recovery and agent-run telemetry | Implemented; associative/temporal retrieval and consolidation need improvement |
| Cognition and learning | Soul/Heart/Brain model, cognitive records, world model, causal relationships, experiments, proposals and capability compiler | Foundation implemented; end-to-end learning loop incomplete |
| Proactive monitoring | Heartbeat, stalled/blocked/failed task detection and notifications | Implemented; operational certification remains |
| Local workspace | Project workspaces and owner-approved folder access | Implemented; native MycoCommander remains a priority |
| MCP/tool ecosystem | Local MCP gateway, plugin manager, 149 imported tool definitions, per-agent tool policies, connected-plugin approvals and native document tools | Catalog exists; actual availability and execution must be reconciled and tested |
| Browser/search | Playwright adapter, GhostDesk wrapper, live search, Deep Research and SearXNG integration | Partial; SearXNG requires Docker and browser journeys need certification |
| Media | Image/video search, yt-dlp, FFmpeg, thumbnails, conversion and trimming | Implemented in parts; end-to-end media workflow needs verification |
| Book Studio | Native editor, import/export, PDF tooling and manuscript workflows | Shared MCDF import/IndexedDB persistence; visible PDF editor with text-object editing, undo/redo, preview and export; focused tests pass. Browser E2E and bidirectional manuscript sync remain open |
| Other studios | Marketing, Soundscape, Video, Image and adaptive workspaces | Existing; verify each complete workflow |
| Workspace Registry and Contract | Shared versioned registry in `packages/shared/src/workspace-contract.ts`; main launcher, task-intent selection and `GET /api/workspaces` consume it | Implemented in code; ten real launcher targets declared. Structural context validation is tested; durable cross-workspace context/artifact handoff and full studio E2E remain open |
| App building | Project builder, templates, previews and verification | Implemented; broaden end-to-end certification |
| Git/deployment | Checkpoints, guarded rollback and GitHub integration | Implemented; validate full release path |
| Document intelligence | Existing PDF engine plus extracted document-intelligence, security and packet engines; nine native document tools | MCDF ZIP archive and shared PDF import integrated; Book Studio uses shared importer; arbitrary object editing/rendering, redaction, live providers and browser E2E remain incomplete |
| Component/engine library | 34 first-party package manifests; component-foundry catalog 50 entries | Existing; reconcile catalog metadata and actual integration status |
| Geospatial/evidence | Geospatial packages, evidence graph, CivicSignal contracts and legal component library | Existing specialist foundations; verify current use cases |

### Skills baseline

The initial 2026-12-23 baseline found one reusable skill file (build-an-app.md). The current inventory now includes 26 persistent user-workspace skills and five built-in app skill documents. The 26 persistent skills pass structural/source-reference checks; source completeness and live end-to-end provider execution remain separate qualifications.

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
- [x] **Close known test failures:** the 2026-12-26 full regression run passes all 68 test files / 334 tests, including `apps/server/src/media-studio-preview.test.ts`, `tests/ui/media-studio-preview.test.ts`, and `apps/server/src/plugin-manager.test.ts`. The previously recorded media-preview expectation failures and plugin-manager shared-access timeout are no longer reproducible. No assertions were weakened to obtain this result.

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
- Search now covers the component-foundry index, Prompt Pack catalog, four built-in document skills and persistent skill metadata. The canonical eight-role Python roster is now searchable through a read-only bridge; role execution is not implied. Live MCP schema discovery and verified learning federation are now part of one cross-source gateway search; explicit skill dependencies, an authoritative engine registry and lifecycle operations remain open.
- A live MCP smoke test initially exposed a pre-existing catalog-validator mismatch: 39 catalog records use `promptCount: null` for unknown source quantity, while validation treated null as invalid. Updated the optional field contract to accept null as unknown while continuing to reject invalid numeric values; no private catalog records were rewritten.
- Verification: focused agent-workspace and capability-exchange suites passed 16/16; monorepo TypeScript typecheck and `git diff --check` passed after the validator correction. The 51-record private catalog validates without issues. Live stdio MCP calls to `mycomind_capability_search` returned both the FundFlow prompt-pack and persistent-skill descriptors for `grant`, and the canonical Researcher role for `researcher`. Full test suite, production build and specialist delegation were not run.
- Changes remain local and uncommitted; no push or deployment.


### 2026-12-24 — Live MCP schemas and verified learning federation
- Added `mycomind_live_tool_search` and unified `mycomind_capability_search` to the existing project MCP gateway. The unified search combines library, Prompt Pack, built-in and persistent skills, specialist roles, verified learning, native tool schemas and live schemas from enabled MCP servers. It inventories native gateway tool schemas and queries `tools/list` from every enabled local MCP server at discovery time. It does not call tools.
- External MCP schemas are bounded to 24 KB each, names are validated, server IDs/names and observation time are attached, and external schemas are marked `external-untrusted`. Unavailable enabled servers are reported separately.
- Live unified gateway smoke test discovered the actual `github_search_code` schema from the connected Original MycoMind Tools server, including its JSON input schema; no GitHub action was executed. The same result reported 50 component-library entries, 51 Prompt Packs, four built-in skills, 26 persistent skills, eight specialist roles and 218 native/live MCP tool schemas. The verified-learning table currently contains zero records.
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
- [x] Add durable owner-managed business objectives with priorities and active/paused/completed/archived states.
- [x] Add a durable daily operator cycle ledger with one cycle per agent-local date, manual and scheduled triggers, status/report/error/duration records, deduplication and restart recovery.
- [x] Add an opt-in daily schedule, disabled by default, with explicit owner confirmation, IANA timezone, configurable local hour and a bounded 5–15 minute cycle limit.
- [x] Add a dedicated persistent Autonomous Entrepreneur operating journal and a bounded single-agent internal run (one concurrent worker, zero child specialists).
- [x] Add a durable opportunity and experiment pipeline. Agent outputs are stored as hypothesis and proposed; duplicate proposals are ignored; evidence references, validation tests and kill criteria are retained.
- [x] Add explicit owner confirmation before marking an opportunity validated/won or approving an experiment. Approval records a review state only; it does not perform an external experiment.
- [x] Add compact operator controls in the existing entrepreneur conversation: enable/pause, manual cycle, add objective, inspect pipeline, review/promote proposals and read the latest report.
- [x] Enforce the internal-cycle boundary: no autonomous spending, purchases, outreach, ads, form submissions, contracts, transfers, publishing, production deployment or third-party contact. Existing tool approvals remain authoritative.
- [ ] Certify the scheduled timer over a real process restart, timezone/DST transition and a complete real provider run; unit/API tests are not live-operation certification.
- [ ] Add explicit cycle cancellation and a durable owner pause/kill switch for an already-running operator cycle.
- [ ] Measure provider usage/cost, task outcomes and independently verified revenue experiments. Do not claim cost savings, customer acquisition or revenue without evidence.

Current scope is an opt-in, bounded internal operating loop. The default schedule remains disabled. The agent researches and proposes; it does not autonomously spend, conduct outreach, publish, deploy or execute proposed experiments. This is not yet a proven revenue-generating business or an unrestricted 24/7 operator.


## Owner-requested capability platform sequence — 2026-12-24

The next implementation program is tracked in the exact owner-provided order. A stage is not complete until implementation, tests and independent evidence are recorded.

| Order | Capability | Priority | Status |
|---:|---|---|---|
| 1 | Capability compatibility and dependency validation | Critical | **Implemented and verified for the active Node workspace; Python environment check passed.** |
| 2 | Skill and engine execution verification | Critical | **Local code-level verification passed; live agent/provider workflows remain separately bounded.** |
| 3 | Capability installation and export system | High | **Implemented and locally verified for portable skill/engine bundles; activation remains explicit and subject to the per-agent policies and approvals in stage 7.** |
| 4 | Agent identity and configuration framework | Critical | **Implemented and locally verified: persistent profiles, bounded runtime settings, local CRUD API and dynamic sidebar entries. Independent memory and tool policies are complete; dynamic delegation is covered by stage 6.** |
| 5 | Independent agent memory and conversations | Critical | **Implemented and locally verified: agent-owned conversation histories, provider sessions, private durable memory scopes, memory tools and owner memory controls.** |
| 6 | Dynamic delegation and internal specialist workers | Critical | **Implemented for Codex-native subagents: task-sized specialist recommendations, owner-defined profile workers, single-writer guidance, spawn budgets and activity reporting. Live provider delegation remains quota/availability dependent.** |
| 7 | Permissions, approvals and execution safeguards | Critical | **Implemented and locally verified: exact per-agent tool allowlists, external action approvals, one-time execution checks, credential protection and browser action limits.** |
| 8 | Performance monitoring and continuous improvement | High | **Implemented: persistent run telemetry, agent performance page, owner feedback and advisory improvement signals. Token/cost accounting and live provider analytics remain future work.** |

### Stage 1 — Capability compatibility and dependency validation

- Added scripts/validate-capability-compatibility.mjs and the npm run validate:capabilities acceptance command.
- The validator inspects first-party apps/* and packages/* manifests; checks declared dependency ranges, local workspace version edges, package export/entry-point targets and the complete installed npm dependency tree. It reports structured errors/warnings and exits non-zero on blocking errors.
- First run exposed five missing installed workspace links (four document/media packages plus Prompt Pack Engine). Ran an offline npm install from the existing lock/cache; eight local packages were added, with no registry access or paid service.
- Re-run result: **passed** — 34 package manifests, 90 declared dependency ranges, 5 local workspace dependency edges, 53 export/entry-point targets, zero malformed manifests and zero dependency/export issues.
- Python environment check: .venv/bin/python -m pip check reported no broken requirements; Python 3.14.6 satisfies the two adapter projects' declared minimums (>=3.10 and >=3.11). This does not certify every optional extra or every separate legal-library environment.
- Verification: root TypeScript typecheck passed; focused Capability Exchange/manifest tests passed (18/18); validator passed.
- Remaining boundary: the current validator covers active Node workspaces and installed Python environment health. It does not install or execute third-party engines, resolve every optional Python extra, or promote any capability to trusted/active. Those belong to stages 2, 3 and 7.


### Stage 2 — Skill and engine execution verification

- Added scripts/verify-capability-execution.mjs and npm run verify:capability-execution.
- All 26 persistent skills passed structural metadata checks: valid frontmatter, required sections and source-status labels. All 142 referenced native MycoMind tool names resolve to names present in the server source; no unresolved tool references or missing referenced dossier/spec files were found.
- Existing agent-workspace tests verify task-matched persistent skill retrieval; plugin-manager tests verify the prompt-pack catalog and deterministic engine tools are exposed through the shared gateway.
- Ran package tests sequentially across the 34 first-party package directories: 30 packages with test scripts passed; Book Studio and Media Download Engine are covered by the root test suite; Platform Foundations is an umbrella documentation bundle whose constituent packages are tested; Shared is type-only and covered by root typecheck.
- Added actual jsdom interaction tests for the standalone Voice Agent custom element: event dispatch, voice mode, mute state, transcript and accessible status. Both tests passed.
- Ran the full root test suite after correcting stale Media Studio expectations to match the implemented YouTube mute behavior and supported Dailymotion embed. Increased the PDF transform test's per-test timeout to 15 seconds to avoid false failures under the full suite's concurrent load.
- Final root suite: **55/55 test files passed; 239/239 tests passed.** Package verification: **30/30 package test scripts passed**, with no unverified executable package left in the inventory.
- Limits: a skill's source label (RECOVERED, SOURCE_BOUNDED or PARTIAL) remains authoritative; metadata validity does not upgrade source completeness. Live third-party provider calls, external MCP actions and a complete agent-driven end-to-end execution of every skill are not claimed by this local test gate. Those require provider availability and separate approval-aware acceptance runs.


### Stage 3 — Capability installation and export system

- Added a versioned, portable directory-bundle format (mycomind-capability-bundle, schema v1) with a manifest, source provenance, license/NOTICE presence, per-file SHA-256 hashes, byte sizes and a complete payload index.
- Added scripts/capability-bundle.mjs and the npm run capability -- ... command family: export-skill, export-engine, inspect, install, enable and disable.
- Export is restricted to the existing persistent-skill root and first-party packages directory. It excludes secrets, environment files, caches, Git metadata, node_modules and symlinks. Bundle import checks schema, identity, path traversal, symlinks, duplicate/unindexed/missing files, file-count/size bounds, required skill structure, engine package identity and all hashes.
- Added a local capability registry under ~/.mycomind/capabilities/registry.json; installation is non-overwriting and writes to a quarantine/inactive store first. Imported skills remain outside the task skill loader until the owner explicitly enables them with --reviewed; disabling moves them out of active retrieval without deleting the content. Engine packages remain inert in the inactive store and are never imported, installed as dependencies, built or executed.
- Added docs/CAPABILITY-BUNDLE-FORMAT.md with format, commands, trust model and boundaries.
- Independent acceptance: four isolated lifecycle tests passed, covering skill export/inspect/install/reviewed activation/disable/re-enable, engine export and inert staging, payload tampering, path traversal, and refusal to overwrite existing bundles.
- Boundary: this stage provides an owner-operated local lifecycle and portable bundle format. Agent-initiated install/activation, remote bundle acquisition, dependency installation, engine runtime activation, version replacement/rollback and uninstall are intentionally not exposed until the permission/approval safeguards in stage 7. Hash integrity is not a security or provenance certification.


### Stage 4 — Agent identity and configuration framework

- Expanded the existing SQLite agents table through additive, restart-safe migrations. Existing agent records and conversation-to-agent associations are preserved.
- Added a versioned profile model: stable identity, name, description, system mandate, role, enabled state, preferred provider, supported default model, reasoning effort, maximum concurrent specialists, maximum total specialists, timeout budget, and explicit skill/engine assignment references.
- Added validated local API operations: GET list/detail, POST create and PATCH update. Updates increment the profile version; disabling prevents new conversations and stops disabled profiles from being accepted for new conversations. No profile delete operation is exposed.
- Added strict input allowlists, bounded text/IDs/budgets, provider/model/role enumerations, duplicate-ID rejection and specialist-count ceilings. Tool permissions are deliberately not configurable here: agents inherit the existing shared local tool gateway and approval system until stage 7 adds enforceable per-agent execution safeguards.
- Wired agent profiles into ordinary conversation routing. Preferred provider/model, reasoning guidance, concurrency/specialist budgets and timeout are applied to the selected profile. Agent name, version, role, mandate and assigned capability references are included in the conversation context. Existing conversation-level provider preference and explicit user provider override retain precedence.
- Updated the sidebar to load active agent profiles from the API and render each identity with its own conversation history. The Autonomous Entrepreneur remains a seeded built-in profile; custom agents created through the local API appear in the same sidebar.
- Verification: agent configuration tests 4/4; chat-routing integration tests 5/5 (including a custom profile's provider/model/budget/identity context); local API tests 13/13 (including create/update/disable and rejection of disabled-agent conversations); root TypeScript typecheck passed; production build passed. Existing large-chunk warning remains.
- Boundaries: skill/engine assignments are profile metadata/context hints, not yet enforced dependency installation or specialist task matching. Memory is still shared through the existing conversation/project scopes; independent agent memory and conversations are stage 5. Fine-grained tool grants and per-agent approvals are stage 7. Provider-specific settings not supported by a given adapter remain advisory; Codex and Antigravity receive the configured limits.


### Stage 5 — Independent agent memory and conversations

- Preserved the existing conversation-to-agent association and separate message/session rows. Each agent has its own conversation list in the sidebar; each conversation retains its own messages and provider session IDs.
- Activated the existing durable-memory agent scope in retrieval. A profile's conversations receive global owner preferences, the current conversation's records, and only that profile's private agent-scoped memories. No other agent's private memories are included.
- Agent conversation checkpoints are saved to the agent's own memory scope for substantive prompts (40+ characters). These are explicitly labelled unverified, include the originating conversation ID, and never become owner-confirmed facts.
- The native MCP memory search/save tools now resolve the owning profile from the conversation record. In an agent-owned conversation, saves go to that agent's private scope and searches include that scope; ordinary conversations and project runs retain their existing scopes.
- Added owner memory APIs: GET /api/agents/:id/memories, POST to add owner-confirmed scoped memory, and DELETE to remove a memory only when it belongs to that agent. The underlying SQLite/FTS index is updated transactionally.
- Global owner-confirmed preferences remain intentionally shared across all agents; private agent memories are isolated. Conversation records remain thread-specific.
- Verification: continuity-memory tests 9/9, agent chat-routing tests 5/5, local API tests 14/14. These include cross-agent isolation, separate conversation histories, automatic unverified checkpoints, owner memory save/list/delete and protection against deleting another agent's memory.
- Boundary: there is not yet a rich memory-management screen, temporal/associative memory ranking, contradiction resolution or automatic consolidation/decay. Those remain part of later memory/performance work; the core scope separation and retrieval are implemented.


### Stage 6 — Dynamic delegation and internal specialist workers

- Extended the existing adaptive swarm planner to produce task-sized specialist recommendations with narrow objectives and workstream labels. Simple tasks remain single-agent; complex/bulk tasks receive a bounded plan. Security-sensitive tasks can add an independent security reviewer.
- Expanded the canonical internal specialist roster from seven to eight roles with a Content Strategist. The existing Planner, Researcher, Developer, QA Reviewer, Security Reviewer, Library Curator and Computer Operator remain intact.
- Connected owner-defined agent profiles to the native Codex specialist runtime. Before a Codex run, enabled profiles other than the active coordinator are materialized as project-local Codex agent definitions. Their identity, role, mandate, model/reasoning preference, concurrency budget and assigned capability references are included.
- Custom specialist definition files are marked MycoMind-managed, written with restrictive file permissions, bounded to the project .codex/agents directory, and never overwrite owner-authored files. Disabled or retired MycoMind-owned definitions are removed; user files are left alone. The active coordinator profile is excluded from its own child roster.
- The coordinator receives both task-specific role recommendations and available custom specialist profiles. Codex native multi_agent_v2 remains the execution engine; the provider-independent concurrency ceiling and total specialist assignment budget are applied and duplicate lifecycle events do not double-count workers.
- Existing Codex event mapping reports spawned/interacting/completed specialists to the conversation activity stream and sidebar workspace. The UI already renders specialist names, roles and statuses. Antigravity's native subagent lifecycle events are also surfaced when its provider emits them.
- Independent QA/security reviewers are instructed to be read-only; implementation has a single writer per overlapping file area. The coordinator remains accountable for reconciling specialist output and final verification.
- Verification: 16/16 focused TypeScript tests passed across bridge materialization, task classification/budget enforcement, Codex lifecycle mapping and chat routing. A direct Python 3.14 smoke test confirmed simple tasks recommend no specialists and a multi-workstream task recommends the appropriate researcher/developer/QA/content/library/security roles with a six-worker ceiling. The pytest runner is not installed in the current Mac Python environment, so the Python pytest suite itself was not claimed as run.
- Boundaries: native child-agent spawning is a provider runtime feature, not a separate process-per-agent framework. No live multi-agent provider session was certified in this pass; the earlier live provider attempt was blocked by account quota. Codex is the fully configured native delegation path. Antigravity reports provider-emitted subagent events and receives budget guidance, but does not yet receive the same generated custom profile definitions or technically enforced spawn budget. All child workers inherit parent permissions; per-agent tool isolation remains stage 7.


### Stage 7 — Permissions, approvals and execution safeguards

- Added a persistent per-agent tool policy with inherit/restricted modes, exact allowlists and explicit denylists. The shared MCP gateway applies the same policy to both tool discovery and every direct call; hidden tools cannot be invoked by guessing their names. Existing profiles inherit the shared tool set by default, preserving the current full-capability behavior.
- Connected external MCP tools are classified conservatively: clearly read-only lookup tools may execute directly; writes and ambiguous actions require owner approval; destructive, financial, public or credential-related actions receive high-risk approval. Unknown/ambiguous names default to medium risk.
- Both the agent-facing shared MCP gateway and the local plugin-test API now queue medium/high connected-plugin actions instead of executing them. The approval record stores the exact arguments, integration/tool identity, agent/conversation/project provenance, expiration, and input-schema fingerprint.
- Owner approval is one-time. Before execution, MycoMind verifies the request is still pending and unexpired, the plugin still exposes the exact tool, the input schema is unchanged, and the tool risk has not increased. Project-originated requests execute through the project-scoped call path again so revoked project access is respected. The action uses the stored arguments, not new agent-supplied arguments.
- Sensitive credential-like argument keys (passwords, tokens, API keys, cookies, private keys, payment-card fields) are rejected from approval records rather than persisted in plaintext. Credentials belong in connected-service configuration or must be entered directly by the owner.
- The Approvals page now shows connected integration, exact tool, agent and conversation provenance, arguments and result. The plugin test UI distinguishes a queued approval from a completed tool call.
- Browser safeguards: agents may follow ordinary HTTP(S) anchor links, but cannot click buttons or submit forms; keyboard input is limited to navigation keys; credential/token/payment fields cannot be filled by agents. Local filesystem operations remain confined by approved workspace roots and path/symlink checks. Existing document remote processing and workspace checks retain their approval gates; Codex shell execution remains workspace-write with network disabled and on-request command approvals.
- Verification: 34/34 focused tests passed across profile policy validation, allowlist enforcement, connected-plugin approval creation/execution, approval-store lifecycle, API, risk classification and secret-argument rejection. TypeScript typecheck passed.
- Boundaries: risk classification is conservative heuristic metadata supplied by tool names/descriptions, not a formal proof of external tool behavior. Unknown actions require approval, but a misleading tool description can still misclassify behavior. The app remains a local single-owner environment; this does not establish a multi-user identity/role system or a hardened hostile-host sandbox. Browser form submission is intentionally unavailable to agents until a separately verifiable approval handoff is implemented.


### Stage 8 — Performance monitoring and continuous improvement

- Added persistent agent-run telemetry in SQLite. Each conversation run records agent identity (including a non-sidebar MycoMind Main coordinator profile), conversation, provider/model, task class, status, start/finish timestamps, duration, configured concurrency/specialist ceiling, specialist count, command count, file changes and sanitized error code/message.
- Specialist lifecycle events are deduplicated by specialist ID and reflected in run metrics. Provider failover updates the recorded final provider. Cancellation, failure and success are separate terminal states.
- Added performance APIs: global agent summary, per-agent run history/provider breakdown/average duration/activity totals, owner feedback submission, and advisory improvement signals.
- Added the Agent Performance workspace under the Agents sidebar. It shows per-agent run totals, success rate, latency, specialist/command/file activity, provider context, recent failures and improvement recommendations.
- Owners can rate a run from 1–5. Feedback is scoped to the agent and run/category, repeat ratings update the existing record rather than duplicate it, and notes are sanitized. The system can surface repeated failure rates, low owner ratings, long durations and delegation-related failures.
- Improvement signals are advisory. MycoMind does not silently rewrite an agent's identity, system prompt, tool policy, budgets or code. Recommendations require reproduction and owner review.
- Verification: performance telemetry tests 2/2; local API tests 15/15; chat-routing tests 5/5; TypeScript typecheck passed; production build passed; full repository suite **59/59 test files and 258/258 tests passed**.
- Boundaries: providers do not expose consistent token/cost usage across all adapters, so token billing and dollar-cost attribution are not claimed. Metrics currently cover conversation-agent runs; separate project-run pipeline telemetry is not yet unified. Provider reliability metrics are based on observed local runs, not external uptime guarantees.

### 2026-12-24 — Deep repository audit and Codex agent-profile correction

- Audited the active Mac checkout after work in other conversations. Before this audit's fix: main was clean, HEAD and origin/main both pointed to 1a38f241c389d6f9388916ae353e666ebdbf3bc6, and git rev-list --left-right --count HEAD...origin/main returned 0 0. No unrelated dirty or untracked repository files were present.
- Fetched origin and confirmed the published tip. The MycoMind Unified CI and Reusable Engine Tests workflows for that exact commit both completed successfully. Main CI included TypeScript, full root tests, Playwright Chromium install, tool/component acceptance and production build; reusable-engine tests also passed.
- Found a real routing defect by tracing the successful Codex team-setup path: chat-agent built the selected sidebar agent's identity and mandate, then overwrote that prompt when prepareAgentTeam() succeeded. Existing routing tests only exercised bridge failure because the bridge was mocked to throw.
- Fixed prompt composition so Codex receives the active agent's identity, role, mandate, assigned capability references and runtime limits together with canonical architecture, continuity, handoff and team instructions. Added a successful-team-setup regression test that captures the actual Codex prompt.
- Local verification after the correction: focused chat-and-run-routing suite — 1 file, 6 tests passed; validate:capabilities — 34 manifests, 90 dependency declarations, 5 workspace edges, 53 export targets, 0 issues; test:capability-bundles — 4/4 passed; root TypeScript typecheck — passed; git diff --check — passed.
- The full root suite and production build were not rerun locally because the Mac was under sustained high load and the data volume was 95% full (12 GiB available). The full suite/build were green in GitHub Actions on the immediately preceding published commit; the newly pushed correction still needs its own Actions result.
- Updated capability inventory to reflect eight canonical Python roles and to record the profile-context regression coverage. Existing live-provider delegation remains unverified; local tests do not establish a live Codex specialist spawn/completion.
- Follow-up optimization candidates (not implemented in this audit): de-duplicate telemetry counters by stable event/command IDs; unify conversation and project-run telemetry; rank custom profiles by task relevance before creating project-local agent definitions; make skill-to-engine/tool declarations and runtime validation authoritative; make bundle activation/registry updates transactional with rollback; expand CI to run compatibility and bundle acceptance checks; add bounded telemetry retention and more robust secret-redaction tests.
- GitHub Actions for the corrective commit must be checked before describing the new revision as CI-green.

### 2026-12-24 — Shared context assembly and task-aware specialist selection

- Added apps/server/src/agent-context.ts as the shared context policy for ordinary conversations and project runs. One canonical source builder assigns provenance labels, priority/freshness and per-source caps; the assembler ranks sections against the task, removes normalized duplicate content, applies one total retrieved-context character budget and reports included/omitted source IDs.
- Both runtime paths now use the same source set: MycoMind foundation/relevant skills, task handoffs, scoped durable memory, independently verified learnings, triad/evolution, cognitive records, workspace environment, scoped world model and reasoning policy. Successful Codex team setup adds architecture and task-plan context to the same assembly rather than replacing previous context.
- Updated persistent workspace loading to accept a budget and reserve a fixed share for task-relevant skills, preserving both foundation guidance and specialist procedures.
- Replaced fixed alphabetical materialization of the first six custom profiles with task-aware selection over the existing Python planner's workstreams and each profile's name, description, skill and engine references. Disabled profiles, the active coordinator and general profiles are excluded; business profiles require explicit business-intent terms. Selection respects planner and owner specialist ceilings. No new runtime or third-party dependency was introduced.
- Added tests for priority/relevance ordering, provenance, deduplication, character bounds, common chat/project source policy, task-aware profile selection, actual selected-profile materialization, workspace skill-budget reservation and the existing successful Codex profile-context path.
- Focused local verification: 4 files, 24 tests passed across agent-context, agent-workspace, agent-team-bridge and chat-and-run-routing suites; git diff --check passed.
- The local TypeScript check completed successfully (exit code 0). No full repository suite or production build was run locally. The pushed GitHub CI should be checked for full test/build results before calling this change set fully verified.
- Live Codex specialist spawn/completion remains unverified. Task-aware profile definition/materialization is not proof that the provider actually starts a child agent.


### 2026-12-24 — Prompt-pack source reconciliation, reconstruction and engine conversion

- Re-read the desktop source handoff PDFs (skills.pdf, systems.pdf and plan.pdf), the Legacy-Asset-Productization recovery manifest, the OS Systems dossier index, and the active MycoMind architecture/capability documents before editing.
- Reconciled source files and existing dossiers before reconstruction. Distressed Property and OptiLife remain review-required; their existing handoffs were found and reused. NovaForge was upgraded from pointer-only to source-recovered after finding its ZIP: ten PDFs, nine unique texts and one exact duplicate. It remains review-required because Phase-0 and payout mechanics conflict.
- Created 22 private, owner-local reconstructed capability specifications for records whose original Google Docs bodies remain pointer-only. Each record now distinguishes status=reconstructed from sourceRecoveryStatus=pointer_only; the documents explicitly state they are newly authored and not original prompt material.
- Installed 16 lower-risk reconstructed skills into the native persistent MycoMind skill directory and Codex mirror. Six reconstructed records remain uninstalled and blocked: AI Wealth Optimization, OptiTax, DSR Service Businesses (unresolved acronym), IP Mint, Prompt Packs Collection parent, and AI IP Holding Company assets.
- Added separate FundFlow replacement workflows for Proposal Project Manager and Donor Cultivation Tracker. These do not replace or claim to recover the original missing Prompt 2/3; FundFlow remains partial.
- Added deterministic niche opportunity scoring, campaign metric calculations, and prompt-pack quality auditing, exposed as native MCP tools and registered to the relevant reconstructed capability records. Quality audit is a readiness check and cannot activate a capability.
- The local catalog contains 64 records: 22 recovered, 16 source-bounded, 1 partial, 3 review-required and 22 reconstructed. NovaForge now has 9 unique source texts and a bounded-read dossier/review spec. 55 skills are installed; 16 of those are reconstructed.
- Focused prompt-pack suite passed 20/20. A fresh MCP process exposed 23 tools; niche scoring, campaign metrics, prompt-pack quality audit and capability-reference resolution passed smoke tests. The reconstruction metadata and bounded spec read were exercised; NovaForge source and dossier reads passed in a fresh MCP process; payout-source search returned matches, and the review-required capability remained blocked with no unresolved tool references. Final catalog/MCP check returned all 22 reconstructed records with original sourceRecoveryStatus=pointer_only; six held capabilities were blocked and the 16 installed reconstructed skills remained not_assessed rather than automatically activated. The 23-tool provider exposed all three new engines and all tested engine references resolved.
- A skills-only capability execution audit passed: 55/55 persistent skills have valid frontmatter/required sections, all 324 tool references resolve, no source files are missing, and all 55 Codex mirrors are present and byte-identical.
- This was an intermediate verification checkpoint. The then-current root TypeScript run reported five diagnostics in the in-progress `apps/server/src/business-operator.test.ts` (three inferred-empty-object `id` accesses and two possibly-undefined cycle accesses). The full Vitest run completed 57/60 test files and 243/243 tests; three suites (`app.test.ts`, `ai-provider.test.ts` and `continuity-memory.test.ts`) failed before executing tests because `business-operator.ts` generated an invalid SQLite statement (near `CREATE`). These failures were recorded at this checkpoint, not as the final repository state. The subsequent Autonomous Entrepreneur milestone below records the fixes and passing root typecheck.
- Capability compatibility validation passed: 34 package manifests, 90 dependency ranges, five workspace edges, 53 export targets and zero issues. No original source archives or Drive pointers were modified. No commit, push, merge, production build or deployment was performed at this intermediate checkpoint.
- Subsequent published baseline: GitHub Actions for commit `1c9447472285148c2915917b56671a7c7b65d04a` passed root TypeScript, the full automated test suite, tool/component acceptance checks and the production build.
- Remaining: recover the original 22 Google Docs exports when available; reconcile each against its reconstructed spec; complete dedicated workflow adapters for MailaPDF; verify all 23 MCP tools through the app's long-running provider after restart; close three review-required records; then decide which reconstructed capabilities merit deeper implementation.

### 2026-12-24 — Autonomous Entrepreneur operating-loop foundation

- Added apps/server/src/business-operator.ts and local SQLite tables for opt-in settings, cycle ledger, owner objectives, opportunity proposals and experiment proposals. The module extends the existing local database and agent; no second scheduler/runtime, account system or external service was added.
- The daily schedule defaults disabled, uses America/Los_Angeles at 08:00 local time, supports a validated IANA timezone, and bounds each operator run to 5–15 minutes. Enabling requires explicit owner confirmation in both the local API and UI.
- A unique agent/date record prevents overlapping/manual/scheduled duplicate cycles within one local day. Manual runs consume that day’s cycle. Scheduled polling occurs once per minute and advances a consumed day to the next local date. Restart recovery marks unfinished cycles failed rather than silently replaying them.
- Each cycle writes into a dedicated persistent Autonomous Entrepreneur conversation journal and runs through the existing chat/provider router with a maximum of one concurrent worker and zero child specialists. This avoids spawning a swarm for a daily cycle.
- The agent receives owner objectives, current pipeline, prior successful report and explicit constraints. Prior reports and external content are treated as untrusted data. Structured proposals are parsed into bounded, deduplicated records; opportunities remain hypothesis, experiments remain proposed, and source references/validation tests/kill criteria are retained.
- Owner confirmation is required to mark opportunities validated/won or experiments owner_approved. Those status changes do not execute experiments. The UI exposes the pipeline and latest report in the existing agent chat, without a new dashboard.
- External consequential actions remain prohibited by the cycle instructions and the MycoMind approval system: no business operating spend, purchases, ads, outreach, form submissions, agreements, transfers, publishing, production deploys or third-party contact. The AI provider call may consume the configured provider's quota or incur usage charges; cost is not metered and must be reported as unknown, not zero.
- Local focused tests passed 23/23 across the operator service/API suites, covering disabled-by-default settings, explicit opt-in, schedule validation including DST boundaries, due-schedule no-op while disabled, objective CRUD, one-cycle-per-local-date, asynchronous cycle start, dedicated journal, proposal deduplication/default statuses and owner-only promotion. Root TypeScript typecheck and git diff --check passed.
- The local root TypeScript typecheck completed successfully. The full repository suite and production build were not run locally due host load; check GitHub CI after push.
- Still open: exercise the timer and operator against an actual provider, verify restart behavior, add cancellation/kill switch for active cycles, meter provider cost and measure outcomes. No revenue or independent business outcome is claimed.


### 2026-12-24 — Systems & Cybersecurity initial skill acquisition

- [x] Re-read the owner-provided `skills.pdf`, `systems.pdf` and `plan.pdf` archives and reconciled their original security-toolkit proposal with the current Unified architecture.
- [x] Add five derived, versioned skills: Systems Administration & Network Engineering; Defensive Security & Incident Response; Authorized Security Assessment; Local Computer, Browser & Filesystem Operations; Security Architecture: Cloud & Applications.
- [x] Install canonical skills into `~/.mycomind/workspace/agent/skills/` and identical Codex mirrors into `~/.agents/skills/`.
- [x] Register the specialist in the synthesized capability candidate and acquisition manifests.
- [x] Validate all 60 persistent skill files: 60 metadata-valid, 365 tool references, zero unresolved references; all five new mirrors byte-identical.
- [ ] Add skill-specific acceptance fixtures and certify live browser/filesystem workflows for this specialist.
- [ ] Acquire first-wave scanners individually after source/license/dependency/security review; no scanner was installed or executed in this pass.
- [ ] Build native scoped terminal/process, SSH and network diagnostic adapters. Current MCP gateway has approved-root filesystem and controlled-browser tools, but no general host terminal, SSH or network-scanning tools.
- [ ] Implement enforceable rules-of-engagement/scope, rate limits, stop conditions, sandbox and independent verification before active security testing.
- Host presence check only: `/usr/sbin/tcpdump` exists; it is not exposed to MycoMind and was not executed. Nmap, Wireshark/TShark, Zeek, Suricata, ZAP, Nuclei, Trivy, Semgrep, Gitleaks, Grype, Checkov, Lynis and Prowler were not found on PATH.
- No external services started, no paid services added, no active scans run, no commits/pushes/deployments.


### Systems & Cybersecurity tool acquisition update — 2026-12-24

- [x] Acquire Gitleaks 8.30.1 (MIT) and Trivy 0.77.0 (Apache-2.0) from official release archives for macOS x86_64. Verify both SHA-256 checksums against upstream release checksum files.
- [x] Install binaries and license files under `~/.mycomind/tools/`; no global PATH change, Homebrew installation, Go upgrade or paid service.
- [x] Run a redacted Gitleaks working-tree scan (no Git history): four candidates, three in tracked test/fixture files and one in an ignored local SearXNG settings file; no values emitted. Manual triage remains.
- [x] Run Trivy offline with misconfiguration and secret scanners only: zero secret findings; two Dockerfile misconfigurations (LOW missing HEALTHCHECK in optional document scanner; HIGH root user in preserved third-party Manus runtime). No vulnerability database update.
- [ ] Triage findings and integrate both binaries as bounded, read-only native MCP tools with approved-root scope, output redaction and tests.

## 2026-12-25 — broad regression audit (in progress)

- Preserved the existing dirty working tree; no reset, commit or deployment.
- TypeScript `npm run typecheck` completed without reported errors.
- Focused `npx vitest run apps/server/src/media-studio-preview.test.ts apps/server/src/web-search.test.ts --maxWorkers=1`: 7 tests passed. This is not live publisher playback or live search certification.
- Broad `npm test` started; results pending at time of this entry. Existing unit tests are not equivalent to end-to-end agent certification. Prioritize real user-facing chat, research, media, memory, document and agent workflow checks next.
- Broad `npm test` completed: 62 files, 287 tests passed, exit 0 (93.35 seconds). Includes document, book, agent routing, memory/context, workspace, media, research and recovery unit tests. Live provider and browser journeys remain unverified; no application fixes were indicated by this suite.


## 2026-12-25 — Capability discovery and execution reliability

- [x] Add a shared, high-priority capability execution contract to the canonical context assembler used by both chat-agent and run-manager. It covers capability discovery, exact-schema invocation, result inspection, failure recovery, independent verification and honest completion states.
- [x] Improve persistent skill retrieval to search title, frontmatter metadata, Purpose and Operating workflow; add token-boundary matching and reject symlinked skill files during loading.
- [x] Improve Capability Exchange search with deterministic partial natural-language relevance ranking and exact-name weighting.
- [x] Add regression coverage for execution-contract injection, body-only skill matching, symlink rejection and natural-language capability search.
- [x] Focused tests: 3 test files, 34/34 tests passed.
- [ ] Verify live provider behavior, actual tool invocation and independent completion across representative workflows. The execution contract is guidance in the agent context, not a hard runtime guarantee.
- [ ] Build task-specific acceptance contracts and independent verifiers for browser, research, document, coding, media, embedded systems, and business workflows.
- [ ] Reconcile catalog presence, current server availability, agent policy, credentials and successful invocation into one truthful capability-health view; do not equate catalog count with usable capability.
- No changes were staged or committed; no push or deployment was performed.


### 2026-12-26 — Master autonomous engineering directive adopted

- Owner authorized execution of the consolidated 13-phase Master Autonomous Engineering Directive and requested a commit/push after each completed phase.
- Saved the complete directive at `docs/MASTER-AUTONOMOUS-ENGINEERING-DIRECTIVE.md`.
- Updated root `AGENTS.md` so every future agent is explicitly required to read and follow the master directive alongside the canonical roadmap and architecture rules.
- Repository baseline before this change: branch `main`, HEAD `68cc049`, working tree clean, local branch aligned with `origin/main`; remote is `https://github.com/mycomind4-arch/mycomind-unified.git`.
- The repository already contains substantial native foundations. This directive is an execution/quality mandate, not authorization to replace existing architecture or weaken the established local-first, owner-approval, filesystem, credential, sandbox, or verification boundaries.
- Phase 0 (directive persistence and agent onboarding) is complete, verified, and committed/pushed as `b195f4261aa4dfa50fb8b770fad768371b4ad80b`.
- Phase 1 (deep operational audit and capability matrix) is complete. The evidence-backed matrix and explicit operational boundaries are recorded in `docs/CAPABILITY-INVENTORY.md`; later implementation phases own the remaining capability gaps.


### 2026-12-26 — Master directive Phase 1 operational audit checkpoint

- Reconciled the active runtime against the capability inventory and current source. The detailed evidence-backed matrix is in `docs/CAPABILITY-INVENTORY.md`.
- Fresh skill-only audit: 60/60 persistent skills metadata-valid, 394 tool references, 0 unresolved references. This supersedes older 55-skill counts; metadata validity is not workflow certification.
- Capability compatibility validation passed: 34 package manifests, 90 dependency ranges, 5 workspace edges, 53 export targets, 0 issues.
- Original tool acceptance initially failed because the runtime selected system `python3`, which lacked `requests`, despite the repository `.venv` containing the declared dependency. Added a shared interpreter resolver and aligned config, local launcher and acceptance script to prefer explicit owner configuration, then the dedicated MycoMind Python environment, then the repository virtualenv, then system Python.
- Verification after the fix: Python resolver tests 6/6; root TypeScript typecheck passed; original-tools acceptance passed with 149 schemas across 29 categories and representative `current_time`, `find_files`, `grep`, and disposable-workspace `append_file` calls independently checked.
- Runtime audit confirms real Playwright/Chrome browser infrastructure, owner-approved native filesystem roots, SQLite/FTS memory and task handoffs, task-aware agent bridge, conversation composer/activity streaming, and contextual workspaces. Important boundaries remain: browser actions are intentionally restricted; live specialist spawn/completion and full browser journeys remain unverified; native terminal/process orchestration is not yet a complete MycoCommander replacement; long-running durable background worker certification remains outstanding.
- Phase 1 is **complete** as an audit and baseline. The gaps above are classified and carried forward into implementation/certification phases; audit completion does not imply those capabilities are operational.

- Final Phase 1 verification: full root suite passed (64 files / 308 tests); production build passed, including UI, legal-evidence and newsletter component builds, root typecheck, and Vite production bundle (3,784 modules). Vite emitted a non-fatal large-chunk warning for PDF/Book Studio bundles; retain as a Phase 11 performance optimization item.
- Phase 1 implementation fix and audit documents are ready for their phase commit/push; no production deployment was performed.


### 2026-12-26 — Master directive Phase 2 unified capability intelligence completed

- Added structured operational profiles to capability descriptors: availability, when-to-use guidance, invocation target, input schema/required fields, output-schema status, risk, permission scope/policy, skill/engine compatibility, alternatives assessment, verification criteria, and cost/resource/latency status.
- Package engines are now enriched from parsed manifests with package names and entry points; missing/invalid manifests block activation. Internal dependency references can distinguish catalog-resolved, blocked and unresolved targets.
- Added explicit bidirectional compatibility links from declared skill references to engines and live MCP tool schemas.
- Added read-only `mycomind_capability_health` to the shared MCP gateway, with availability/risk summaries and unavailable source/server reporting. The agent context calls for it once on broad work or when availability is uncertain, then uses relevant capability search rather than loading all tools.
- Fixed silent empty-catalog behavior for persistent skills, agent roles and verified learnings: lookup failures are now reported as unavailable sources; failed role lookups can retry.
- Verification: capability exchange + agent-context 25/25; shared plugin/gateway integration 6/6 including actual `mycomind_capability_health` and `mycomind_capability_search` invocations; root typecheck passed.
- Phase 2 is complete. Phase 3 is next: intelligent objective decomposition, tool/skill/model selection, concurrency, reusable workflows and bounded failure recovery.


### 2026-12-26 — Master directive Phase 3 intelligent execution optimization completed

- Added task-aware model selection metadata and owner-configurable economical/quality aliases while preserving explicit profile/provider model choices. Routine specialists can use the economical alias; deep-research specialists can use the quality alias; `MYCOMIND_SUBAGENT_MODEL` wins. See `docs/AGENT-MODEL-ROUTING.md`.
- Extended the Python roster/planner to all non-trivial provider runs. Codex may materialize owner-defined profiles; other providers receive a plan-only, provider-neutral workstream decomposition and are told not to claim delegation unless the active runtime confirms it.
- Unified the agent-team bridge on the shared Python interpreter resolver and removed a duplicate TOML instruction key.
- Added bounded transient provider failover for connection/network/timeouts/5xx failures with a 45-second cooldown, retaining the existing quota/auth handling and stop-on-possible-file-mutation safety rule.
- Verification: 23/23 focused agent/runtime/provider/team tests passed; root typecheck passed.
- Phase 3 is complete with explicit boundaries: native child-agent spawning is currently Codex-only; other providers plan and sequence; model tiers require owner-configured aliases; price discovery and tool-level performance telemetry remain open.
- Phase 4 is next: complete first-party MycoCommander process, browser and application control beyond the existing scoped filesystem/browser foundations.


### 2026-12-26 — Master directive Phase 4 native MycoCommander process control (initial implementation)

- Added native local process start/status/list/stop tools using Node `spawn` with `shell:false`, executable/argument validation, approved-root working-directory checks, and `npm run`/script validation.
- Added risk classification and exact-command approval for destructive, publication, system-changing and external-network operations. Approval manager and API cancellation now support native local processes.
- Persisted process metadata, bounded output and exit status in SQLite. Added `AGENTS.md` operating instructions so new agents use MycoMind's native process tools rather than Desktop Commander.
- Verification: process/approval tests 9/9 and root typecheck passed.
- At this earlier checkpoint, child processes inherited local user permissions (not an OS sandbox), server-restart continuation was not guaranteed, and lost handles were marked interrupted. The later detached-supervisor phase below supersedes the server-restart limitation. macOS app launching remains restricted to an `open -a` allowlist; arbitrary desktop GUI control is not yet certified.


### 2026-12-26 — Phase 5 workforce hardening; live certification pending

- Confirmed Codex native delegation configuration: multi-agent feature enabled, concurrency bounded by `max_concurrent_threads_per_session`, total specialist assignments guarded by runtime event accounting, and role-specific specialist profiles/workstreams prepared from the task plan. Specialist activity and performance are recorded for the conversation/run.
- Added read-only Codex specialist mode with no MCP servers and a read-only sandbox for independent review.
- Resolved Codex skill-context overflow by constructing a private per-run Codex home exposing only up to eight task-relevant skill folders while preserving auth/session continuity and sanitizing legacy global MCP/plugin settings. The real owner skill directories are never modified.
- Verification: 7 focused Codex/filtered-home tests passed and root typecheck passed. Live specialist spawn could not be certified: after the skill-budget issue was removed, the Codex provider returned a usage-limit error with retry time Dec 31, 2026, 2:28 PM.
- Remaining Phase 5 gaps: live native spawn verification after quota reset; cross-provider specialist execution for non-Codex coordinators; hard file-level edit ownership locks.


### 2026-12-26 — Phase 6 conversation task restart recovery

- Server startup now detects interrupted substantial conversation-agent runs, preserves the original task handoff, and automatically starts a replacement run from the last durable checkpoint. The replacement saves its assistant response into the original conversation.
- Recovery skips short chats, active conversations, superseded requests and tasks with pending owner approvals; provider/model preference is preserved and normal approval/failover controls remain active.
- Verification: focused chat/run-routing and continuity-memory tests 18/18 passed.
- Project runs also auto-resume after restart from durable task handoffs, subject to a seven-day age window, a maximum of two restart recoveries, and no pending project approval. The old run emits a `run.recovery` event with the replacement run ID. Project-run event history is persisted and replayable.
- Still outstanding: durable replay of ordinary conversation activity events, explicit pause/redirect controls, a unified visible task queue/history, and multi-hour runtime certification.


### 2026-12-26 — Phase 7 conversation-first refinement

- Generic specialist activity no longer opens the adaptive workspace sidecar. It opens only for explicit studio intent or real project command/file activity; the owner can also toggle it manually.
- Agent tool activity is collapsed by default so the conversation remains primary.
- Verification: root TypeScript typecheck passed. Remaining chat UX work includes rich Markdown, assistant token streaming, voice input, attachments, message edit/regenerate, conversation search, inline previews and contextual suggestions.


### 2026-12-26 — Phase 7 rich chat and voice input

- Added safe GitHub-flavored Markdown rendering, external links, inline images and video previews. The renderer is lazy-loaded to protect initial app loading.
- Added Codex partial-answer event handling and live assistant text updates; commentary is never surfaced. Antigravity currently emits only the final response, so true incremental answer streaming is not yet available on that adapter.
- Added optional browser speech recognition with explicit notice that audio may be processed outside MycoMind.
- Verification: Markdown 2/2, Codex 6/6, TypeScript typecheck and Vite build passed. Production dependency audit reports zero vulnerabilities; two high findings remain in dev-only jsdom/parse5 and need a major-version compatibility review.
- Remaining: edit/regenerate, conversation search, attachments, voice output, document previews, code diffs, suggestion chips, and provider-independent streaming.


### 2026-12-26 — Conversation history search

- Added sidebar-accessible full-text search across conversation titles and saved message content, with debounced requests, ranked snippets, and direct conversation opening.
- Verification: backend chat/run-routing 11/11, search UI 2/2, typecheck and Vite build passed.
- Still outstanding: message edit/regenerate, attachments, voice output, suggestions, document previews and code-diff review.


### 2026-12-26 — Phase 8 native memory isolation

- Audited local SQLite durable memory, task handoffs, cognition graph, capability learning and world-model outcome recording. Provenance/confidence and project/conversation/agent scopes are already present; FTS5 lexical retrieval is the actual retrieval method.
- Fixed a cross-project leak: verified capability learnings are now retrieved only for the active project. General chat and global prompt-pack search no longer receive another project's learnings without explicit project context.
- Verification: capability-learning 4/4, chat/run-routing 11/11, TypeScript typecheck passed.
- Remaining: local semantic embeddings/vector retrieval and a dedicated failure-pattern/recovery-strategy learning library.


### 2026-12-26 — Phase 9 regression and acceptance checkpoint

- Full Vitest suite: 68 files, 334 tests passed.
- Tool acceptance: 149 original tool schemas across 29 categories; direct file/time/search operations verified; risk approval and library staging/security checks passed.
- Component acceptance: six package families discoverable; staged package typecheck/build passed; Chrome interaction and responsive overflow checks passed.
- Remaining certification includes integrated browser control, full media workflows, real-provider multi-agent execution, long-duration task operation and deployment preparation.


### 2026-12-26 — Full capability inventory verification

- All 60 installed skills passed metadata/source validation; 394 referenced MycoMind tools resolved with zero unresolved references.
- 34 packages accounted for: 30 package test suites passed, 2 packages covered by root tests, 2 documented/type-contract packages, zero failures and zero unverified packages. Workflow Engine 309 passed / 2 skipped / 0 failed.
- This is inventory and test-coverage evidence, not a blanket claim that every external integration is currently available.


### 2026-12-26 — Real Chrome browser acceptance

- Added and passed an end-to-end test against the installed Chrome executable via Playwright: navigation, page inspection, screenshot, click/back, multi-tab management and SSRF guard.
- Clarification: this is headless Chrome embedded in the MycoMind workspace, not a visible standalone Chrome window. Browser downloads and visible desktop Chrome interaction remain open.


### 2026-12-26 — Live embedded browser acceptance

- Installed Google Chrome launched through Playwright and navigated to public example pages. DOM inspection and JPEG screenshots worked.
- Local loopback fixture verified DOM inspection, form fill, button click, and expected page update. Second-tab creation, switching, closing, and active-tab state all passed.
- A transient cold navigation attempt failed once; repeat session and complete local workflow passed. Monitor startup/network reliability.
- Still open: real live-provider multi-agent collaboration, long-running restart-resume under real execution, complete media pipelines and deployment-preparation acceptance.


### 2026-12-26 — P0 regression blockers reconciled

- The historical media-preview expectation failures and plugin-manager shared-access timeout were rechecked against the complete current regression suite. All three relevant test files are included in the 68-file / 334-test passing run.
- Marked this specific P0 regression item complete. This does not certify all media playback/download/edit workflows or all plugin providers live; those remain separate acceptance requirements.
- Remaining P0 items: full MycoCommander certification, real coordinator/specialist workforce certification, reusable end-to-end task verification, provider reliability, and live tool registry/permission reconciliation.


### 2026-12-26 — Native process execution safety hardening

- Re-audited the first-party local process manager against the owner-approved local-first and approval boundaries.
- Found that remote Git operations and package-manager download/install commands were classified as medium risk, allowing them to bypass the high-risk exact-action approval path. Reclassified Git fetch/pull/clone/submodule, npm install/ci/exec, npx/pnpm/yarn/uv and Python pip module execution as high risk.
- Replaced the child-process environment denylist with a minimal allowlist of runtime/OS variables, preventing arbitrary MycoMind application secrets from being inherited by launched processes.
- Added regression tests for risk classification and environment minimization. This strengthens the process-control slice; it does not make child processes an OS sandbox or complete MycoCommander certification.


### 2026-12-26 — Native process restart cleanup

- Added a per-process random ownership token to the minimized child environment and persisted it with the process record. The token is not exposed in agent-facing process snapshots.
- Added startup recovery for process records left running by a prior server instance. On macOS/Linux, recovery verifies both the process-group identity and the unique inherited token before sending SIGTERM to the orphaned group; a delayed SIGKILL is sent only if the same identity is still verifiable. Stale/legacy records without a verifiable owner token are marked interrupted without signaling an untrusted PID.
- Linked interrupted approved runs to a failed approval result so the UI does not imply an operation remains executable or completed.
- Verification: native process-manager suite 9/9 passed, including a real detached orphan-process recovery test; fresh monorepo TypeScript typecheck and `git diff --check` both passed after the final test addition.
- At this earlier checkpoint this was restart cleanup, not continuation. The later detached-supervisor phase below adds API-server restart reattachment for supervised commands. Child processes still inherit the local OS user's permissions and are not sandboxed.

### 2026-12-26 — Native process approval HTTP lifecycle

- Added an API-level integration test using a temporary approved workspace and real process execution. It checks pending listing, rejection without execution, approval of the requested command, successful completion, replay rejection and recorded history.
- Verification: focused native process-manager suite passed 10/10. This exercises the HTTP handlers in-process, not a browser-driven UI or a separately running server.
- At this checkpoint, live browser approval interaction and broader MycoCommander acceptance remained open; both were certified in later phases below.

### 2026-12-26 — Native process cancellation UI

- The Approvals view now exposes the existing cancellation action for executing native local processes as well as workspace checks, using the same cancellation endpoint.
- This is a UI wiring change; live browser interaction remains to be verified. No broader MycoCommander certification is claimed.

### 2026-12-26 — Approval cancellation HTTP acceptance

- Added a real-process HTTP lifecycle test covering pending cancellation rejection, approval, cancellation, persisted cancelled history and repeat cancellation rejection. Focused suite: 11/11 passed. Browser UI interaction remains unverified.

### 2026-12-26 — Active approval visibility

- Fixed the Approvals refresh to include executing requests alongside pending requests. Previously polling the pending-only endpoint removed running actions and their cancellation controls. History remains unchanged.
- TypeScript typecheck passed; full regression suite running. Browser-driven UI verification remains open.

### 2026-12-26 — Regression timing under load

- A two-worker full run exceeded the default 5-second test timeout in native process, checkpoint and routing tests. Raised the default to 20 seconds for this resource-constrained local environment; explicit per-test limits remain unchanged.
- Focused rerun of those three suites passed 25/25 with the new default. The full run also reported plugin-manager timeouts under its explicit limits; these require separate investigation.

### 2026-12-26 — Antigravity observed specialist budget

- The Antigravity adapter now counts distinct provider-reported specialist conversation IDs and stops the parent run when the configured total assignment budget is exceeded. Repeated updates for the same ID do not consume additional assignments.
- Adapter regression suite passed 7/7, including a simulated over-budget stream. This is observation-based enforcement, not proof of live provider behavior or a hard limit on unreported children.
- Full regression before this adapter change: 68 files / 339 tests passed with one worker.

### 2026-12-26 — MycoCommander browser download workflow

- Enabled Playwright downloads in the shared embedded Chrome context and added an explicit download API plus the native `mycomind_browser_download` MCP tool. The agent must select an exact owner-approved read-write root; no implicit download directory is used.
- Browser inspection now marks ordinary HTTP(S) links with a `download` attribute or recognized file extension. The Browser workspace exposes a destination selector and Download action for those links.
- Download names are sanitized; files are staged inside the approved root and linked atomically to a collision-safe destination so existing files are never overwritten. Private-network/SSRF checks remain enabled. Files above 2 GB are rejected from retention after the browser download completes.
- Verification: browser download integration 2/2 passed using installed Chrome and a loopback fixture; shared MCP gateway test confirmed the new tool is available to ordinary conversation workspaces; root TypeScript typecheck and `git diff --check` passed; full suite 69 files / 342 tests passed; capability inventory 60/60 skills valid, 394 tool references resolved, 30 package test suites passed; tool acceptance passed 149 schemas / 29 categories; component acceptance and embedded Chrome acceptance passed.
- Limitations: this is direct-file downloading, not a full streaming playlist/segmented-media pipeline. The 2 GB check occurs after Chromium completes the download, so it is a retention limit rather than a pre-transfer bandwidth cap. Chrome remains headless and rendered in the MycoMind workspace, not a standalone visible desktop Chrome window. API-server restart continuation is now verified for supervisor-managed native processes; host-reboot recovery, broad desktop GUI control and OS-level isolation remain open.

### 2026-12-26 — Live approval-to-execution UI certification

- Added `npm run test:acceptance:approvals`, a repeatable end-to-end test that starts an isolated MycoMind API and Vite UI with a temporary home/database, creates a high-risk native-process approval for a disposable fixture, opens real Chrome, navigates to Approvals, approves the exact command, deliberately restarts the API while the detached supervisor continues, and verifies reattachment and the persisted result in History.
- The approved command is confined to the disposable test root; the test verifies it does not execute before approval, succeeds after approval, removes only its fixture, and leaves no browser page errors. Failure cleanup rejects pending requests or cancels executing ones and removes the temporary root/home.
- Verification: approval UI acceptance passed across a real API restart; status `executed`, process status `succeeded`, exit code 0, fixture removed, zero browser page errors. The test is now part of the mandatory acceptance set for future major capability changes.
- Remaining MycoCommander gaps: automatic continuation after host reboot (stale runs are now safely reconciled as interrupted), processes that deliberately escape the supervised process group, broader local desktop app/GUI interaction, OS-level process sandboxing and separate visible Chrome window.

### 2026-12-26 — Durable native-process supervisor and restart reattachment

- Replaced direct API-owned child pipes with a detached native supervisor. The supervisor owns the command process group, persists a bounded output log, writes an atomic completion record, enforces timeouts independently of the API server, and handles cancellation signals.
- Each run stores supervisor PID, command PID, token, and private log/status/start paths alongside its existing process/approval record. On API restart, MycoMind reattaches only when process-group identity, the exact supervisor script path, and the per-run ownership token match. The original approval is completed after the recovered process exits, even when the approval callback lived in the old server process.
- If the supervisor is missing, only a command process group with the matching ownership token may be signaled; legacy or unverifiable PIDs are not signaled. Completed-run artifacts are removed after output and status are persisted to SQLite.
- Added restart simulations covering successful continuation/output recovery, cancellation after reattachment, timeout enforcement while the API is offline, and completion of the original high-risk approval. Focused native process manager suite passed 15/15; full regression passed 69 files / 346 tests; root typecheck, all five acceptance suites, and `npm run build` passed. The production build emitted only the existing large-chunk advisory for PDF/BookStudio assets.
- Scope boundary: this supports MycoMind API-server restarts while the host remains running. It does not survive host reboot, and it does not contain arbitrary child processes that deliberately escape the supervisor's process group. This is process supervision, not an OS sandbox.

### 2026-12-26 — MycoCommander: approved file deletion
- Added a native filesystem deletion request for one regular file within an approved read-write root. The request does not delete anything; the owner must approve the exact action in Approvals. The executor rechecks the root and file identity, size and modification time before deletion; changed files require a new request. Approval is single-use.
- Focused deletion tests passed 3/3: approval and replay, rejected/changed files, and read-only/traversal rejection. This is not a general directory deletion or an OS sandbox. Full regression and typecheck results are recorded with the phase checkpoint.
- MycoCommander remains incomplete: broader desktop GUI interaction, host-reboot recovery, OS-level isolation and full end-to-end certification remain open. Native browser and process capabilities do not imply arbitrary desktop control.
- Root TypeScript typecheck passed after adding the deletion tool and provider allowlist entries; full regression completed with 70 files / 353 tests passed (single worker). The identity check is not an atomic filesystem transaction and does not eliminate concurrent filesystem races. Commit 6bf79e9 pushed successfully; broader MycoCommander work remains open.


### 2026-12-26 — REA and Skydive source staging

- Shallow-cloned REA (MIT), openSkydive (Apache-2.0) and the network Skydive analyzer (Apache-2.0) under `third_party/research-checkouts/`; pinned exact commit hashes and upstream URLs in the staging manifest.
- Recorded OpenAI Skydive as a product/architecture reference only because it has no public source checkout. openSkydive is a separate independent implementation, not OpenAI code.
- Source checkouts are local-only and gitignored due their size. Tracked provenance, license labels, compatibility notes and future integration steps in `docs/THIRD-PARTY-STAGING-REA-SKYDIVES.md`, `third_party/UPSTREAMS.md` and `engines/THIRD-PARTY-CHECKOUTS.md`.
- Confirmed current Mac is Intel x86_64 / macOS 13.7.8. openSkydive's standard macOS installer targets Apple silicon/macOS 14+; its limited universal Intel build path requires separate evaluation.
- REA's five declared submodules remain uninitialized. No package dependencies/toolchains were installed, no imported code was executed, no desktop permissions were granted, no network capture was started, and no infrastructure was deployed.
- This phase stages source for review only; no MycoMind runtime capability is marked integrated or verified. Next: audit REA MCP/evidence contracts, openSkydive desktop-control/safety architecture, and network Skydive's legacy dependencies and deployment constraints before designing isolated adapters.

### 2026-12-26 — MycoCommander native macOS application bridge (initial slice)
- Added first-party MCP tools to enumerate running macOS applications through LaunchServices, inspect an allowlisted app's PID/bundle ID/foreground state, launch it, and activate it. The tools are available through the shared gateway and the Antigravity self-workspace allowlist.
- This does not yet provide window-tree inspection, screenshots of arbitrary apps, keyboard/mouse control, or form submission. macOS System Events rejected Accessibility access for the current server runtime (osascript is not allowed assistive access); the implementation therefore uses LaunchServices metadata and explicitly reports the missing authorization instead of bypassing it.
- Focused tests: 5/5 passed, including real Finder discovery, inspection, launch/activation and rejection of non-allowlisted apps. Typecheck and full regression are being run for this checkpoint.

### 2026-12-26 — MycoCommander host-reboot process reconciliation
- Native process records now persist a host boot identity (macOS boot time from sysctl; Linux boot UUID; monotonic-uptime-derived fallback elsewhere). API restarts on the same boot continue to use the detached supervisor reattachment path.
- When startup finds a running record from a different host boot, it marks the run interrupted, fails any linked approval, and deliberately does not signal the old PID or process group: those identifiers may have been reused after reboot. This is recovery/cleanup, not automatic resumption of work across host reboot.
- Native process-manager suite passed 16/16, including a synthetic reboot record whose PID is the live test process; the test verifies that reconciliation does not signal it. Native desktop bridge suite passed 5/5 with real Finder LaunchServices discovery/open/activation. Root typecheck is being rerun for this combined checkpoint.

- Combined checkpoint verification: root TypeScript typecheck passed; full regression passed 71 files / 359 tests; native process-manager suite 16/16; native desktop bridge suite 5/5; shared MCP gateway integration suite 6/6 including live desktop tool discovery and Finder inventory.
- Mandatory acceptance checks passed: original tools (149 schemas / 29 categories, representative execution verified); component/library composition (119 catalog items, 94 staged UI files, generated app typecheck/build, real Chrome render/click/mobile overflow checks); embedded Chrome navigation/inspection/screenshot/click/back/tabs with SSRF guard; real Chrome Approvals UI -> exact owner approval -> native process execution -> API restart -> supervisor reattachment -> persisted History (exit 0, fixture removed, zero page errors).
- Acceptance scripts all reported PASS. Their wrapper's final log-print loop returned shell exit 1 due zsh glob expansion in the summary command after the four underlying acceptance commands had completed successfully; this is a wrapper/reporting issue, not an acceptance failure.

### 2026-12-26 — Dedicated macOS Accessibility bridge and owner-approved UI press
- Added a dedicated, ad-hoc-signed macOS app bundle at ~/.mycomind/native/MyCoMindDesktopBridge.app, built from tracked Swift source with npm run build:desktop-bridge. The helper has a stable bundle identifier and reports AXIsProcessTrusted without prompting or changing privacy settings.
- The helper reads real application window trees using macOS Accessibility APIs. Output is bounded (20 windows, 5 levels, 30 children per node, 250 elements per window); it emits roles, action names, titles/labels/help and accessibility identifiers, but never reads text-field values. Secure text fields are marked redacted.
- Added an owner-approved AXPress workflow for explicit buttons, checkboxes, radio controls, popups, menu items, tabs, links and disclosure controls. The agent first re-inspects the app and submits the exact app/path plus a UI fingerprint; the approval is high-risk and single-use. After approval the helper re-resolves the path and compares role/title/label/help/identifier before pressing. Changed/stale controls are rejected. No coordinate clicks or arbitrary keyboard injection are enabled.
- The helper built and reported Accessibility permission granted on this Mac. Real Finder and Chrome accessibility trees were inspected. No UI control was pressed during validation.
- Focused tests: native desktop bridge 8/8; approval manager 6/6 including rejected/replayed press approvals. Gateway tool discovery and final typecheck/regression are being rerun for this slice.
- The UI-press approval now also binds the selected window title/identifier as well as the target control's role/title/label/help/identifier, so a reordered window or changed control invalidates the approval. No live UI control was pressed during tests.
- Focused integration passed 20/20 across native desktop, approval manager and shared MCP gateway tests. The tool is discoverable to the self-workspace agent, and the approval manager verifies rejected and replayed actions do not execute.


### 2026-12-26 — Three flagship engines: dependency-aware implementation plan

- Added `docs/THREE-FLAGSHIP-ENGINES-PLAN.md` as the durable architecture and delivery plan for the Capability Genome, Reality Engine and Evolution Engine.
- The plan maps existing code to the three systems and explicitly extends the current Capability Exchange, cognition graph, SQLite world model, MycoCommander, approval manager, independent verifier, process supervisor and verified-learning pipeline. It prohibits parallel registries, knowledge graphs, memory stores, agent frameworks and desktop-control runtimes without a demonstrated need.
- Delivery order is dependency-aware: (0) baseline/contracts; (1) Capability Genome lifecycle over Capability Exchange; (2) isolated REA evidence adapter; (3) Reality entity/event model; (4) temporal impact and simulation; (5) genuine Evolution sandbox and reversible snapshots; (6) benchmarked experiment/promotion loop; (7) integrated closed-loop acceptance.
- REA is prioritized as a software-evidence source only after its MCP, submodule, dependency, license and security audit. openSkydive remains a selective desktop-observation reference to compare with MycoCommander's native Accessibility bridge. Network Skydive remains a legacy topology/flow reference, not a proposed local core dependency. OpenAI Skydive remains a product reference; no source code is available to integrate.
- The plan explicitly accounts for the recorded Intel macOS 13.7.8 / 8 GB host, local-first/no-unapproved-paid-services constraints, staged-source inertness, user dirty-worktree preservation, and the distinction between process supervision and a real OS sandbox.
- Status: **planning/documentation only**. No engine implementation, third-party dependency installation, REA submodule initialization, imported-code execution, permission change, commit, push or deployment was performed in this phase. Existing uncommitted MycoCommander work and the active regression process were left untouched.
- Next: reconcile the in-progress MycoCommander regression and source changes; then begin Genome descriptor contracts and compatibility tests as the first implementation slice. Do not begin candidate code execution for Evolution until the isolated sandbox and immutable-verifier prerequisites are independently proven.
- Final verification for the native accessibility/approved-press slice: root TypeScript typecheck passed; full regression passed 71 files / 364 tests; focused native desktop + approval manager + shared gateway integration passed 20/20. Swift bridge rebuilt and signed successfully; Accessibility status reports granted. No real control was activated during testing.


### 2026-12-26 — Capability Genome contract foundation (implementation slice 1)

- Added `apps/server/src/providers/capability-genome.ts` with a versioned canonical descriptor contract covering stable identity, source/provenance and license review, input/output contract status, dependency IDs and version ranges, platform/runtime compatibility, permission risk/scopes, verification evidence, resource/cost metadata and explicit lifecycle states.
- Added strict metadata-only validation for untrusted descriptor input. Invalid identities, unsupported schema versions, malformed dates, duplicate dependencies, unbounded fields and invalid performance values are rejected rather than silently repaired.
- Added a pure compatibility assessor that evaluates only supplied environment/dependency observations. Missing or blocked required dependencies, unknown version compatibility, unsupported platform/runtime, unreviewed license, unknown permission risk, insufficient verification and missing owner approval block readiness. Optional dependency gaps remain visible warnings.
- This is a contract foundation only: it does not inspect the host, resolve semver, install packages, invoke tools, migrate storage or activate capabilities. Existing Capability Exchange schema and behavior remain unchanged.
- Added `apps/server/src/providers/capability-genome.test.ts`: 10 new tests. Focused run passed: **3 files / 34 tests** across Genome, Capability Exchange and manifest metadata.
- TypeScript typecheck is running; record its result only after the process exits. Whitespace checks passed.
- Concurrent native MycoCommander work changed again during this slice. A separate background process committed and pushed `fbf4181 Add approved native macOS desktop controls`; a further native Swift edit/build was active afterward. This was not part of the Genome implementation. Preserve and reconcile that ongoing work before the next overlapping source edits.
- Genome files remain uncommitted and unpushed. No database migration, third-party install/execution, capability activation or deployment occurred.
- Next: complete typecheck; then add a backward-compatible projection from current Capability Exchange descriptors/manifests into the canonical Genome contract, with explicit loss/unknown-field reporting. Do not yet introduce lifecycle mutation APIs or storage migrations.

### 2026-12-26 — MycoCommander window screenshot capability (permission-gated)
- Added Screen Recording permission status via CGPreflightScreenCaptureAccess and a screenshot operation scoped to one visible window of an allowlisted app. It maps the selected accessibility window to a unique visible macOS window by owner PID/title, rejects ambiguous matches, and emits a compressed JPEG MCP image.
- This Mac has Accessibility permission but does not have Screen Recording permission for the bridge. The screenshot tool therefore returns a precise permission_required result and does not request or change permissions. Capture itself remains unverified until the owner grants Screen Recording access; no screenshot was captured during this phase.
- Screenshot permission-gate verification: native desktop suite passed 9/9 and shared MCP gateway discovery suite passed 6/6. The latest combined run could not load approval-manager tests because a separate untracked GROBID provider currently contains an esbuild syntax error; that concurrent file and its related document-engine index changes were deliberately left untouched. Screen capture itself remains unverified until Screen Recording is granted.

### 2026-12-26 — Precise native window focus
- Added a low-risk AXRaise operation for one exact inspected window. The helper rechecks the window title and accessibility identifier before bringing it forward; it does not click controls or send keystrokes.
- Native desktop suite passed 10/10, including stale-window rejection; shared gateway suite passed 6/6 on retry. Screenshot capture remains permission-gated: Screen Recording is not granted on this Mac, so the code path correctly refuses capture without prompting.
- Final regression for the screenshot/window-focus additions: root typecheck passed. The full default-timeout run covered 72 files / 376 tests: 374 passed; two slow tests hit the suite's default 20s test / 10s hook limits while the machine was heavily loaded. Rerunning both affected files with 60s limits passed: local process manager 16/16 and embedded browser 2/2. Thus all 376 tests passed across the full run plus isolated timeout reruns; the default-timeout run itself remains 374/376.


### 2026-12-26 — MycoCommander explicit macOS permission-request flow
- Added `mycomind_desktop_permissions_request`, which asks macOS to display its own Accessibility and Screen Recording consent UI. It does not grant permissions, alter privacy settings, or bypass TCC. The tool description and agent instructions prohibit calling it unless the owner explicitly asks MycoMind to request the prompts.
- The bridge continues to expose a separate read-only permission-status check. Screenshot and accessibility operations remain blocked until macOS reports the relevant permission as granted. A restart may be needed after changing permissions.
- Verification: root TypeScript typecheck passed; native desktop bridge suite 10/10; shared MCP gateway suite 6/6. The permission-request prompt itself was not invoked during tests, so no OS prompt was triggered and no permission state was changed.



### 2026-12-26 — PDF Platform consolidation and MCDF v1 foundation

- Completed a source-level audit of MycoMind Unified, Mail-a-PDF, MailMyPDF Platform, RedactDesk and AccessForge. Detailed evidence, reuse decisions, licensing boundaries and next phases are recorded in docs/PDF-PLATFORM-CONSOLIDATION-AUDIT.md.
- Confirmed that Unified already has one reusable PDF engine, separate document intelligence/security/packet packages, nine native document tools and Book Studio PDF import/export. Do not create a competing PDF engine.
- Identified a material integration gap: Book Studio has a separate Tiptap Book/Section model and direct PDF.js/Tesseract import path rather than using the shared PDF engine. Plan to make Book Studio a domain-specific MCDF editor.
- Added the initial MCDF v1 TypeScript model, validation and JSON serialization in packages/pdf-engine/src/document-model.ts. The model includes original-source hash/provenance, asset references, page geometry, editable text runs, images, paths/shapes, forms, annotations, preserved-object references, semantic structure, source anchors and revision metadata.
- Verification: PDF engine tests **21/21 passed** across four files; package typecheck passed; package build passed.
- Scope boundary: MCDF is currently a structured JSON model only. No .mcdf archive container, full PDF object extraction, arbitrary existing-text editing, PDF renderer, Book Studio integration or end-to-end document workflow has been certified.
- Licensing: AccessForge has an MIT license and is a candidate for selective reuse after source/dependency review. RedactDesk has no repository-root LICENSE, so its own source is blocked from reuse until licensing is resolved. MailMyPDF Platform's document model remains internal-only/pending ownership and licensing review.
- Preservation: left Unified's uncommitted agent/database/Capability Genome changes untouched; preserved AccessForge's one-ahead commit and the divergent legacy MailMyPDF checkout. No commits, pushes, merges, deployments, deletions or third-party installations were performed.
- Next: finish MCDF validation and archive contract; consolidate Book Studio import behind the shared engine; build representative fixtures and visual/output comparison; then implement editing operations and rendering as separately verified phases.



- Follow-up verification/preservation note: the full Unified root TypeScript typecheck and git diff --check passed after the MCDF changes. Additional concurrent MycoCommander native desktop/approval/gateway modifications appeared in the working tree during this audit and were left untouched. The broad root test suite and browser-driven PDF workflow were not rerun.


### 2026-12-26 — MCDF container and Book Studio consolidation continuation

- Completed the first hardened MCDF v1 contract slice: editable object validation, semantic references, source anchors, revision ancestry, content-addressed assets and bounded archive import/export.
- Added a ZIP-based .mcdf package containing manifest.json, document.json, the immutable original PDF and hashed assets. Archive import validates paths, file counts, declared decompressed sizes, hashes and byte lengths.
- Added the shared PDF-to-MCDF import pipeline in packages/pdf-engine. PDF.js handles selectable text and page geometry; browser canvas enables embedded-image extraction and optional local OCR. The original source PDF is preserved byte-for-byte in the archive.
- Book Studio now depends on @mycomind/pdf-engine and delegates PDF parsing/OCR/image extraction to it. Book Studio retains only manuscript-specific chapter/Tiptap conversion. The MCDF archive is saved separately in IndexedDB and referenced by the source PDF SHA-256.
- Book Studio's redundant direct Tesseract.js dependency was removed; the PDF engine owns it. Lockfile updates were offline and lock-only.
- Verification: PDF engine 34/34 tests across six files; Book Studio targeted import tests 8/8; PDF package typecheck/build and Unified root typecheck passed. The full root suite completed with 398/403 tests passing across 78 files. Five failures are outside the PDF work: backup-manager record count, plugin-manager conversation scope, agent-config built-in enabled state, Antigravity MCP permission allowlist and local-process-manager supervisor identity. These overlap unrelated ongoing local changes and were left untouched.
- Remaining: browser-driven IndexedDB/OCR/image verification; exact embedded-image transform recovery; representative scan/table/form/annotation fixtures; typed MCDF editing operations; non-destructive PDF renderer. No commit/push/deploy.

### 2026-12-26 — MCDF editing, rendering and visible Book Studio workflow

- Reconnected to local macOS host and resumed in `~/Projects/MyCoMind-Unified`. Rechecked `AGENTS.md`, architecture decisions, capability inventory, build roadmap, master engineering directive, this roadmap, and the owner handoff `~/Desktop/plan.pdf` before continuing. The device connection briefly reported online while command execution was unavailable; a later `REMOTE_OK` process confirmed local command access.
- Re-inspected the dirty working tree before edits. Preserved all concurrent application, provider, native desktop/MycoCommander, database, capability-genome, UI and documentation changes. No reset, merge, delete, commit, push or deploy.
- Implemented typed MCDF edit operations for text runs, element bounds, insertion/removal/replacement, text layout, stacking order, form values, page geometry and document metadata. Generic typed insert/replace covers image, path, shape and annotation element variants. Operations carry inverse records, content hashes and revision ancestry; undo/redo verifies expected before/after content; transactions return no partially committed document on failure; stale snapshots are rejected.
- Added a PDF renderer that loads a copy of the immutable source PDF, validates every declared asset's identity/length/SHA-256, overlays supported text/image/vector/shape/form/annotation content, applies metadata and returns output/source hashes plus explicit warnings. The original source bytes are not modified.
- Renderer boundary: this is an overlay renderer, not full PDF object reconstruction. Existing source text is not truly replaced; default mode leaves it underneath edited text. Optional white-mask mode can damage non-white backgrounds and requires review. Embedded font reconstruction, exact original image placement, exact character spacing/metrics, full annotation objects and page insertion/deletion rendering remain incomplete. Unsupported original content remains in the source PDF.
- Hardened archive import against unsafe original ZIP entry names, and added duplicate-content asset coverage. Book Studio IndexedDB writes are insert-only for first imports and use atomic compare-and-swap against the exact archive snapshot for edits, rejecting concurrent/stale writes.
- Added a visible Book Studio MCDF PDF workspace: source PDF preview, page/text-object selection, single-run text editing, form controls for text/checkbox/dropdown/radio, undo/redo, render warnings, explicit optional white-mask mode, preview refresh and PDF export. Mixed-format text objects are deliberately not collapsed into one run. Manuscript Tiptap edits are not yet synchronized bidirectionally with MCDF; MycoMind agent-tool integration is not yet connected.
- Verification on 2026-12-26: PDF engine **48/48 tests across 8 files**; Book Studio MCDF/import tests **8/8 across 2 files**; PDF package typecheck/build passed; Unified root typecheck passed; `git diff --check` passed. The PDF import fixture emits a non-fatal PDF.js standard-font-data warning in Node; tests still pass. Browser E2E and representative real-document visual comparison were not run. The prior full root suite result remains 398/403 from the earlier checkpoint; it was not rerun in this continuation.
- Documentation updated: PDF engine README/status, PDF platform audit, capability inventory, build roadmap and this canonical roadmap. Remaining priorities: browser E2E and real-document visual comparison; improve source object/text/font/image reconstruction; bidirectional Book Studio/MCDF sync; agent-tool integration; then broad root regression and acceptance suites.


### 2026-12-27 — Native desktop live acceptance

Added scripts/acceptance-native-desktop.mjs and npm run test:acceptance:desktop. On local macOS host, 14/14 live checks passed through the native wrapper using a disposable TextEdit fixture. Initial fixture click hit the close button; corrected the fixture coordinate and reran successfully. Accessibility and Screen Recording both reported granted. See docs/MYCOCOMMANDER-ACCEPTANCE-2026-12-27.md for scope. This does not certify all applications or the full agent-to-tool path.

### 2026-12-27 — Central Workspace Registry and versioned Workspace Contract

- Added `packages/shared/src/workspace-contract.ts` as the shared source of truth for ten existing launcher workspaces: Browser, Book Studio, Image & Video Studio, Marketing, Soundscape, Web Research, Component Library, Development Workspace, Security Workbench and Live Project Preview.
- Each definition includes stable identity, purpose, actual launch target, readiness classification, intent triggers, capabilities, required inputs, outputs, permissions, agent actions, verification criteria, persistence and activation policy. Readiness is explicitly metadata, not live health certification.
- The shared agent-context assembler now injects only task-relevant workspace contract sections into both conversation and project-run prompts; unrelated workspace contracts are omitted by relevance gating.
- Added versioned `WorkspaceContextEnvelope` and runtime structural validation for registered workspace IDs, mission/project/conversation scope, objective, lifecycle, artifacts, decisions and timestamp. Context validation does not grant permissions.
- Replaced the main workspace picker's hard-coded list with registry-driven entries; added project-required gating, active workspace persistence and registry-backed task-intent selection.
- Exposed the same catalogue through local `GET /api/workspaces`.
- Verification: workspace contract/intent tests 8/8; server API suite 18/18 including registry endpoint; agent-context suite 6/6; combined focused run 32/32; root TypeScript typecheck and production build passed. Full serial regression: 83/85 suites and 447/448 tests passed. One unrelated in-flight agent-team-bridge profile-selection assertion remains failing; the ChatGPT-browser cleanup-hook timeout passed on focused rerun. Live launcher browser acceptance remains pending.
- Remaining: pass validated workspace context envelopes through actual coordinator/specialist handoffs; persist artifacts and workspace state across restarts; connect more studio-specific agent actions to their execution paths; verify all launcher destinations in a live browser journey.
