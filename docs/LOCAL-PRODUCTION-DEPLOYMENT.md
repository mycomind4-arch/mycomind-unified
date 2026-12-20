# Local production deployment

## Decision
Keep the full MycoMind runtime on the Mac. The API, SQLite memory, approved filesystem roots, local tools and agent processes belong to the local user session. A Cloudflare static site alone cannot provide these capabilities. Do not expose the local API publicly or copy private data to a hosted frontend.

## First release target
- Build the React UI with the existing npm build.
- Run the Hono API and serve the built UI from the same loopback origin in a dedicated production launcher, separate from the development server.
- Retain the existing ~/.mycomind data home and approved workspace roots. Back up the databases before migrations; never copy a live SQLite file without a consistent backup.
- Keep development and production ports distinct. Verify health, UI, task handoffs and local workspace access before switching the user's active launcher.
- Provide an explicit stop command and logs. Do not install a login service without approval.

## Optional hosted layer
A public portfolio or product landing page may be hosted separately on Cloudflare. It must not contain local credentials, private memory or filesystem access. A future remote-control feature requires a separately designed and reviewed authenticated architecture; it is not part of this release.

## Release gates
1. Build and test the local production launcher against a temporary data home.
2. Verify UI and API work together on loopback, including restart and persistence.
3. Verify the existing development instance remains untouched.
4. Confirm backup and rollback procedure before switching the active instance.
5. Commit and push source changes; do not create paid resources without approval.

## Current status
The source build and main test suite passed at commit 610ca83. A local production preview launcher is available at scripts/start-local-production.sh. It was smoke-tested with a temporary data home: UI, API settings and health responded successfully. A subsequent isolated smoke test passed memory persistence across restart, browser rendering, and same-origin API access. Full interactive agent and task-resume journeys remain unverified. No full-app cloud deployment has been made.

## Launch

After `npm run build`, run `bash scripts/start-local-production.sh` from the repository root. The default UI is http://127.0.0.1:5276 and API port is 4392. Ctrl-C stops the launcher. This uses Vite preview and the local TypeScript runtime, so it is a local production preview, not a hardened public server.

## Repeatable smoke test

Run `node scripts/smoke-local-production.mjs` after building. It uses temporary data and ports 4493/5377, and defaults to Google Chrome on macOS. Set `MYCOMIND_CHROME_PATH` for another Chromium executable. The temporary test directory is retained for inspection.
