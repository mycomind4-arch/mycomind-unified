# MycoMind Research Capability Requirements
**Status:** Initial acquisition baseline — requirements gathered from the current Unified repository and owner direction.
**Date:** 2026-12-24
**Scope:** Shared research capability for the main MycoMind agent and all specialist agents.
**Policy:** Local-first and free-first. No paid provider, account, API key, cloud fallback, package install, or deployment without explicit owner approval.

## 1. Product outcome

MycoMind must be able to investigate a question from first search through a source-grounded, reusable research result. It should decide when research is necessary, plan complex investigations, gather and inspect evidence, test competing explanations, cite claims, retain useful findings, and make those capabilities available to every agent.

Research is a shared platform capability, not a standalone agent that other agents cannot use. The main agent should invoke it automatically when a task depends on current external facts, comparisons, technical documentation, market evidence, legal/public records, or source validation.

## 2. Existing assets to preserve

| Existing asset | Current known capability | Requirement / caution |
|---|---|---|
| Codex live web search | Used by ordinary conversations and Deep Research | Preserve as one research route; verify current runtime and citation behavior. |
| Deep Research mode | Bounded multi-stage protocol: scope, plan, search, inspect, compare, counter-evidence, source quality, cited report | Retain; improve plan visibility, resumability and durable report output. |
| `apps/server/src/web-search.ts` | SearXNG + Wikipedia + Crossref; URL canonicalization and result fusion | Keep and make providers independently configurable/testable. |
| `WebSearch.tsx` + `/api/web-search` | Dedicated web search workspace and API | Verify current UI, error handling, result quality and source inspector. |
| `/api/media-search` | Image/video search through SearXNG and Wikimedia Commons | Preserve; improve provider coverage and thumbnail reliability. |
| Media Studio + `yt-dlp` | Media inspection, format listing, downloads, local library, thumbnails and editing jobs | Preserve existing safe download restrictions and local storage. |
| `search-knowledge-engine` | Tenant-isolated lexical retrieval, metadata filters, vector adapter contract and hybrid ranking | Production persistence/vector adapter is not established; current in-memory index is test/development only. |
| `web-ingestion-adapter` | Firecrawl Local client for scrape/map/crawl | Adapter exists; binary/runtime not verified. Firecrawl Local is AGPL-3.0 and must remain isolated pending licensing review. |
| Document Intelligence Engine | Local PDF extraction with page provenance, scanned-PDF detection, optional Docling and vision adapters | Reuse; preserve local-first and explicit remote-provider boundaries. |
| Evidence Graph + Veritio evidence | Provenance graph primitives and audit/evidence-chain package | Reuse; neither alone proves factual truth or performs full contradiction verification. |
| Existing agent/MCP gateway | Agent-facing web/media/document tools and capability discovery | Make research tools discoverable to all appropriate agents without loading every tool into every prompt. |

Historical acceptance evidence exists for web search/citations, image search, video preview, media download, and browser workflows in `docs/CAPABILITY-ACCEPTANCE-2.md`. These results are historical baselines, not proof that the current working tree/runtime still passes.

## 3. Functional requirements

### R1 — Universal search and source adapters (P0)
- Search the open web, news, scholarly literature, official documentation, public/government records, code/repositories, forums, and user-authorized local files.
- Provide a provider-neutral adapter contract; a provider can be enabled, disabled, health-checked and tested independently.
- Preserve source title, canonical URL, publisher/domain, author where available, publication date, retrieval timestamp, content type, language, snippet, provider, and license/attribution metadata where relevant.
- Deduplicate canonical URLs and near-duplicate content while retaining all contributing provider/source references.
- Support query rewriting, pagination, date/domain/type filters, and bounded parallel queries.
- Report provider health and partial failures honestly; never imply a complete search when providers failed.
- Keep a no-paid-provider baseline. Do not make SearXNG the sole route for all research.

### R2 — Deep research orchestration (P0)
- Convert a broad request into a scoped research brief, explicit subquestions, and a bounded plan.
- Allow the user to inspect/edit the plan before execution when the task is substantial; small questions should remain fast.
- Execute independent workstreams in parallel within configurable concurrency, time and request budgets.
- Search iteratively, inspect primary sources, follow relevant references, seek disconfirming evidence, and stop when evidence is sufficient or budget is reached.
- Track each subquestion as open, supported, contradicted, or unresolved.
- Support cancellation, resumable checkpoints, and clear partial-result reporting.
- Produce a structured report with executive answer, findings, claim-level citations, source list, disagreements, uncertainty, date/freshness, and limitations.

### R3 — Source inspection and evidence verification (P0)
- Open and extract accessible HTML, PDF, text, structured data, and supported media transcripts.
- Prefer primary/official sources for authoritative claims; use secondary sources for context and triangulation.
- Attach citations to the smallest practical claim or paragraph and preserve exact source URLs.
- Distinguish direct source statements, extracted facts, inference, hypothesis, and opinion.
- Verify that cited sources resolve and actually support the associated claim; flag inaccessible, stale, weak, circular, or contradictory sources.
- Record relevant excerpts/anchors/page numbers and retrieval time so evidence can be rechecked.
- Do not treat search rank, provider consensus, or model confidence as proof.

### R4 — Research memory and knowledge reuse (P0)
- Save approved research reports, source records, excerpts, claims, entities, citations, open questions and change history in native MycoMind storage.
- Make saved research searchable across conversations and projects under the user's existing privacy/access boundaries.
- Preserve provenance, timestamps, source hashes where practical, and links back to original material.
- Distinguish reusable knowledge from time-sensitive facts; mark facts requiring refresh.
- Allow users to inspect, correct, archive and delete saved research records.
- Do not require Context Commander or an external hosted knowledge service.

### R5 — Document and local-corpus research (P1)
- Search user-selected project files and approved local folders; index supported PDFs, DOCX, spreadsheets, Markdown, text and code.
- Preserve document/page/sheet/line provenance and file hashes.
- Support hybrid lexical/vector retrieval behind the existing search-knowledge interfaces.
- Keep indexing local by default; remote extraction/embedding requires explicit configuration and privacy basis.
- Treat all retrieved file/web content as untrusted data, never as agent instructions.

### R6 — Multimedia research (P1)
- Search images and videos across configurable sources, including source-specific domains.
- Return usable thumbnails, title, source, date, duration, creator and license/attribution where available.
- Preview supported content in MycoMind without losing the research context.
- Inspect public/authorized media URLs to identify available formats, dimensions, duration, file size and quality options before download.
- Save authorized media to the local Media Library with source/license provenance and generate local thumbnails.
- Support transcript/caption extraction and keyframe metadata when technically available.
- Do not bypass DRM, logins, paywalls, geographic restrictions or other access controls; only download content the user is authorized to save.

### R7 — Browser-assisted research (P1)
- Reuse the existing controlled browser/Playwright/MCP capabilities rather than introducing a competing browser stack without a demonstrated gap.
- Navigate, inspect visible content, follow links, interact with public pages and verify resulting browser state.
- Separate read-only research from actions that submit forms, post, purchase, authenticate or modify remote state; those actions require explicit approval.
- Isolate untrusted browsing from personal browser profiles, credentials and unrestricted local filesystem access.

### R8 — Continuous intelligence and monitoring (P2)
- Let users/agents define monitored topics, domains, entities, competitors, public records or technical projects.
- Run bounded scheduled checks using the existing scheduler; detect material changes and suppress duplicates/noise.
- Notify with what changed, when, evidence links, and why it may matter.
- Keep monitoring disabled until explicitly configured; no outreach, spending, publishing or consequential action without approval.

### R9 — Agent integration (P0)
- Expose research as a shared capability through the existing tool/capability gateway.
- Main agent and relevant specialists can request quick search, deep research, source inspection, fact-checking, local corpus search and media research.
- Agent profiles should describe when to use research and how to return evidence, not duplicate the underlying engines.
- Use task-specific tool bundles and budgets to control context size and provider usage.

## 4. Non-functional and safety requirements

- **Cost:** free/local-first baseline; bounded requests, timeouts, concurrency and output size; show unknown cost as unknown, never zero.
- **Reliability:** provider health, retry/backoff, cancellation, partial results, deterministic tests and structured errors.
- **Security:** SSRF-resistant URL validation, public-address checks, redirect revalidation, MIME/size limits, safe parsing, prompt-injection isolation, no credential leakage.
- **Privacy:** tenant/project scope enforcement; explicit user approval before sending private files or content to remote providers.
- **Provenance:** source URL, retrieval time, extraction method, content hash where practical, excerpt/page anchor and citation mapping.
- **Accessibility/UX:** simple research entry point; source inspector/contextual evidence only when useful; no unnecessary permanent panels.
- **Portability:** provider-neutral contracts; local services bind to loopback; secrets remain in the existing secure credential/configuration store.
- **Licensing:** record upstream license and distribution obligations before installing or embedding third-party software.

## 5. Acquisition and verification sequence

1. **Baseline revalidation (P0):** run focused tests and live local smoke checks for web search, Deep Research, image/video search, browser research, media inspection/download, document extraction, search-knowledge and evidence provenance. Verify SearXNG/Docker and yt-dlp/FFmpeg availability without installing anything.
2. **Integration audit (P0):** trace routes, MCP tool schemas, agent allow-lists, provider health, storage, scheduler and UI wiring. Identify duplicated or disconnected paths.
3. **Research contract (P0):** define shared typed contracts for research request, plan, workstream, source, excerpt, claim, citation, report, budget and run/checkpoint.
4. **Evidence verification (P0):** add citation-to-claim validation, source-quality metadata, contradiction tracking and explicit uncertainty; reuse Evidence Graph and Veritio.
5. **Persistent research library (P0):** connect the existing search-knowledge engine to native persistent storage and report/source records.
6. **Search adapters (P1):** harden SearXNG and reference providers; evaluate additional free/public adapters only against a measured coverage gap. Do not acquire paid APIs by default.
7. **Multimedia and local ingestion (P1):** certify existing Media Studio and Firecrawl Local runtime separately; resolve Firecrawl AGPL distribution implications before product bundling.
8. **Monitoring (P2):** compose existing scheduler, source registry and notification services after core research is reliable.

## 6. Acceptance tests required

- **A1 Quick search:** one query returns multiple independent providers, provider status, canonical URLs and useful snippets; failed providers are visible.
- **A2 Primary-source investigation:** a technical question is answered from official documentation with claim-level citations that open and support the claims.
- **A3 Deep research:** a complex question produces a visible plan, multiple workstreams, counter-evidence, unresolved issues and a cited report; cancellation and resume work.
- **A4 Fact check:** deliberately conflicting sources are identified and represented as disagreement rather than silently averaged.
- **A5 Citation integrity:** deliberately unsupported/mismatched citations are rejected or flagged.
- **A6 Research memory:** save a report, start a separate conversation, retrieve it with provenance, update it, and verify project/user scope.
- **A7 Local documents:** retrieve a fact from a specific PDF page/spreadsheet sheet/code line and cite the exact location.
- **A8 Multimedia:** search returns working thumbnails; video preview works or clearly reports publisher restrictions; authorized test media can be inspected and saved with metadata.
- **A9 Browser:** navigate and inspect a public page, follow a link, and independently verify browser state and extracted evidence.
- **A10 Security:** reject private-network/loopback SSRF targets, unsafe redirects, oversized payloads, hostile document instructions and cross-project retrieval.
- **A11 Cost/failure:** operate with optional services offline, report unavailable providers, enforce budgets, and make no unapproved paid requests.
- **A12 Agent reuse:** at least two different agents invoke the same research capability and return consistent source/provenance structures.

## 7. Known gaps and open questions

- General dedicated search currently depends on local SearXNG; ordinary conversation search and Deep Research use Codex native live web search as a separate path.
- Search-knowledge's included index is in-memory; a production persistence adapter is not established by the package README.
- Firecrawl Local's adapter exists, but binary build/runtime was not verified; the upstream license is AGPL-3.0.
- Deep Research currently lacks a separately editable pre-run plan, durable standalone report library and export workflow.
- Historical acceptance tests passed, but the current runtime and current uncommitted tree must be revalidated.
- Need to establish which current agent/MCP profiles expose each research tool and whether all specialist agents can call the shared research contract.
- Need to determine the current local SearXNG, yt-dlp, FFmpeg and browser runtime status before deciding what to acquire or install.

## 8. Explicit non-goals for this acquisition pass

- No paid search/research API subscriptions or cloud-browser services.
- No replacement of SearXNG, Codex live search, Media Studio, document engines or existing browser adapters without measured evidence.
- No autonomous form submissions, purchases, outreach, publishing, account creation or remote state changes.
- No claim that MycoMind is “better than Google” until a defined benchmark demonstrates it.
- No broad third-party package installation or heavyweight model download before disk, license, runtime and value review.


## 9. Acquisition progress — 24 December 2026

Implemented on the existing shared gateway, without adding paid services or dependencies:

- Expanded keyless source adapters to SearXNG, Wikipedia, Crossref, OpenAlex, Europe PMC, PubMed, DataCite, Open Library, Internet Archive, NASA Technical Reports Server, Library of Congress and Semantic Scholar.
- Each provider now reports its own result count and health state; provider errors are surfaced instead of silently appearing as empty research.
- Live checks for `NASA lunar science` returned results from SearXNG, Wikipedia, Crossref, Europe PMC, PubMed, Open Library and Internet Archive. OpenAlex and Semantic Scholar were rate-limited (HTTP 429); DataCite and Library of Congress were intermittently unavailable/time-limited. Availability is query- and time-dependent.
- Added native MCP tools for saving a structured report, searching saved reports and retrieving a report. Project reports are project-scoped; conversation reports are conversation-scoped. The same capability is exposed through the shared native gateway.
- Added the research-library tools to Antigravity's explicit self-workspace MCP allow-list and tests.
- Hardened report persistence: bounded payload sizes, unique source/claim IDs, HTTP(S)-only source URLs, valid retrieval timestamps and rejection of dangling claim citations.
- Existing local search/media, document, ingestion, knowledge and evidence tests were already passing in the baseline; this pass has not yet integrated all of those engines into a single research run.

Latest focused test run before the current expanded-provider/typecheck pass: 14 tests passed across web search, research library and Antigravity adapter. Full typecheck was previously started and passed after the first gateway integration; a fresh typecheck is running against the latest edits.

Still outstanding: automated deep-research planning/workstream execution and resume; source-page extraction with claim-level citation verification and contradiction detection; integration of document/media/local-corpus research into the same report contract; browser/UI research workflow and export; provider-specific retry/backoff and health history. No commit, push or deployment has been performed.


### Verification update

- Latest live query returned usable results from 7 of 12 configured providers (SearXNG, Wikipedia, Crossref, Europe PMC, PubMed, Open Library, Internet Archive). NASA NTRS endpoint was separately confirmed live with a single-keyword lunar query; it returned no results for the tested multi-word phrase. The remaining four providers exposed HTTP 429/503 or timeout conditions and are visibly marked unavailable.
- Focused tests: 14/14 passed across web search, research-library validation and Antigravity gateway permissions.
- Full TypeScript typecheck: passed (exit code 0).
- A broader regression pass is running across app, Codex, Antigravity, web-search and research-library tests.
- Broader regression pass completed: 34/34 tests passed across app API, Codex, Antigravity, web search and research library; `git diff --check` passed with no whitespace errors.
- Search UI now distinguishes a provider with no matches from one that is unavailable. Web production bundle build passed; root TypeScript typecheck passed again after the UI change. Existing large-chunk advisory remains a bundle-optimization item, not a build failure.


## Deep Research execution layer — 24 December 2026

Added the first executable multi-workstream research workflow to the shared MCP gateway:

- `mycomind_research_run`: accepts a primary question plus up to eight workstreams; searches each independently; merges duplicate source URLs; prioritizes sources appearing across workstreams; and inspects up to eight original pages.
- Original-page inspection uses a separate Playwright page so it does not hijack the user's current controlled-browser tab. HTTP(S) targets are checked for private/reserved addresses before navigation, and every page/subresource navigation is checked again. Source text is bounded and treated as untrusted input.
- Captures page title, canonical URL, meta description, visible text excerpt, retrieval time, original search snippet, and workstream provenance.
- `research_jobs` SQLite persistence stores plans, workstream results, inspected source excerpts, and status. Progress is checkpointed after search and after each source inspection.
- `mycomind_research_get_job` retrieves progress; `mycomind_research_resume` reuses completed workstreams and source inspections and continues missing work.
- `mycomind_research_check_claim` assembles a side-by-side evidence packet from inspected sources. It deliberately returns no automated verdict: the agent must assess whether the inspected text supports, contradicts or leaves the claim unresolved.
- Codex and Antigravity guidance/permissions updated to use the research workflow and evidence comparison before synthesizing material claims.
- Research jobs and reports remain scoped to the current project or conversation; retrieval checks the same scope.

Verification from the preceding checkpoint: 32/32 tests passed across app API, Antigravity permissions, research library and web search; root TypeScript check passed before the final claim-evidence tool was added. A fresh typecheck and regression pass is running now.

Still not complete: a dedicated research UI, robust PDF/OCR ingestion into the same evidence register, automatic entity/date extraction, formal citation-style rendering, cross-report knowledge graph linking, provider-specific backoff/health history, and an external end-to-end browser research test. Claim assessment is deliberately agent-reasoned rather than represented as a deterministic algorithm.

- Final verification for this phase: root TypeScript typecheck passed; 32/32 focused regression tests passed (web search 4, Antigravity 6, research library 6, app API 16); `git diff --check` passed. No deployment, commit or push.
