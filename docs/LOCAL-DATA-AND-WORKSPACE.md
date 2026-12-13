# MycoMind local data and workspace

## Separate, persistent storage

The unified MycoMind app stores its local state under `~/.mycomind` by default. It does not use the legacy XX1 directory `~/.mycomind-xx1`.

- `db.sqlite`: projects, runs, settings and plugin records.
- `approvals.sqlite`: gated tool approvals.
- `workspace/projects/`: imported and newly created project working copies.
- `tool-workspace/`: local workspace used by the original MycoMind tool runtime.
- `original-tools-data/` and `original-tools-public/`: local tool runtime data.
- `soundscapes/`: locally rendered test media.

The path can be changed by setting `MYCOMIND_HOME`. Individual paths can be overridden with the corresponding `MYCOMIND_*_PATH`, `MYCOMIND_*_DIR`, or `MYCOMIND_PROJECTS_ROOT` variables.

## Start the persistent local instance

From the repository root:

```bash
npm run dev:local
```

Defaults:
- UI: `http://127.0.0.1:5275`
- API: `http://127.0.0.1:4391`
- Data home: `~/.mycomind`

Override ports with `MYCOMIND_WEB_PORT`, `MYCOMIND_API_PORT`, and `PORT`.

The original XX1 app and its database remain separate. Do not point the unified app at XX1's database while both apps are running. A deliberate migration should be done from a verified backup with schema and record reconciliation.

## Current cutover status

- Persistent local storage is configured and the local instance has been started.
- The previous temporary verification instance remains available on its separate ports.
- The existing XX1 instance has not been stopped or overwritten.
- No production/Cloudflare cutover has been performed.
- PerchReedsy manuscripts remain in the standalone app until a full `.djlib` export is imported into Book Studio.
