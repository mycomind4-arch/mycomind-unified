> Historical integration record originally written for MycoMind XX1. MycoMind Unified now contains the Book Studio workspace, but this document does not prove that the old project registration, preview port, or IndexedDB manuscript data has been migrated. Verify the current project registry and use a reviewed, duplicate-aware transfer before moving book records.

# PerchReedsy integration in MycoMind Unified

## Current integration

PerchReedsy is registered as a managed MycoMind Unified project:

- Project name: PerchReedsy Book Studio
- Project ID: 74cd1426-966d-47a7-91f4-4e4116f6ae15
- Workspace path: `workspace/projects/perchreedsy-book-studio`
- Original source: `~/Projects/MycoMind Apps/perchreedsy`
- Git history: preserved by the MycoMind project importer

Open MycoMind Unified at `http://127.0.0.1:5174`, select **PerchReedsy Book Studio** under Projects, and use the built-in Local preview panel. The current preview was verified ready at `http://127.0.0.1:5180`.

## Local preview configuration

The imported copy has a MycoMind-specific development script so the editor and its local API do not compete for the same port:

- Vite editor preview: MycoMind allocates a port (currently 5180).
- PerchReedsy Express API: port 5301.
- Vite `/api` proxy: `http://127.0.0.1:5301`.

These changes exist only in the imported workspace copy. The original PerchReedsy repository was not edited by this integration.

## Data and safety boundaries

- The import copied source files and preserved Git history; it did not delete or alter the original repository.
- The source repository's existing uncommitted changes were preserved in the imported snapshot.
- Book data remains in browser IndexedDB. The MycoMind preview uses a different browser origin from the original app, so existing manuscripts do not automatically appear in this copy.
- Do not overwrite or merge manuscript records automatically. Use the existing PerchReedsy backup/import formats and add a reviewed, duplicate-aware migration path before moving a library.
- The Reedsy Bridge remains a separate browser extension/workflow; no Reedsy credentials are stored in MycoMind.
- Cloudflare AI/image services are not configured by this integration. Local editing, import/export and preview are separate from provider configuration.

## Verification

- MycoMind Unified TypeScript typecheck: passed.
- MycoMind Unified tests: 8 files, 25 tests passed.
- Imported PerchReedsy production build: passed (Vite emitted a large-chunk advisory).
- MycoMind preview manager: PerchReedsy preview returned HTTP 200 and status `ready`.
- A headless Playwright UI check could not run because this Mac has no Playwright Chromium binary installed; no browser download was initiated.

## Remaining integration milestone

Book Studio is now a first-class Unified workspace. The remaining milestone is a user-approved, duplicate-aware transfer from the existing PerchReedsy IndexedDB library. Keep the standalone PerchReedsy app usable until the migrated library is verified.
