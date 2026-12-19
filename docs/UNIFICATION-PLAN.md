# MycoMind Unified — consolidation plan

Status: MycoMind Unified is the canonical target. The XX1 foundation, selected original runtime modules, Book Studio, adaptive workspace, and first-party reusable engines are consolidated. Local data and GitHub repository retirement remain gated on backup and final verification.

## Decision

Build one MycoMind product from a clean project directory, using the TypeScript-based XX1 implementation as the active foundation. Do not combine the two applications by copying both runtimes into one process or by merging their Git histories.

The older MycoMind codebase is now a migration source. Reusable capabilities have been brought into Unified only where code, licensing, compatibility and verification could be checked; unresolved or restricted material remains documented rather than blindly copied.

## What this project inherits

The project began from the local XX1 working tree and has since received selected Original and Standalone runtime modules, first-party engines, adapters, package metadata, tests and documentation. Original source repositories remain separate until backup and retirement are complete.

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
- /Users/macdizzle/Standalone: legacy local app. Its runtime source has been migrated/adapted under `backend/`; keep local databases, tokens and logs out of Git and back them up before deleting the old folder.
- /Users/macdizzle/Projects/Standalone Engines: former engine collection. First-party packages are migrated into Unified; third-party source candidates are documented with license and upstream references.
- MyCoMind-Unified: new active consolidation workspace.

## Integration order

1. Establish the baseline. Run XX1 typecheck, app tests, component tests, and production build from this copy. Record actual results.
2. Complete the deterministic builder milestone suite. Test five small generated apps and require independent verification; do not trust model self-report.
3. Create a feature-gap map. Compare the old original and experimental implementations against existing XX1 functionality. Mark each capability as already present, useful to port, intentionally deferred, or obsolete.
4. Port one capability at a time. Use the smallest implementation that fits the Hono/React architecture. Preserve approvals, project isolation, secrets boundaries, and tests.
5. Only then revisit remote deployment. The current platform is local-first and depends on a local Node process, SQLite, Codex authentication, and local project files. A static Cloudflare Pages build alone will not host the full agent runtime. Design an optional remote layer separately; do not expose the local backend or credentials to the internet.

## Explicitly deferred

- Activating every legacy Python/FastAPI route; source is retained under `backend/`, while the TypeScript app remains the primary runtime.
- Bulk copying the entire shared library or third-party source.
- Multi-agent swarms, self-modification, and autonomous agent orchestration.
- GhostDesk or remote desktop control as a default execution dependency.
- Multi-user accounts, cloud database migration, paid provider fallback, and production Cloudflare deployment.

## Completion standard

A capability is not complete until its source, tests, and boundaries are understood; its relevant automated checks pass; and any required local end-to-end behavior has been exercised. Record live model-backed behavior separately from fake-adapter tests. Never label a feature production-ready based only on a successful compile or an agent claim.

## Preservation rules

Do not reset, clean, stash, rebase, or force-push any remaining legacy source working tree before its backup is verified. Do not delete local-only data until its private backup is verified. Keep secrets, local databases, runtime logs, dependency caches, and imported user project folders outside this repository.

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


## M7 pilot and Codex environment update — 2026-12-12

### Confirmed fixes

- Generated React/Vite template: repaired the template lockfile so a clean `npm ci` resolves all three local component packages (MycoMind UI, Legal Evidence, Newsletter). A clean install passed in an isolated generated pilot project, installing 90 packages.
- Codex SDK: updated the unified project from `@openai/codex-sdk` 0.174.0 to 0.177.3, which also updates its embedded platform Codex CLI to 0.177.3. The global Codex installation and `~/.codex/config.toml` were not changed.
- Model selection: added optional `MYCOMIND_CODEX_MODEL` support to the unified agent adapter. It is blank by default; the isolated pilot used `gpt-6-luna`, which was present in the CLI's effective model catalog.
- Skills catalog: the unified app now passes `skills.max_context_tokens=10000` to its Codex subprocess only. This avoids changing the user-wide skills configuration.
- Thread identity: new agent threads use `mycomind-unified` as their source identifier.

### M7 live pilot outcome

The isolated API/database/project workspace was created under `/tmp/mycomind-unified-m7-pilot`; generated project files and test data did not touch the user's normal projects or protected original installation.

- First attempt: blocked by stale Codex model metadata for `gpt-6-astra` before generation.
- Second attempt: blocked by an empty session metadata file referenced by the isolated test project's stored thread ID. That one test-project DB field was cleared so a fresh thread could be created; no global session files were edited.
- Third attempt: surfaced the skill-catalog budget warning. The app was updated to use the supported 10,000-token metadata budget.
- Fourth attempt with the updated SDK, `gpt-6-luna`, and expanded skills budget: Codex reported that the account's current usage limit had been reached. No task code was generated and the independent verifier did not run.

**M7 remains pending.** These pilot attempts are not benchmark results and cannot be counted as generated-app successes or failures. The five-app / three-consecutive-run acceptance target remains unchanged. Do not implement the GitHub clone/import parity feature until M7 can be exercised with a live model-backed build.

### Post-update checks

After the SDK, model-selection, and skills-budget changes, the full local validation sequence passed:
- TypeScript typecheck passed.
- Application tests: 8 files, 25 tests passed.
- Component tests: 9 files, 62 tests passed.
- Production build: passed; Vite transformed 1,582 modules.

These checks validate the platform source and dependency update, not a model-generated project. Re-run the full sequence after any further implementation changes.


## Native Book Studio integration — 2026-12-12

The first substantial capability port is complete in the isolated unified working copy on branch `feature/native-book-studio`. PerchReedsy is mounted directly in the MycoMind React application as `packages/book-studio`; it is not an iframe or imported-project preview. The original PerchReedsy repository remains intact.

The integrated module includes the Tiptap editor, section navigation, book library, IndexedDB persistence, revision history, manuscript import utilities and EPUB/PDF/JSON export. Reedsy Bridge `.djbook` files and full-library `.djlib` backups are accepted through the native Library import flow. Import merging now skips identical manuscripts and preserves conflicting IDs as separate copies with fresh section IDs rather than overwriting existing books.

Validation performed: unified TypeScript typecheck passed; app tests passed (9 files, 29 tests); existing component suites passed (9 files, 62 tests); production build passed; browser smoke verified chapter editing and IndexedDB persistence after reload, with no page errors or horizontal overflow at desktop/mobile sizes.

Remaining work is explicit: the existing AI writing/illustration UI still needs an opt-in provider adapter to MycoMind's provider settings; standalone PerchReedsy library data must be transferred by export/import because browser IndexedDB is origin-scoped; direct Reedsy Bridge extension control is not yet wired; and the wider original-MycoMind/XX1 feature-gap audit continues. See [BOOK-STUDIO-INTEGRATION.md](BOOK-STUDIO-INTEGRATION.md).
