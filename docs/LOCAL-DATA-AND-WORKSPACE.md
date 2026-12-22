# MycoMind Unified local data and workspace

## Persistent data home

The active Unified app uses `~/.mycomind` by default. It is deliberately separate from the legacy `~/.mycomind-xx1` directory. Do not point both app versions at the same database or workspace.

| Path | Purpose |
|---|---|
| `~/.mycomind/db.sqlite` | Projects, runs, messages, settings and plugin records |
| `~/.mycomind/approvals.sqlite` | Approval requests and decisions |
| `~/.mycomind/workspace/projects/` | Imported and newly created project workspaces |
| `~/.mycomind/tool-workspace/` | Original tool runtime's selected working directory |
| `~/.mycomind/original-tools-data/` | Original tool runtime private data |
| `~/.mycomind/original-tools-public/` | Original tool runtime public/export area |
| `~/.mycomind/backend/` | Python compatibility backend state and tool databases |
| `~/.mycomind/ghostdesk/` | GhostDesk adapter state/configuration |
| `~/.mycomind/venv/` | Python environment used by backend tests/adapters |
| `~/.mycomind/legacy-backups/` | Private migration backups and local-only patches; never commit |
| `~/.mycomind/backups/` | Consistent SQLite snapshots created by MycoMind; directory mode 0700 and files mode 0600 |
| `~/.mycomind/backups/restore-previews/` | Verified restore copies isolated from the active database; restore preview never replaces the live DB |

`MYCOMIND_HOME` changes the root. Individual paths can be overridden by the corresponding `MYCOMIND_*` environment variables.

## Start

From the repository root:

```bash
npm run dev:local
```

Defaults for the persistent local instance:
- UI: `http://127.0.0.1:5275`
- API: `http://127.0.0.1:4391`
- Data home: `~/.mycomind`

The standard development command `npm run dev` uses UI `5174` and API `4326` unless overridden.

## Migration safety

- Do not merge `~/.mycomind-xx1` databases automatically.
- Back up the source database and inspect schemas/record counts before any migration.
- Preserve project folders and uncommitted work; never use broad cleanup commands.
- Keep secrets, tokens, local logs and browser profiles out of Git.
- PerchReedsy manuscripts are stored in browser IndexedDB and are not transferred by copying application source. Export a full `.djlib` backup and import it into Book Studio only with user approval; keep the standalone app intact until verification.

## Database backup and restore

The local API supports `GET /api/backups`, `POST /api/backups`, and `POST /api/backups/:id/restore-preview`. Backups use SQLite’s consistent backup API, are stored with private permissions, and are integrity-checked. Restore preview copies a verified backup to a separate database under `backups/restore-previews/`; it never replaces the active database. Activating a restored database remains an explicit operator action after stopping the server and reviewing the backup.
