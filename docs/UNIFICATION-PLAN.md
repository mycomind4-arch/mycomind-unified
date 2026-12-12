# MycoMind Unified — consolidation plan

Status: new isolated working copy created; feature consolidation is not yet complete.

## Decision

Build one MycoMind product from a clean project directory, using the TypeScript-based XX1 implementation as the active foundation. Do not combine the two applications by copying both runtimes into one process or by merging their Git histories.

The older MycoMind codebase remains a read-only source of proven features, component packages, workflows, and lessons. Bring those capabilities into the unified project only when the code is understood, licensed for reuse, compatible with the active stack, and independently tested.

## What this project inherits

The project was copied from the local XX1 working tree, not reconstructed from the remote main branch. It therefore carries forward the local working changes that existed at the time of the copy, including the newsletter component package and associated documentation. The original XX1 folder was not modified.

The active foundation includes:
- React 19 + Vite frontend.
- Hono API, SQLite and Drizzle persistence.
- Official Codex SDK adapter plus deterministic fake adapter.
- Persisted run events, SSE replay, cancellation and bounded repair.
- Independent project verification, Git checkpoints and guarded rollback.
- Local project import, source editing and preview.
- Existing MycoMind UI, Legal Evidence and Newsletter component packages.
- Existing library and original-tools MCP integration, subject to the documented risk gates.

## Source boundaries

- mycomind4-arch/mycomindxx1: foundation source. Keep the original repository intact.
- mycomind4-arch/Mycomind: source-review snapshot containing the older original and experimental applications plus shared library. Reference it; do not bulk-merge it.
- /Users/macdizzle/Standalone: protected local installation. Read-only; do not edit its code, databases, credentials, runtime data, or running processes.
- /Users/macdizzle/Standalone Engines: shared component/engine source. Inspect individual packages and their licenses before reuse.
- MyCoMind-Unified: new active consolidation workspace.

## Integration order

1. Establish the baseline. Run XX1 typecheck, app tests, component tests, and production build from this copy. Record actual results.
2. Complete the deterministic builder milestone suite. Test five small generated apps and require independent verification; do not trust model self-report.
3. Create a feature-gap map. Compare the old original and experimental implementations against existing XX1 functionality. Mark each capability as already present, useful to port, intentionally deferred, or obsolete.
4. Port one capability at a time. Use the smallest implementation that fits the Hono/React architecture. Preserve approvals, project isolation, secrets boundaries, and tests.
5. Only then revisit remote deployment. The current platform is local-first and depends on a local Node process, SQLite, Codex authentication, and local project files. A static Cloudflare Pages build alone will not host the full agent runtime. Design an optional remote layer separately; do not expose the local backend or credentials to the internet.

## Explicitly deferred

- Wholesale import of the old Python/FastAPI runtime.
- Bulk copying the entire shared library or third-party source.
- Multi-agent swarms, self-modification, and autonomous agent orchestration.
- GhostDesk or remote desktop control as a default execution dependency.
- Multi-user accounts, cloud database migration, paid provider fallback, and production Cloudflare deployment.

## Completion standard

A capability is not complete until its source, tests, and boundaries are understood; its relevant automated checks pass; and any required local end-to-end behavior has been exercised. Record live model-backed behavior separately from fake-adapter tests. Never label a feature production-ready based only on a successful compile or an agent claim.

## Preservation rules

Do not reset, clean, stash, rebase, or force-push the source XX1 working tree. Do not alter the protected original installation. Keep secrets, local databases, runtime logs, dependency caches, and imported user project folders outside this repository.

## Baseline validation — 2026-12-11

Executed in this isolated copy after clean dependency installation:

- Dependency installation: passed (318 packages installed).
- TypeScript typecheck: passed.
- Application test suite: 8 files, 25 tests passed.
- MycoMind UI component suite: 6 files, 29 tests passed.
- Legal Evidence component suite: 1 file, 10 tests passed.
- Newsletter component suite: 2 files, 23 tests passed.
- Production build: passed; Vite transformed 1,582 modules and emitted the web bundle.

These are local build/test results. They do not certify a live Codex-generated build, production runtime, Cloudflare deployment, or the future feature integrations from the older original application.
