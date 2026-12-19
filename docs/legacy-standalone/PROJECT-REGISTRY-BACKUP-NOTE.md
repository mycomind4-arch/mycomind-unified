# Legacy Standalone project registry preservation

The old Standalone Python registry database contained eight project records, four messages, ten activity records, one denied approval and fourteen tool-gate decisions. Seven recorded project directories still existed at audit time; one recorded path was missing. These records were not imported into the Unified project registry because Unified's importer copies project folders into its managed workspace and would duplicate user data without approval.

A consistent SQLite backup and the complete legacy `data/` directory are preserved privately under `~/.mycomind/legacy-backups/` (`standalone-mycomind-20261218.sqlite3` and `standalone-data-20261218.tar.gz`). The archive includes the legacy GhostDesk token/config; do not publish it or copy it into the active Unified data home. Import existing project folders only after confirming which ones should be registered and whether duplicate copies are acceptable.
