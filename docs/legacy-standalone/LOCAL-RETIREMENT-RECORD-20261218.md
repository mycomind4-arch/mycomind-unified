# Local legacy-source retirement record — 2026-12-18

## Source folders retired after migration and backup

- `~/Projects/Standalone` — legacy app/backend checkout; approximately 570 MB.
- `~/Projects/Standalone Engines` — reusable-engine workspace and upstream source clones; approximately 2.6 GB.
- `~/Projects/.deploy-review/mycomind` — Original MycoMind checkout; approximately 290 MB. Its remote `main` at `e6d05f5` was inspected before retirement.
- Temporary audit clones/extraction under `/tmp`: `mycomindxx1-audit`, `mycomind-studio-audit`, `mycomind-tanstack-audit`, and `mycomind-original-latest`.

## Private backups

Stored under `~/.mycomind/legacy-backups/` with directory mode 0700 and file mode 0600:

- Full-history bundles: `Mycomind-original-20261218.bundle`, `Standalone-20261218.bundle`, `mycomindxx1-20261218.bundle`, `mycomind-studio-20261218.bundle`, `mycomind-tanstack-starter-20261218.bundle`.
- Unified history and working tree: `MyCoMind-Unified-history-20261218.bundle`, `MyCoMind-Unified-working-tree-20261218-final.tar.gz`.
- Standalone local data: `standalone-data-20261218.tar.gz`, consistent `standalone-mycomind-20261218.sqlite3`, `legacy-env-configs-20261218.tar.gz`, and the private GhostDesk patch.
- The local Standalone database's eight project records were preserved, not imported. Seven recorded paths existed at audit time; one did not. The archive includes a legacy GhostDesk token/config and must remain private.

## Explicitly retained

`MyCoMind-Unified`, `MyCoMind Apps`, portfolio, project configs, separate product repositories, `.mycomind`, `.mycomind-xx1`, `.worktrees`, and other project/test folders were not touched. The previously documented `~/MyCoMind-Experiments/MyCoMind-Adaptive-Workspace` path no longer existed at audit time, so nothing was removed there. The QuoteCheck 2 starter extraction remains in the Original Git bundle because it is product-specific rather than a shared engine.

No GitHub repository deletion or Unified commit/push is implied by this local retirement record.
