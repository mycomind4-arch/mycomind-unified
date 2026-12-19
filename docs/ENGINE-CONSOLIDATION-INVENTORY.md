# Engine and infrastructure consolidation

**Target:** MycoMind Unified is the canonical application and the single source tree for reusable MycoMind engines. Legacy folders are not deleted until migration, verification, backup and dependency checks are complete.

## Migrated into Unified

| Capability | Unified location | Verification / boundary |
|---|---|---|
| Advanced UI components | `packages/mycomind-ui-components` | Existing package and tests retained |
| Legal evidence UI | `packages/legal-evidence-components` | Existing package and tests retained; presentation only |
| Newsletter components | `packages/newsletter-components` | Existing package and tests retained |
| Voice Agent Components | `packages/voice-agent-components` | MIT framework-neutral web component migrated; JavaScript syntax check passed; host-side audio/transcription provider wiring remains separate |
| Component Foundry / ReUI | `packages/component-foundry` | Source, catalog, registry, sandbox, integration references and license notes merged; ReUI remains source-reference, not a drop-in runtime |
| Marketplace domain engine | `packages/marketplace-domain-engine` | 16/16 tests pass |
| Evidence Graph Engine | `packages/evidence-graph-engine` | 15/15 tests pass; ownership/license review remains required before automatic staging |
| PDF Engine | `packages/pdf-engine` | 13/13 tests; typecheck and build pass |
| Workflow Engine | `packages/workflow-engine` | 309 passed, 0 failed, 2 skipped; typecheck and build pass; ownership/license review remains required |
| Veritio Evidence Engine extraction | `packages/veritio-evidence-engine` | 3/3 tests; typecheck and build pass |
| Web Ingestion Adapter | `packages/web-ingestion-adapter` | 8/8 tests; local loopback service only |
| Platform Foundations | `packages/backend-foundation`, `forms-engine`, `notification-engine`, `observability-engine`, `search-knowledge-engine` | 23/23 tests across five packages; TypeScript build passed in each test script |
| Document Platform | `engines/document-platform` | Source and workspace metadata migrated; private and pending ownership/licensing review; not promoted into the active app runtime |
| Legal Intelligence Library | `engines/legal-intelligence-library` | 77 passed, 1 skipped across nine suites; jurisdiction and authority checks remain domain-specific and require human/source verification |
| Browser Agent Adapter | `engines/adapters/browser-agent` | 4/4 adapter tests passed; Browser Use runtime is optional and not installed by default |
| Document Intelligence Adapter | `engines/adapters/document-intelligence` | 4/4 adapter tests passed; Docling model/runtime assets are optional and not installed by default |
| TanStack Start application starter | `templates/tanstack-start` | Starter source, lockfile, e2e test and local vendor tarballs copied; not yet selected as the default project template |
| Studio Control Plane Kernel | `packages/studio-control-plane` | 11/11 tests passed; project registry/importer, autonomy policy, agent catalog and approval-aware orchestration port migrated; Temporal/OTel are optional adapters and no external service is enabled |
| CivicSignal Evidence Contracts | `packages/civicsignal-contracts` | Canonical source/evidence/claim/hypothesis/contradiction adapters migrated from Original; six contract tests passed and TypeScript checks passed; internal-only pending explicit license decision |
| Engineering Calculator Engine | `packages/engineeringbible-calculators` | MIT-licensed Ohm's law and concrete-volume calculators; 18/18 deterministic tests passed and 747 seeded fuzz runs reported zero findings |
| Platform Foundations collection | `packages/platform-foundations` | Private collection manifest grouping five separately tested foundation packages; not stageable by itself |
| Geospatial and Scene Engines | `packages/{geospatial-core,geojson-geometry,share-link,weather-effects,rate-limit,screen-clustering,scene-playback,scene-document}-engine` | Eight MIT packages migrated from the Gods Eye View extraction; 68/68 tests rerun and passing in Unified; root script `test:geospatial` added |
| Legacy Python MycoMind runtime | `backend/app/`, `backend/static/`, `backend/tests/` | Existing migrated/adapted code includes project builder, job manager, approval/tool gates, custom tool builder, GhostDesk and Playwright adapters; active TypeScript app uses selected bridges, not every legacy route |
| GhostDesk host adapter | `backend/app/ghostdesk.py`, `ghostdesk_proxy.py`, `playwright_mcp.py` | Host-side integration retained; upstream source is not vendored due FSL-1.1 competing-use restriction; upstream revision is recorded in `engines/THIRD-PARTY-SOURCES.md` |
| Adaptive Workspace research | `docs/adaptive-workspace` | Research notes, upstream references and legacy theme CSS copied as reference; active workspace remains `apps/web/src/ui/AdaptiveWorkspace.tsx` |
| MycoMind logo asset | `apps/web/public/mycomind-logo.webp` | Original brain/circuit logo migrated from the XX1 frontend and now used in the Unified sidebar |
| PerchReedsy integration record | `docs/PERCHREEDSY-INTEGRATION.md` | Historical integration and IndexedDB data-safety notes migrated; manuscript transfer remains a separate approval-gated task |
| GhostDesk Browser Runtime Adapter | `engines/adapters/ghostdesk` | User-authored Playwright wrapper migrated with URL/network and form safeguards; upstream GhostDesk source remains an external FSL dependency and the runtime is not yet wired into Unified |

Document Platform records 170 passing tests in its migrated `ENGINE-STATUS.md`, but its test suite was not rerun after the copy; it remains private and pending licensing review.

The library MCP now resolves catalog paths from the Unified repository root rather than `~/Standalone/library`. Its refreshed index contains 44 first-party items and points at the migrated package/template/engine locations. Live stdio MCP smoke tests initialized the server, listed tools, searched the catalog, staged an MIT UI package and VoiceControl into a temporary project, staged an internal-only Marketplace engine with its no-redistribution notice, and correctly blocked the Legal Intelligence Library pending authority review; temporary test files were removed.

## Replaced by Unified runtime modules

The older Python Standalone app source has already been migrated and adapted under `backend/app/` and `backend/static/`. Unified has TypeScript equivalents for project and file handling, Codex runs, run events, approvals, plugin/MCP management, preview management, library search/staging, original tool catalog and adaptive workspace. The active TypeScript app uses the Python agent-team bridge; not every legacy FastAPI route is active. The custom-tool builder remains available as migrated Python source but is not yet exposed as a Unified UI workflow. GhostDesk host adapters are retained; the upstream desktop source is not vendored because its FSL license has a competing-use restriction.

## Third-party sources

The large `Third-Party Engines` folder contains upstream source checkouts and research candidates, not first-party MycoMind engines. Unified keeps the upstream URLs, license notes and integration rules in `engines/THIRD-PARTY-SOURCES.md`; active adapters and selected extracted packages are migrated separately. Do not copy every upstream checkout into the monorepo or treat a sparse clone as a verified dependency. Re-fetch a pinned upstream only when an actual project needs it.

## Current consolidated verification — 2026-12-18

- Unified TypeScript typecheck passed.
- Unified application suite: 14 files, 46 tests passed.
- UI Components: 29 tests passed; Legal Evidence Components: 10 passed; Newsletter Components: 23 passed (62 component tests total).
- Platform Foundations: 23 tests passed across five packages; each package TypeScript build passed.
- CivicSignal contracts: TypeScript check passed; 6 tests passed.
- Engineering calculators: 18 deterministic tests passed; 747 seeded fuzz runs found zero failing findings and zero infinite-value notes.
- Geospatial/scene engines: 68 tests passed across eight packages.
- Studio Control Plane: 11 tests passed.
- Browser Agent Adapter: 4 tests passed; Document Intelligence Adapter: 4 tests passed (combined run: 8 passed).
- Python backend: 83 tests passed (9 FastAPI deprecation warnings only).
- Original tools MCP: 149 catalog entries (60 available, 30 blocked, 59 approval-gated); direct medium-risk call rejected, pending approval persisted to a temporary shared DB, hidden execute tool not advertised. No medium/high-risk action was executed.
- Production web build passed: 3,750 modules transformed in 17.35 seconds. Non-fatal chunk-size warning remains for PDF/Book Studio assets.
- Marketplace Domain (16), Evidence Graph (15), PDF Engine (13), Workflow Engine (309 passed/2 skipped), Veritio Evidence (3) and Web Ingestion Adapter (8) are previously recorded package-suite results. Document Platform's 170 tests and Legal Intelligence Library's 77-pass/1-skip record are prior source-run results, not included in this final Unified verification pass.

No aggregate total is published because suite scopes overlap. See `docs/BUILD-STATUS.md` for the per-suite current evidence.

## Retirement gates

- **Backups completed:** full-history Git bundles for Original, Standalone, XX1, Studio and TanStack starter are verified under `~/.mycomind/legacy-backups/`; a 15 MB Unified working-tree snapshot is also secured. Standalone SQLite/local data and legacy environment files are privately archived.
- **Source migration completed:** first-party engines, component sources, adapters, research notes, the latest Original-repo CivicSignal/calculator delta and third-party commit pins are present in Unified.
- **Remaining before local deletion:** inspect nested third-party checkout statuses and confirm no unique local-only files remain outside the private backups; check for processes, launch agents or environment variables still pointing to legacy roots; then remove only the audited legacy source folders.
- **Remaining before GitHub deletion:** verify each exact remote repository and owner through GitHub, then delete only the five named MycoMind version/source repositories. The first-party paths in Standalone Engines have been inventoried and migrated; its upstream clones can be removed after the nested-checkout status audit.
- Keep `MyCoMind Apps`, portfolio, project configs, project folders, `.mycomind`, `.mycomind-xx1` and other separate products untouched.
