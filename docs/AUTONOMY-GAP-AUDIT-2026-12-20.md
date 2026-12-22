# MycoMind Autonomous Development Platform — Gap Audit

**Audit date:** 2026-12-20
**Repository:** `~/Projects/MyCoMind-Unified`
**Branch:** `main`, at `1e21f5f`
**Scope:** Source and documentation inspection of the canonical Unified repository. This is not a live certification of all provider workflows.

## Executive assessment

MycoMind is a substantial local-first development workbench with real agent, filesystem, MCP, memory, preview, Git checkpoint, repair and verification infrastructure. It is not yet a fully autonomous application development platform.

The main problem is not a lack of features or another UI. It is the gap between code that exists and a reliable, repeatable, independently verified end-to-end development workflow. The live model-backed agent path and real specialist delegation have not been certified. Verification is narrowly coupled to npm projects and a locally installed Chrome browser. Model usage/cost budgets, provider portability, and project-scoped integration permissions are incomplete.

## What is already present

- React/Vite UI and Hono API; local-first SQLite persistence.
- Codex SDK execution for project runs and ordinary conversations; live web search enabled in Codex runs.
- Shared MCP gateway, plugin registry, GitHub and Google Drive providers, original MycoMind tools and reusable library tools.
- Python specialist roster/planner and TypeScript bridge, with native Codex multi-agent configuration enabled.
- Project and conversation workspaces; owner-approved filesystem roots with read/read-write controls and path/symlink defenses.
- Durable memory, FTS5 search, provenance/confidence labels, task handoffs and restart recovery records.
- Project-run event stream, cancellation, Git pre/post checkpoints, guarded rollback, local preview manager, independent verification and bounded repair.
- Book Studio, Marketing Workspace and shared UI component package.
- Project folder and GitHub import routes.

These are meaningful foundations. They should be completed and proven rather than replaced.

## Critical blockers

### P0 — Prove the live development loop

1. **Live Codex task completion is not certified.** Repository documentation records a prior live attempt blocked by the local Codex account usage limit. Unit tests and SDK configuration do not prove a real model can inspect a project, use MCP tools, edit files, run checks and return a correct result.
2. **Real specialist delegation is unverified.** The Python roster, swarm planner, TypeScript bridge and Codex `multi_agent_v2` settings exist. Actual specialist spawn, completion, failure handling, handoff and independent QA have not been demonstrated end-to-end.
3. **No complete acceptance journey has been certified.** The minimum proof must be a disposable app brief through planning, implementation, preview, browser interaction, tests, repair, independent verification and Git checkpoint.
4. **Verification is too narrow for a general app builder.** `verification-manager.ts` requires `package.json`, runs npm scripts, requires `build`, and launches Chrome through Playwright. Static HTML can be previewed but cannot pass this verifier as written. Non-npm projects and projects without a `build` script are not supported by this verification path.
5. **Browser verification depends on installed Chrome.** The verifier uses `chromium.launch({ channel: 'chrome' })`. Prior build notes say the MycoMind browser review was not completed because the browser binary was unavailable. A browser test that cannot reliably launch cannot certify UI behavior.

### P1 — Close architecture and autonomy gaps

6. **No provider-independent agent runtime.** The main development path is Codex-specific. OpenRouter currently provides a separate text-completion/model-catalog path, not a verified interchangeable coding-agent backend. A Codex account limit or provider outage can stop the core development workflow.
7. **No enforceable model/token/cost budgets.** There is a specialist concurrency cap and a hard run timeout, but no verified per-run/per-agent token or spend budget, usage accounting, cost ceiling or automatic stop based on spend.
8. **No durable structured development plan and acceptance contract.** The coordinator is instructed to plan internally, but the platform does not yet consistently persist a structured architecture, task graph, acceptance criteria, test plan and owner-approved scope before major work.
9. **No autonomous recovery after interrupted execution.** Runs are marked failed after backend restart and task handoffs preserve context. A later turn can resume from evidence, but the same run is not automatically restarted and reconciled.
10. **Conversation work and project work have different guarantees.** Ordinary conversations use Codex and task continuity, but the project-run path owns the independent verification/repair/checkpoint lifecycle. A build initiated outside a managed project does not receive the same certification path.
11. **Filesystem capability remains incomplete.** Owner-approved roots support list/read/write-existing/create/move. Search and copy are roadmap items; delete is intentionally withheld. Reads and writes have fixed size limits. External approved roots do not automatically gain a safe, project-aware terminal/preview/test lifecycle.
12. **Browser/desktop interaction is incomplete.** GhostDesk's wrapper is migrated but not wired into the active runtime. Playwright smoke verification is not a substitute for a robust browser operator that can exercise authenticated web apps and complex user journeys.
13. **Framework/runtime support is narrow.** Preview and verification assume npm-oriented projects, with a single curated TanStack starter documented. There is no certified starter/runtime matrix for common frontend, backend, full-stack, Python or mobile app projects.
14. **Project-scoped integration permissions are missing.** Connected MCP plugins are shared across projects. The original MycoMind tools have low/medium/high risk handling and one-time owner approval for medium/high actions, but this policy is not demonstrated as a uniform enforcement layer for every third-party MCP tool. Least-privilege per-project grants and consistent risk classification are needed.
15. **Memory quality controls remain incomplete.** Durable memory and FTS5 retrieval exist, but owner correction/supersession/retention controls and broader retrieval relevance evaluations remain outstanding. Agent-authored findings correctly remain unverified.
16. **Deployment and release are not a certified workflow.** Git checkpoints and GitHub integration exist, but repeatable CI, deployment adapters, environment/secrets validation, release evidence and rollback verification are not yet certified as one owner-controlled pipeline.
17. **Media production endpoints are incomplete.** Illustration generation and image storage API routes explicitly return 503; image/video surfaces are not full production editors. This is secondary to the coding-agent blockers, but limits app asset workflows.

## Important engineering constraints

- Preserve the current uncommitted work. At audit start, the working tree contained 28 modified tracked files and multiple untracked implementation/test/documentation files. No reset, checkout, cleanup or source edits were performed for this audit.
- The active branch was `main`, aligned with `origin/main` at `1e21f5f` before the current uncommitted changes.
- The repository's own rules require local-first operation, preservation of user changes, one capability at a time, independent verification and explicit approval for destructive or consequential external actions.
- Do not treat historical test totals in `docs/BUILD-STATUS.md` as fresh results for this audit.

## Recommended completion sequence

### Gate 1 — Certify one real app build
Use a disposable project and a small, deterministic brief. Prove live Codex authentication, project inspection, MCP discovery/calls, file edits, dependency install, preview, browser interaction, test/build execution, bounded repair, independent verification and Git checkpoint. Capture run events and artifacts. Do not expand features until this passes.

### Gate 2 — Make verification runtime-aware
Introduce a project verification contract that detects supported runtimes and package managers. Separate required checks from optional checks. Support static sites and at least the selected primary web stack. Ensure browser automation can provision/use a known browser binary and produce screenshots, console/network errors and interaction evidence.

### Gate 3 — Make the agent workforce real and bounded
Certify native specialists, explicit task ownership, independent reviewer separation, single-writer protection, specialist handoffs/failure recovery, and per-run/per-agent time, token and spend budgets. Persist usage and stop safely at configured limits.

### Gate 4 — Unify the development lifecycle
Route both conversation-initiated and project-initiated build work through the same managed project/task lifecycle, verification and checkpoint pipeline. Add a persisted plan, acceptance criteria, task graph and resumable execution state.

### Gate 5 — Security, provider portability and release
Apply one risk/approval policy to all MCP tools; add project-scoped integration permissions; introduce a provider-independent agent interface and at least one tested fallback; then certify GitHub/CI/deployment workflows with explicit owner approval.

### Gate 6 — Expand framework and product capabilities
Add a small, explicitly supported starter matrix and runtime adapters. Only then expand GUI automation, image/video production and additional editors.

## Definition of done: autonomous development platform

MycoMind should not be called fully autonomous until it can repeatedly complete a fresh app brief without manual tool orchestration, preserve existing work, plan and execute bounded tasks, use specialists when beneficial, install/run the correct stack, interact with the live app in a browser, detect and repair defects, independently verify acceptance criteria, recover from interruption, account for model cost, and produce auditable Git/release evidence—with owner approval for destructive, paid, publishing or production actions.

## Audit verification status

- Repository identity, branch, recent commits and working-tree state inspected.
- Architecture rules, README, build status, capability inventory and roadmap inspected.
- Core Codex, run manager, verification, preview, filesystem, plugin gateway and original-tools approval implementation inspected.
- `npm run typecheck` completed successfully in the audit command sequence (the following `npm test` process started).
- Full current test-suite result was not available at the time this report was written. Historical suite totals are not represented as a fresh pass.
- No source code, user data, credentials, databases, Git history, remote branches or deployments were changed.


## Fresh test run result — 2026-12-20

The audit's `npm run typecheck` completed successfully. The subsequent `npm test` completed with **1 failed test file, 20 passed; 1 failed test, 72 passed (73 total)**.

Failure:
- `packages/book-studio/src/lib/production-preflight.test.ts`
- Test: `flags external images and missing alt text without claiming certification`
- Assertion at line 15 expected severity `warning` for the image finding but received `blocker`.

The other 20 test files passed, including the new run-manager, web-search, book-rebuild, continuity, filesystem, agent bridge and plugin-manager suites. The plugin-manager suite took approximately 77 seconds; the full Vitest run took approximately 83 seconds and spawned 21 isolated workers.

This is a real current test failure in the uncommitted working tree. It was not modified during the audit. The test and implementation need to be reconciled deliberately; do not simply weaken the assertion without deciding whether external images should be a warning or a blocker.
