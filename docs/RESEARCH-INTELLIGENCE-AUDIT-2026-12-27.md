# MyCoMind Research Intelligence Audit — 2026-12-27

## Scope and safety

This is an in-progress audit of the live local repository at `~/Projects/MyCoMind-Unified`.
No commits, pushes, deployments, subscriptions, purchases, resets, or destructive operations were performed.
The working tree already contained substantial user changes before this mission. Preserve those changes.

## Repository baseline

- Branch: `main`; initial status showed `main...origin/main` with no ahead/behind indicator.
- Initial pre-mission working tree: 26 modified tracked files and 14 untracked file/group entries.
- The audit found existing work in agent runtime/provider routing, workspace mission orchestration, security workbench, and Book Studio. These are not research-mission changes and must remain intact.
- This mission has additionally modified `apps/server/src/web-search.ts` and `apps/server/src/web-search.test.ts`; both remain uncommitted.

## Capability matrix

| Capability | Installed / present | Executable / integrated | Tested in this pass | Production status |
|---|---|---|---|---|
| SearXNG | Local endpoint configured at loopback; container responded | Live JSON endpoint returned HTTP 200 | Yes, live search and API search | Not production-certified; upstream limits remain |
| General web search | SearXNG adapter | Integrated at `GET /api/web-search` | Yes; 30 results returned | Partial; provider health varies |
| Scholarly search | Crossref, OpenAlex, Europe PMC, PubMed, DataCite, Semantic Scholar adapters | Parallel execution integrated | Yes; multiple providers returned results | Partial; Semantic Scholar returned 429; intermittent timeouts |
| Historical/public collections | Internet Archive, Library of Congress adapters | Integrated into search fan-out | Yes; Archive returned results; LOC timed out | Partial |
| NASA technical research | NASA NTRS adapter | Integrated | Yes; returned one result | Partial; relevance and completeness need benchmarking |
| Image discovery | SearXNG + Wikimedia Commons | Integrated in media endpoint | Not re-exercised in this pass | Unverified |
| Video discovery | SearXNG + Wikimedia Commons | Integrated at `GET /api/media-search` | Yes; 148 results and YouTube thumbnail URLs returned | Partial; media playback/download not validated |
| Browser research | Playwright dependency and embedded/desktop/Stagehand browser providers exist | Provider implementations exist | Not live-validated in this pass | Unverified |
| Document processing | Document tools and PDF infrastructure exist | Tool adapters integrated | Prior baseline recorded 16 document-intelligence tests; not repeated here | Partial |
| Research persistence | SQLite research jobs and reports | Create/update/get/list functions exist | Research-library tests passed | Partial; complete job lifecycle API not found in inspected routes |
| Evidence graph | Dedicated evidence-graph engine | Buildable/importable package | 15 tests passed | Partial; claim contradiction logic not established |
| Hybrid knowledge search | Search-knowledge engine | Lexical and optional vector ranking | 5 tests passed | Partial; production vector provider not verified |
| Deep research | Chat composer toggle; deep-research task class; bounded runtime profile | Routes into agent/team workflow | Not run end-to-end in this pass | Unverified |
| Specialist workforce | Agent team bridge and role profiles exist | Research role selection is present | Independent research assignments not yet validated | Partial |
| Claim-level citations | Research report schema stores claims and source IDs | Referential validation prevents dangling source IDs | Research-library tests passed | Partial; semantic support verification not established |
| Source credibility scoring | No complete operational scorer established in inspected path | Not verified | No | Missing / unverified |
| Contradiction investigation | Evidence graph exists; dedicated contradiction workflow not established | Not verified | No | Missing / unverified |
| Research benchmark | No executed 20-task benchmark found in inspected files | Not verified | No | Missing |
| Research UX modes | Search web and Deep Research controls observed | Only limited mode controls observed | UI interaction not tested | Partial |

“Present” means code or dependency exists; it does not imply production readiness.

## Live execution evidence

### Web search: NASA Artemis

- Local API started on isolated port 4391.
- `GET /api/web-search?q=NASA%20Artemis` returned HTTP 200.
- 30 fused results were returned.
- SearXNG, Wikipedia, Crossref, OpenAlex, Europe PMC, PubMed, Open Library, Internet Archive and NASA NTRS returned results in the first run.
- DataCite and Library of Congress timed out in that run; Semantic Scholar returned HTTP 429.
- On a subsequent request, DataCite recovered while Library of Congress timed out and Semantic Scholar again returned HTTP 429.
- Provider results are independent and failures are surfaced in the response.

### Video search: NASA Artemis

- `GET /api/media-search?q=NASA%20Artemis&kind=videos` returned HTTP 200.
- 148 results were returned by SearXNG.
- YouTube watch URLs were normalized and thumbnail URLs were derived from valid video IDs.
- This does not prove in-app playback, transcript extraction, downloading, or media provenance.

## Engineering improvement made

The previous fusion algorithm used reciprocal-rank fusion only. Results at the same rank across providers could tie regardless of query-term relevance.

A query-aware lexical reranking pass was added to `fuseWebResults`:
- Title matches receive greater weight than snippet-only matches.
- Existing reciprocal-rank fusion remains the base score.
- Calls without a query preserve the previous score behavior.
- `searchWeb` now supplies its query to the fusion function.
- A regression test asserts that a query-matching title outranks a higher-ranked but unrelated result.

Validation:
- `apps/server/src/web-search.test.ts`: 5/5 passed after the change.
- `apps/server/src/research-library.test.ts`: 6/6 passed in the focused baseline run.
- Search knowledge engine: 5/5 passed.
- Evidence graph engine: 15/15 passed.
- Total component tests verified across the two runs: 31 passing tests.
- `git diff --check` passed after the edits.
- Full repository `npm run typecheck`: passed with exit code 0 (70.95 seconds).

The reranker is a small deterministic lexical improvement, not a semantic ranker or a benchmark-proven quality gain.

## Confirmed gaps and next engineering work

1. Separate general-web retrieval from scholarly, archival and domain-specific retrieval; retain specialist indexes as opt-in or intent-routed channels.
2. Add provider health telemetry, per-provider latency budgets, bounded retries/backoff, and explicit circuit-breaker behavior. Avoid retries that amplify 429s.
3. Add richer source metadata: author, publisher, publication/update date, document type, primary/secondary classification, and exact extracted passage locators.
4. Build claim-to-evidence verification that tests whether passages entail, contradict, or fail to address each claim. URL linkage alone is not citation verification.
5. Implement source-quality and contradiction workflows with auditable reasons, not opaque trust scores.
6. Connect persistent research-job creation, checkpoint updates, cancellation, resume, report saving and retrieval into a complete API lifecycle.
7. Validate actual browser navigation, page extraction, pagination, PDF access, and prompt-injection isolation.
8. Verify the specialist team executes distinct assignments and returns evidence artifacts rather than merely selecting profiles.
9. Add the 20-task benchmark with frozen ground truth, authoritative references, independent scoring, and before/after measurements.
10. Expand the research workspace modes only after the orchestration contracts are proven.

## Not yet established

- No claim that MyCoMind outperforms Google or professional research teams.
- No claim that the complete deep-research workflow, all ten specialist roles, browser extraction, citation support, or contradiction detection is production-ready.
- No 20-task benchmark has been executed.
- No full-repository typecheck result is available yet.
