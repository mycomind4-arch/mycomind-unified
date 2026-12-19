# MycoMind Unified — source map

**Current state (2026-12-18):** MycoMind Unified is the canonical application and reusable-engine home. The legacy repositories and local folders are migration sources, not active development targets.

| Source | Role in consolidation | Handling |
|---|---|---|
| `mycomind4-arch/mycomindxx1` | Earlier technical foundation | App/runtime code and unique features are consolidated here. The local working checkout was not found during the 2026-12-18 audit; the GitHub repository remains a retirement candidate after a full-history backup. Audited remote `main` at `f62f4f8`; no newer remote commits were found. Full-history bundle verified at `~/.mycomind/legacy-backups/mycomindxx1-20261218.bundle`. Keep `~/.mycomind-xx1` data separate and untouched. |
| `mycomind4-arch/Mycomind` | Original Manus-derived application and tool runtime | Local checkout was at `6bb517b`; remote `origin/main` advanced to `e6d05f5` and was inspected. CivicSignal contracts and the MIT engineering calculator package from the remote delta were migrated into `packages/civicsignal-contracts` and `packages/engineeringbible-calculators`. Full-history bundle verified at `~/.mycomind/legacy-backups/Mycomind-original-20261218.bundle`. The product-specific QuoteCheck 2 starter extraction remains in that bundle rather than being mixed into the shared engine catalog; separate QuoteCheck project folders were left untouched. |
| `~/Standalone` | Former Python MycoMind app and local state | App modules are migrated/adapted under `backend/`. Full-history bundle, consistent SQLite backup and complete local `data/` archive are secured under `~/.mycomind/legacy-backups/`. Eight old project records are preserved (seven recorded paths existed, one was missing); they were not imported or moved. |
| `~/Projects/Standalone Engines` | Former reusable engine/component collection | First-party packages and adapters are migrated into `packages/`, `engines/`, `templates/` and `docs/`. Third-party source candidates are represented by 22 pinned checkout records and migrated audit notes; GhostDesk patch and local environment files are privately backed up. Re-fetch upstream source only when needed. |
| `mycomind4-arch/mycomind-studio` | Earlier control-plane prototype | Core project registry, autonomy policy, agent catalog and orchestration port migrated to `packages/studio-control-plane`; InsForge-specific migration and MailMyPDF manifests were intentionally not copied. Full-history bundle verified at `~/.mycomind/legacy-backups/mycomind-studio-20261218.bundle`. |
| `mycomind4-arch/mycomind-tanstack-starter` | Earlier app starter repository | Its unique `llms.txt` guidance was merged into `templates/tanstack-start/`; the Unified template is the richer local starter. Full-history bundle verified at `~/.mycomind/legacy-backups/mycomind-tanstack-starter-20261218.bundle`. |
| `~/.mycomind-xx1` | Legacy XX1 data/config directory | Not a source checkout. Keep separate and do not delete or merge automatically. |
| `~/Projects/MyCoMind-Portfolio` | Separate project portfolio | Not a MycoMind runtime version; keep it separate. |
| `~/Projects/MyCoMind Apps` | Independent user applications | Not a MycoMind runtime version; keep every project separate. |

## Current migration sources of truth

- Active app: `apps/web/` and `apps/server/`.
- Reusable TypeScript packages: `packages/*` (44 catalog entries, including the Studio control-plane and eight geospatial/scene engines).
- Python/document platform engines and adapters: `engines/`, including the migrated GhostDesk wrapper; the upstream GhostDesk source remains external.
- Optional TanStack application starter: `templates/tanstack-start/`.
- Original Python app/runtime reference and selected integrations: `backend/`.
- Migration evidence and deletion gates: `docs/ENGINE-CONSOLIDATION-INVENTORY.md`.

No legacy local folder or GitHub repository should be deleted until its unique source, Git history and local-only data are accounted for and the Unified checks pass.
