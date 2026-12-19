> Historical inventory from the retired Standalone Engines folder (2026-12-18). It records source capabilities and verification at the time; current Unified locations and status are authoritative in `docs/ENGINE-CONSOLIDATION-INVENTORY.md`. Legacy paths below have been sanitized.

# Standalone Engines & Reusable Libraries

Central local library for reusable, independently testable engines and components used across current and future projects.

## Original engines

| Engine | Folder | Version | Verification |
|---|---|---:|---|
| PDF Engine | PDF Engine/ | 0.1.0 | 13 tests pass; typecheck and build pass |
| Document Platform | Document Platform/ | 0.1.0 | 170 tests pass across 4 packages; typecheck and build pass |
| Workflow Engine | Workflow Engine/ | local extraction | Broad test suite retained; source ownership/licensing review pending |
| Evidence Graph Engine | Evidence Graph Engine/ | local extraction | Standalone package with focused graph tests |
| God's Eye View extractions | Third-Party Engines/Gods Eye View/ | 0.1.0 collection | 8 independent packages; 68 tests pass |
| Veritio Evidence Engine | Veritio Evidence Engine/ | 0.1.0 | TypeScript build passes; 3 focused integrity tests pass; Workers/D1 adapter pending |
| Platform Foundations | Platform Foundations/ | 0.1.0 | Five independently packaged engines; 23 tests pass; workspace typecheck and build pass |

## Reusable UI libraries

| Library | Folder | Version | Verification |
|---|---|---:|---|
| MyComind Advanced UI Components | Reusable Libraries/UI Components/ | 0.4.0 | 29 tests pass; typecheck, build and npm pack dry-run pass; 0 npm audit vulnerabilities |
| MyComind Legal & Evidence Components | Reusable Libraries/Legal Evidence Components/ | 0.1.0 | 10 tests pass; typecheck, build and npm pack dry-run pass; 0 npm audit vulnerabilities |

The general UI library includes primitives/forms, app shell/navigation, data tables, workflow/timeline, toast/progress, advanced interactions, command palette, AI chat/agent activity/approval patterns, document workspace/upload/review components, lightweight charts, search and filters. See [its component catalog](Reusable%20Libraries/UI%20Components/README.md).

The Legal & Evidence package adds evidence exhibit cards, source citations/provenance, chronological evidence and deadline timelines, claim-to-evidence matrices (supports / contradicts / context / unresolved), audit trails, document comparisons and annotations, plus neutral procedural status badges. It is a presentation layer only; it does not verify evidence, determine legal sufficiency or calculate deadlines. See [its README](Reusable%20Libraries/Legal%20Evidence%20Components/README.md).

## Standalone adapters

| Adapter | Folder | Version | Verification |
|---|---|---:|---|
| Document Intelligence Adapter | Document Intelligence Adapter/ | 0.1.0 | 4 tests pass; Docling runtime not installed |
| Browser Agent Adapter | Browser Agent Adapter/ | 0.1.0 | 4 tests pass with fake Browser Use modules; runtime not installed |
| Web Ingestion Adapter | Web Ingestion Adapter/ | 0.1.0 | 6 tests pass with fake HTTP; live Firecrawl service not installed |

## Third-party source library

These are isolated upstream projects, not yet promoted into our own engines.

| Engine candidate | Source | License | Current audit |
|---|---|---|---|
| Docling | Third-Party Engines/Docling/ | MIT | Source checkout; integration adapter created; runtime benchmark pending |
| Browser Use | Third-Party Engines/Browser Use/ | MIT | Source saved; syntax check passed; local adapter created |
| OpenHands SDK | Third-Party Engines/OpenHands SDK/ | MIT | Core/tools source saved; syntax check passed; reuse guide created |
| Firecrawl Local | Third-Party Engines/Firecrawl Local/ | AGPL-3.0 | Source saved; Cargo metadata passed; adapter created; binary not built |
| RAGFlow | Third-Party Engines/RAGFlow/ | Apache-2.0 | Remote audit only; too large for current Mac install |
| GoRules ZEN | Third-Party Engines/GoRules ZEN/ | MIT | Source checkout and local audit; integration deferred |
| Veritio Evidence Protocol | Third-Party Engines/Veritio Evidence Protocol/ | Apache-2.0 | Source checkout; selected evidence engine extracted |

See [Third-Party Engines/README.md](Third-Party%20Engines/README.md) for the complete candidate catalog, licenses, integration guidance and audit notes.

## Standards

1. Keep product UI, billing, authentication, mailing providers and vertical-specific business rules outside generic engines.
2. Include source, tests, standalone manifests, README, license and third-party notices where licensing permits.
3. Every promoted engine or component package must install and build independently.
4. Record tested capabilities and known limitations honestly.
5. Preserve upstream license and attribution; do not assume public source means unrestricted relicensing.
6. Keep vendor source isolated. Promote only deliberate, tested adapters into original packages.
7. Record whether a capability is truly local or depends on hosted APIs, hosted models, browser providers, or paid credits.
8. Components should be accessible, themeable, composable, and free of hidden network calls or telemetry.
9. Evidence presentation must preserve source provenance and distinguish supporting, contradictory, contextual and unresolved material; a UI label never establishes truth.

## Quick starts

PDF Engine:

    cd "PDF Engine"
    npm install
    npm test
    npm run typecheck
    npm run build

UI Components:

    cd "Reusable Libraries/UI Components"
    npm install
    npm test
    npm run typecheck
    npm run build

Legal & Evidence Components:

    cd "Reusable Libraries/Legal Evidence Components"
    npm install
    npm test
    npm run typecheck
    npm run build

Document Intelligence Adapter:

    cd "Document Intelligence Adapter"
    python -m unittest discover -s tests -v

Browser Agent Adapter:

    cd "Browser Agent Adapter"
    python -m unittest discover -s tests -v

Web Ingestion Adapter:

    cd "Web Ingestion Adapter"
    npm test

Document Platform:

    cd "Document Platform"
    pnpm install
    pnpm test
    pnpm typecheck
    pnpm build

The Document Platform workspace is marked private pending licensing review. Workflow Engine and other extractions retain their ownership/licensing review notes; do not publish them until cleared.

## Marketplace libraries

| Library | Folder | Version | Verification |
|---|---|---:|---|
| Marketplace Domain Engine | Reusable Libraries/Marketplace Domain Engine/ | 0.1.0 | 16 Node.js tests; no runtime dependencies |

The Marketplace Domain Engine contains provider-independent catalog filtering, trusted-price order calculation, fulfillment status derivation, rating aggregation, role checks and inventory planning. Inventory changes must still be committed inside a database transaction, and authorization must run server-side. It remains private pending source ownership/licensing review.

Quick start:

    cd "Reusable Libraries/Marketplace Domain Engine"
    npm test


## Legal intelligence and jurisdiction engines

| Library | Folder | Scope | Verification |
|---|---|---|---|
| Legal Intelligence Library | Legal Intelligence Library/ | Source registry, citation parsing/resolution, statutory retrieval, deadline arithmetic, jurisdiction packs, Social Security disability evidence workflows | 78 tests previously passing across six core packages and the SSA pack/engine; rerun after relocation |

The Legal Intelligence Library is the home for reusable legal-domain engines and jurisdiction-specific knowledge. It includes the Social Security source pack and adult disability evidence-readiness engine. Its legal evidence UI components remain separately packaged under Reusable Libraries/Legal Evidence Components/ because they are presentation components intended for reuse by non-legal apps too.

Quick start:

    cd "Legal Intelligence Library/Social Security/Disability Evaluation"
    python3 -m unittest discover -s tests -v

    cd "../.."
    python3 -m unittest discover -s tests -v

See [Legal Intelligence Library README](Legal%20Intelligence%20Library/README.md) and [catalog](Legal%20Intelligence%20Library/CATALOG.md).


## Platform foundations

The five reusable application foundations live in [Platform Foundations](Platform%20Foundations/README.md): Backend Foundation, Universal Forms, Search & Knowledge, Notifications, and Observability. Each is an independent private workspace package with its own manifest, TypeScript build, README and focused tests. The implementations are provider-neutral; production databases, identity services, vector stores, notification vendors, schedulers and telemetry exporters must be injected.

Quick start:

    cd "Platform Foundations"
    npm run verify

See [Platform Foundations README](Platform%20Foundations/README.md) for package names, integration rules and maturity limits.


## Newsletter publishing components

| Library | Folder | Version | Verification |
|---|---|---:|---|
| MyComind Newsletter Engine | Reusable Libraries/Newsletter Engine/ | 0.1.0 | 23 tests pass; typecheck and build pass; XX1 component and full app builds pass |

The package covers campaign composition and human approval, templates, subscriber management, segments and preferences, HTML preview, metrics, automation steps, public archive cards, consent signup, compliance footer, CSV import, deliverability checks and provider adapter contracts. It is synchronized to `the retired Standalone library` for the original MycoMind library and to `the retired MycoMind XX1 checkout` for XX1. See the package README and CONSUMERS.md for integration details.
