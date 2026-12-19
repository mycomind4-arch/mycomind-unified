# Original repository remote delta — 2026-12-18

The local Original checkout was at `6bb517b`; after fetching, `origin/main` was `e6d05f5`. The full history was bundled at `~/.mycomind/legacy-backups/Mycomind-original-20261218.bundle` and verified before any retirement.

## Migrated from the remote delta

- `shared-library/CivicSignal Contracts/` → `packages/civicsignal-contracts/`. The package has six passing tests and a passing TypeScript check. The source repository did not supply an explicit package license, so this package is marked `UNLICENSED`/internal-only pending the owner's decision.
- `shared-library/Calculator Engine Library/packages/engineeringbible/` → `packages/engineeringbible-calculators/`. MIT license and notices retained; 18 deterministic tests pass and 747 seeded fuzz runs report zero findings.
- Calculator source audit, extraction queue, test log and third-party notices → `docs/engineering-calculators/`.
- The calculator-specific GitHub Actions workflow was adapted into `.github/workflows/reusable-engine-tests.yml` for Unified workspaces.

## Already represented in Unified

- `shared-library/Reusable Libraries/MyComind TanStack Starter/` matches `templates/tanstack-start/` apart from README wording; the Unified copy retains the richer current README and the merged `llms.txt` guidance.
- Component Foundry, UI Components, Legal Evidence Components, Marketplace Domain Engine and Voice Agent Components are already represented under `packages/`.
- Browser Agent Adapter, Document Intelligence Adapter, Document Platform, Evidence Graph Engine, Legal Intelligence Library, PDF Engine, Platform Foundations, Veritio Evidence Engine, Web Ingestion Adapter and Workflow Engine are represented under `engines/` and/or `packages/` as recorded in the consolidation inventory.

## Preserved but not merged into the shared engine catalog

`shared-library/Reusable Libraries/Quotecheck-2 Starter Extraction/` is a product-specific QuoteCheck 2 app/starter, not a general-purpose MycoMind engine. It remains available in the verified Original Git bundle. The separate QuoteCheck project directories were left untouched; do not replace them with this extraction without a deliberate project-level comparison.
