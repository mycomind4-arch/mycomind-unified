# Third-Party Engine Library

This folder stores upstream open-source engine candidates as source checkouts, remote audits, or carefully scoped extractions. Keep third-party source separate from our original reusable engines until each component passes independent dependency, license, and integration review.

## Candidates

| Candidate | Upstream | License | Intended use | Local status |
|---|---|---|---|---|
| God's Eye View extractions | https://github.com/bilawalsidhu/gods-eye-view | MIT | Geospatial math, GeoJSON geometry, share-link routing, weather-effect math, rolling-window rate limiting | 8 extracted packages; 68 tests pass |
| Docling | https://github.com/docling-project/docling | MIT | Multi-format document understanding, layout, tables, reading order, extraction | Existing sparse source checkout; adapter created; runtime benchmark pending |
| Browser Use | https://github.com/browser-use/browser-use | MIT | Local/remote browser agent, CDP automation, custom tools, MCP | Sparse source checkout; syntax check and local adapter tests pass |
| OpenHands Software Agent SDK | https://github.com/OpenHands/software-agent-sdk | MIT | Agent runtime, conversations, tools, workspace abstractions, Agent Server architecture | Sparse core/tools checkout; syntax check passed; reuse guide created |
| Firecrawl Local | https://github.com/firecrawl/firecrawl/tree/main/apps/local | AGPL-3.0 | Local website scrape/crawl/map, Markdown extraction, local API/MCP | Sparse source checkout; Cargo metadata passed; client adapter tests pass; binary not built |
| RAGFlow | https://github.com/infiniflow/ragflow | Apache-2.0 | Deep document understanding, RAG, grounded retrieval, knowledge compilation | Remote audit only; full local install needs ~50 GB free and 16 GB RAM |
| Gotenberg | https://github.com/gotenberg/gotenberg | MIT | PDF conversion and document transformation service | Source checkout; Go tests running; Docker runtime needed for full service |
| Browserable | https://github.com/browserable/browserable | MIT | Browser automation for agents | Source checkout; provider and Docker requirements; local no-paid path unverified |
| OpenDataLoader PDF | https://github.com/opendataloader-project/opendataloader-pdf | Apache-2.0 | PDF extraction, structure/layout, tagged-PDF workflows | Source checkout; Java runtime unavailable on this Mac |
| doc-parse | https://github.com/samsgates/doc-parse | Apache-2.0 | Multi-parser routing, quality checks, normalized document representation, RAG chunks | Source checkout; isolated Python 3.13 environment and tests in progress |
| Harper | https://github.com/Automattic/harper | Apache-2.0 | Offline grammar checking and writing feedback | Already present; candidate for book proofreading |
| Foliate-JS | https://github.com/johnfactotum/foliate-js | MIT | Browser-based EPUB and ebook rendering | Already present; upstream describes API as unstable |

## Library rules

1. Keep upstream sources isolated. Do not merge vendor code into our engines without a separate integration review.
2. Preserve each upstream LICENSE, NOTICE, third-party licenses, and copyright notices.
3. Repository-level licensing is not clearance for every transitive dependency, downloadable model, or hosted service.
4. Do not commit local credentials, generated secrets, environment files, model weights, or bulky runtime images.
5. A clone is not a verified engine. Promotion requires independent build/test results, a working example, dependency review, license review, and a clear integration boundary.
6. Record whether a capability is truly local or depends on hosted APIs, hosted models, browser providers, or paid credits.

## Integration guidance

- Keep our PDF Engine as the editing/viewer/forms layer. Use Docling as a complementary structured extraction backend after a representative PDF benchmark.
- Use Browser Use for local browser agents with local inference. The adapter rejects non-loopback model URLs, requires an explicit domain allowlist, disables cloud search and judging, and does not treat domain filtering as a sandbox.
- Use OpenHands as a reference for durable agent conversations, events, tool registration and isolated workspaces. Do not give its local terminal tools unrestricted access to the user's home directory or live production repositories.
- Use Firecrawl Local through the Web Ingestion Adapter. The launcher binds to loopback and forces FIRECRAWL_CLOUD=off. Keep AGPL source separate and review licensing before distribution or hosted product deployment.
- Keep RAGFlow on the future server shortlist; do not install it on this Mac under current disk constraints.
- Evaluate the God's Eye View Geospatial Core and GeoJSON Geometry engines for map-heavy projects; keep them as separate optional packages.
- Evaluate Gotenberg as a separate conversion service behind a provider-neutral adapter.
- Evaluate doc-parse as a document-routing/orchestration layer; check overlap with Document Platform before integrating.
- Evaluate Harper for local proofreading; it does not replace AI developmental editing.
- Evaluate Foliate-JS as a reader/preview layer for imported EPUBs, not as a publishing-readiness editor.

See each candidate's LOCAL-AUDIT.md, REMOTE-AUDIT.md, ENGINE-REUSE-GUIDE.md or collection ENGINE-STATUS.md for current status.

## New candidates assessed for Fair Process

| Candidate | Upstream | License | Local status |
|---|---|---|---|
| Veritio | https://github.com/getveritio/veritio | Apache-2.0 | Full shallow source checkout; TypeScript SDK extracted as Veritio Evidence Engine; 3 focused tests pass |
| GoRules ZEN | https://github.com/gorules/zen | MIT | Full shallow source checkout; assessed and deferred because Fair Process already has a citation-first procedural policy engine |
| React Flow / xyflow | https://github.com/xyflow/xyflow | MIT | Assessed; Fair Process already has legacy React Flow 11 dependency |
| React Chrono | https://github.com/prabhuignoto/react-chrono | MIT | Assessed; Fair Process already has vis-timeline |
| Turf.js | https://github.com/Turfjs/turf | MIT | Assessed; defer until a concrete spatial-analysis gap is demonstrated |
| GeoLibre | https://github.com/opengeos/GeoLibre | Mixed project/dependency review required | Assessed; do not import full application |

For the specific Fair Process reuse decisions and the production integration checklist,
see ../docs/FAIR-PROCESS-ENGINE-REVIEW.md.

## Additional source-preservation notes

| Candidate | Upstream | License / revision | Unified treatment |
|---|---|---|---|
| GhostDesk virtual desktop | https://github.com/YV17labs/GhostDesk | Functional Source License 1.1, Apache-2.0 future license; inspected revision `fb36c3105401f2ddd2601cc607b76ac1c61e38f4` | MycoMind's host-side GhostDesk lifecycle/MCP adapter remains under `backend/app/`. The upstream GhostDesk source checkout is not vendored into Unified because its FSL terms include a competing-use restriction. The adapter uses the upstream container image and stays optional/loopback-only. |
| Adaptive Workspace research sources | A2UI, Dockview, Pane, CopilotKit, OpenCreator (see `docs/adaptive-workspace/`) | Upstream revisions and initial license notes are in `docs/adaptive-workspace/THIRD-PARTY-NOTICES.md` | Research and integration notes are migrated; no upstream source checkout is installed as a runtime dependency. |


## Local-only changes preserved during consolidation

- The user-authored `mycomind_browser_runtime.py` wrapper from the GhostDesk checkout is now in `engines/adapters/ghostdesk/`. The upstream GhostDesk code/container remains external because it is FSL-licensed.
- The local GhostDesk devcontainer Dockerfile patch that installs the isolated Playwright runtime is preserved privately at `~/.mycomind/legacy-backups/ghostdesk-dockerfile-local.patch`; it is not copied into this repository.
- Local third-party engine audit notes were copied to `docs/third-party-audits/`. The deleted Browserable `deployment/.env` file was intentionally not restored or copied.
