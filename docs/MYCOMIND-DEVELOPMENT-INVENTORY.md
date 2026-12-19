> Historical reconnaissance snapshot. Paths, repository sizes, and migration status in this document may be superseded by `docs/ENGINE-CONSOLIDATION-INVENTORY.md` (2026-12-18). Do not use this file alone to decide what can be deleted.

# MycoMind Development Inventory

**Last reviewed:** 2026-12-08  
**Purpose:** Living, evidence-based inventory for MycoMind development.  
**Scope:** Initial GitHub reconnaissance and review of the checked-in MycoMind / XX1 documentation. This is not yet a full source-code, local-machine, deployment, or runtime audit.

## Operating rules

1. Preserve existing work. Do not overwrite, merge, migrate, or consolidate repositories without inspecting them and confirming the target.
2. Keep the protected original, experimental workspace, and XX1 as separate development targets.
3. Reuse existing components, engines, packages, and infrastructure before creating equivalents.
4. Work in one small milestone at a time. Prefer the smallest reliable change.
5. Separate documented implementation, automated-test evidence, local smoke-test evidence, live model-backed behavior, and production deployment.
6. Never mark a feature verified based only on agent output, a successful process exit, or a successful build.
7. Prefer read-only inspection first. Require explicit approval for destructive, irreversible, externally visible, or paid actions.
8. Do not edit the protected original installation or its databases, credentials, runtime data, or running processes as part of normal development.
9. Keep the platform local-first and cost-conscious unless the user explicitly changes that direction.
10. Update this inventory when a meaningful inspection or implementation changes what is known.

## Repository reconnaissance

The connected GitHub account exposed **62 repositories** under `mycomind4-arch` during the initial listing on 2026-12-08. This is a metadata inventory, not a source audit of all 62 repositories.

### Primary MycoMind targets

| Repository | Observed state | Role / notes |
|---|---|---|
| [Mycomind](https://github.com/mycomind4-arch/Mycomind) | Public, main branch, approx. 88.5 MB | Source-review snapshot containing `original/`, `experimental/`, and `shared-library/`. Root README says snapshot includes experimental working-directory changes as of 2026-12-06. |
| [mycomindxx1](https://github.com/mycomind4-arch/mycomindxx1) | Public, main branch, approx. 1.2 MB | Separate local-first TypeScript monorepo; current documented development target for the ground-up XX1 implementation. |
| [Standalone](https://github.com/mycomind4-arch/Standalone) | Private, main branch, approx. 1 KB | GitHub repository root showed only `llms.txt`; do not mistake this small remote repository for the full local `~/Standalone` installation. |
| [mycomind-tanstack-starter](https://github.com/mycomind4-arch/mycomind-tanstack-starter) | Private, main branch, approx. 88 KB | Existing starter candidate; inspect before creating or replacing starter infrastructure. |
| [Atelier](https://github.com/mycomind4-arch/Atelier) | Public, main branch, approx. 248 KB | Existing React/Vite/Supabase-style application candidate; inspect before reuse. |
| [base44-atelier](https://github.com/mycomind4-arch/base44-atelier) | Public, main branch, approx. 3.3 MB | Existing Base44-inspired implementation/reference. |
| [Base44](https://github.com/mycomind4-arch/Base44) | Private, main branch, approx. 359 MB | Large reference repository; inspect license, scope, and relevant modules before reuse. |
| [lovable](https://github.com/mycomind4-arch/lovable) | Public, main branch, approx. 455 KB | Existing Lovable reference. |
| [manus](https://github.com/mycomind4-arch/manus) | Public, main branch, approx. 312 KB | Existing Manus reference; reference material, not the MycoMind product identity. |

### Other potentially reusable or active project repositories

These are candidates for a later repository-by-repository audit, not endorsements of readiness:

- `redact-desk`
- `AccessForge`
- `QuoteCheck`
- `Quotecheck-2`
- `Mail-A-PDF`
- `mailmypdf-platform`
- `mailmypdf-all`
- `appeal-mail`
- `permit-reply`
- `project-unify`
- `exact-page-builder`
- `image-upscale`
- `agent-x`
- `bolt.diy-`

The initial list also contained archived and small/empty repositories. Do not assume a repository is active or useful from its name or size alone.

## Confirmed MycoMind source layout

The `mycomind4-arch/Mycomind` root contains:

- `original/` — protected original application snapshot.
- `experimental/` — separate experimental application snapshot.
- `shared-library/` — shared reusable source library.
- `llms.txt` and root README.

The root README states that `original/` and `experimental/` share a library directory through symlinks in the source workspace. It also warns that the experimental snapshot contains working-directory changes and is not proof of production readiness.

The checked-in `shared-library/` currently exposes these top-level areas:

- Browser Agent Adapter
- Document Intelligence Adapter
- Document Platform
- Evidence Graph Engine
- Legal Intelligence Library
- PDF Engine
- Platform Foundations
- Reusable Libraries
- Third-Party Engines
- Veritio Evidence Engine
- Web Ingestion Adapter
- Workflow Engine

The original application README describes a local private app builder using the Manus-style chat/preview interface, TanStack starter, reusable library, Codex CLI through ChatGPT sign-in, project-folder workspaces, GitHub/local-folder import, checks, and local preview. It explicitly says the app does not automatically deploy, publish, or push changes.

## XX1 implementation inventory (based on checked-in documentation)

Repository: [mycomind4-arch/mycomindxx1](https://github.com/mycomind4-arch/mycomindxx1), default branch `main`.

### Documented architecture

- TypeScript npm-workspaces monorepo.
- React 19 + Vite UI.
- Hono API in the README and package scripts.
- SQLite + Drizzle persistence.
- Local data under `~/.mycomind-xx1/`.
- Project workspaces under `workspace/projects/`.
- Official Codex TypeScript SDK adapter plus deterministic fake adapter.
- Persisted run events, SSE replay, cancellation.
- Local preview manager and independent project verifier.
- Git checkpoints, change review, and guarded rollback.
- Local folder import and editable source files.
- Local-only / loopback-first operating boundary.

### Documented milestone evidence

| Milestone | Documented status | Evidence / limitation |
|---|---|---|
| M0 — local foundation | Passed | Build and initial API tests documented as passed. |
| M1 — real run path | Implemented; live Codex run not certified | Fake pipeline and cancellation smoke tests passed. Live model-backed run was blocked by a previously reported account usage limit through 2026-12-31; recheck before attempting. |
| M2 — local preview | Implemented and smoke-tested | Project creation, dependency install, Vite startup, HTTP 200, and clean stop documented. |
| M3 — independent verifier | Implemented and end-to-end smoke-tested in BUILD-STATUS | npm install/ci, typecheck, tests, build, preview startup, HTTP, and Playwright browser smoke documented. |
| M4 — bounded repair | Implemented; live Codex repair not tested | Deterministic tests documented; live repair cycle remains unverified. |
| M5 — Git checkpoints / rollback | Implemented and tested | Isolated repository tests, secret exclusions, dirty-tree protection, typecheck, tests, build and HTTP checks documented. |
| M6 — import / editor / preview | Implemented and tested | Local-folder copy, Git history preservation, file browse/edit, path/secret protections, and static preview documented. |
| M7 — milestone suite | Pending / next gate | Five deterministic app prompts; target is at least 4/5 verified on three consecutive runs with zero false positives. |

**Important boundary:** M6 is documented as web-focused. Native desktop/CLI and non-Node server projects may be imported and text-edited but need dedicated runtime adapters to run in the browser preview. Do not describe this as universal runtime support.

### Reusable packages documented in XX1

- `@mycomind/ui-components` — copied MIT React package, documented version 0.4.0.
- `@mycomind/legal-evidence-components` — copied MIT React package.
- `packages/component-foundry/reui/` and `ui/` — selected ReUI source intake; not a drop-in package. Inspect dependencies and preserve its MIT license.
- `packages/component-foundry/integrations/` — assistant-ui, Tremor, Plate source/manifest intake. Compatibility and individual licenses require review; the inspected integration workspace uses React 18.3.1 and must not be mixed into the React 19 starter without testing.
- The generated React/Vite starter uses local `file:` dependencies on the two first-party component packages.

### Original library and tools integration documented in XX1

- Original library index: 96 items plus named UI/Foundry components.
- Original tool registry: 149 tools across 29 categories.
- 60 low-risk tools documented as executable in XX1.
- 30 tools blocked.
- 59 medium/high-risk tools withheld pending XX1's own approval workflow.
- Library discovery/inspection/read/staging tools are documented; staging is project-scoped, license-aware, bounded, and does not execute imported code.
- A live model-backed task invoking these integrations has not been certified in the checked-in documentation.

## Documentation inconsistencies to resolve

The checked-in documentation is not fully synchronized:

1. `docs/ARCHITECTURE.md` describes a FastAPI backend, while `README.md` and `package.json` describe a Hono API. The active implementation should be checked before updating the architecture document.
2. `docs/IMPLEMENTATION-PLAN.md` labels the M3 live smoke test as pending, while `docs/BUILD-STATUS.md` records the M3 end-to-end smoke test as passed.
3. `docs/IMPLEMENTATION-PLAN.md` and `docs/BUILD-STATUS.md` do not present M7 in a consistent, fully specified state.

Do not resolve these conflicts by guessing. Inspect the active code and test evidence, then update the documents together.

## Immediate recommended next milestone

**Complete M7: the deterministic milestone suite.**

Why this is the next step:
- It tests whether the existing builder can produce useful working applications, not just whether its infrastructure is present.
- It is bounded and does not require new architecture.
- It creates a repeatable quality gate before adding more autonomy, plugins, remote access, voice, or additional runtimes.

Acceptance target from the existing implementation plan:
- Five deterministic prompts: to-do list, Pomodoro timer, Markdown notes, expense tracker, unit converter.
- At least 4 of 5 independently verified.
- Three consecutive successful suite runs.
- Zero false-positive verified results.

Do not begin M7 by adding new subsystems. First inspect the existing tests, verifier, starter, and run pipeline; then implement only missing test coverage and run the suite. If live Codex quota is unavailable, report that limitation and test only what can be truthfully tested without model calls.

## Not yet audited

- Full source-code trees and dependency/license/security review for all candidate repositories.
- Actual local Mac folders, running processes, local databases, and current Codex authentication/quota.
- Whether current GitHub main branch matches local uncommitted work.
- The complete Standalone Engines source collection and its current local path.
- Deployed services, production bindings, domains, logs, and runtime health.
- Real live Codex task execution and live integration use from within XX1.
- Actual readiness of each standalone application for users or revenue.

## Update protocol

When changing this inventory:
1. Record the date and exact repository/branch/ref inspected.
2. Cite source files and test commands/results.
3. Separate facts, documentation claims, test evidence, and unresolved assumptions.
4. Record changed files, commit SHA, and validation outcome.
5. Keep unresolved items visible; do not turn unknown into passed.


## Local Mac inspection — 2026-12-08

Desktop Commander confirmed the registered MacBook-Pro-3 is online. The following was inspected read-only:

- `/Users/macdizzle/Standalone` exists and contains the original Python/FastAPI application, its docs/tests, runtime data, and a `library/` directory. Treat it as protected and do not edit it during normal XX1 work.
- `/Users/macdizzle/Standalone Engines` exists as the central local reusable library. Its README documents standalone engines, reusable UI/evidence components, adapters, and third-party source collections. It records verification evidence and licensing caveats per package. The directory is present locally; it was not found as a repository under the GitHub owner `macdizzle` in the initial repository listing.
- `/Users/macdizzle/mycomind XX1` exists and is the local XX1 working tree. It contains the TypeScript app structure, package workspaces, copied component packages, tests, documentation, and retained legacy `backend/` and `frontend/` directories.
- The checked-in local `mycomind XX1/docs/ARCHITECTURE.md` still describes FastAPI + Codex CLI, while the local README, package scripts, and build-status document describe Hono + Codex SDK. This confirms the documentation inconsistency is present in the local working tree too.
- The documented local experimental path `/Users/macdizzle/MyCoMind-Experiments/MyCoMind-Adaptive-Workspace` was not found. Do not assume it exists at that path; locate the current experimental workspace before touching it.
- The top-level `/Users/macdizzle/AGENTS.md` contains InsForge project instructions and is not the governing instruction file for the XX1 repository. The project-specific `mycomind XX1/AGENTS.md` contains the XX1 safety and development rules.

### Local XX1 working-tree protection

At inspection time, `/Users/macdizzle/mycomind XX1` was on branch `main`, with remote `origin` pointing to `https://github.com/mycomind4-arch/mycomindxx1.git`. The most recent local commit reported was `f5b3b30 Fix component library search normalization`.

The working tree contained these uncommitted user changes:

- Modified: `apps/server/src/app.ts`
- Modified: `apps/web/src/ui/App.tsx`
- Untracked: `apps/web/src/ui/SoundscapeStudio.tsx`
- Untracked: `apps/web/src/ui/soundscape-studio.css`
- Untracked: `docs/SOUNDSCAPE-STUDIO.md`

**Do not reset, clean, overwrite, stash, commit, or otherwise disturb these changes without explicit instruction.** They appear to be active Soundscape Studio work. No local files were changed during this reconnaissance.

The local `Projects/` directory also contains many MycoMind test/import scratch folders. Do not bulk-delete them; first identify ownership, age, and whether any contain user work.

## Audit status update

Local filesystem reconnaissance is now complete at the directory/document level for the original app, XX1, and the Standalone Engines library. Source-code execution, fresh test runs, local server health checks, and a full library maturity/license audit have not yet been performed. The GitHub inventory file is committed remotely; local XX1 changes remain untouched.
