# MycoMind Unified — feature consolidation matrix

**Original review:** 2026-12-11  
**Evidence level:** Historical decision record, updated for the 2026-12-18 consolidation. See `docs/ENGINE-CONSOLIDATION-INVENTORY.md` for current migration and test evidence; this matrix is not a claim that every legacy capability is production-certified.

## Product decision

The unified product uses the current XX1 TypeScript architecture as its only active runtime. The older MycoMind original/experimental codebases are feature references and selective source donors. They are not combined as a second backend.

## Capability decisions

| Capability | Older MycoMind line | XX1 foundation | Unified decision |
|---|---|---|---|
| Primary UI | Manus-derived chat/activity/project/preview UI; separate original and experimental Python apps | React 19 + Vite; black, borderless, text-first interface with persistent composer | Keep XX1 UI/runtime. Borrow only specific tested interaction patterns where the current UI is missing them. |
| Agent execution | Python application using Codex CLI; old Manus agent modules also retained | Official Codex SDK adapter, deterministic fake adapter, persisted SSE events, cancellation | Keep the SDK-backed XX1 path. Do not run both Python and TypeScript agent backends. |
| Build quality controls | Existing approvals, jobs, tools and project build helpers vary by implementation | Independent verifier, bounded repair, Git checkpoints and guarded rollback | Keep XX1's independently tested verifier and rollback model as the enforcement layer. |
| Local projects | New-app creation, local-folder and GitHub repository import | Project creation, local-folder import, editor and local preview | Local import/edit/preview remain XX1. Audit GitHub import as the first clear parity candidate; add it only if not already present in active server code. |
| Project preview | Local preview bridge and optional GhostDesk/desktop preview | Loopback preview manager for compatible npm projects and static HTML | Keep XX1 preview manager. Preserve the boundary that native/other server runtimes need adapters. |
| Reusable library | Former 96-item library snapshot and first-party engine collection | 30-item first-party catalog, migrated packages/engines, library MCP discovery/staging, and Component Foundry source | Keep the selective, license-aware staging model. Do not bulk-copy the old library. |
| UI components | Original component/engine collections | @mycomind/ui-components, @mycomind/legal-evidence-components, and @mycomind/newsletter-components | Use these packages as the current baseline. Promote other components one package at a time after license, dependency and compatibility checks. |
| Original tools | Large Manus-compatible tool registry | Original tools runtime copied into XX1 and exposed through a restricted MCP surface | Keep the XX1 filtered surface. Catalog counts documented in the source docs are not permission to expose withheld tools. |
| Browser automation | Playwright and browser tooling; GhostDesk is optional | Playwright-based independent verification; desktop/remote-computer use deferred | Keep browser testing. Defer GhostDesk and desktop control until a concrete task requires them. |
| Plugins/integrations | Broad MCP and provider integrations | Plugin manager, Google Drive bridge/auth path, GitHub read-only worker and original-tools/library MCPs | Keep the current plugin manager and explicit provider boundaries. Integrate providers only on specific user value and tests. |
| Voice | Voice-related Python modules and experiments exist | Explicitly deferred | Candidate for later, not part of the first unification milestone. |
| Memory, jobs, schedules and workflows | Legacy modules and tool families exist | Current v1 intentionally keeps one agent/thread and a small core | Defer expansion until the deterministic builder milestone suite passes. |
| Multi-agent orchestration | Experimental/legacy agent-team and swarm code exists | Agent-team roster/planner bridge and specialist workflow instructions are present; live delegated specialist execution remains unverified | Keep the single-writer and approval boundaries. Verify actual delegated execution before describing multi-agent work as complete. |
| Cloud deployment | Older documentation says the app does not automatically deploy or publish | XX1 is explicitly local-only and depends on local Node, SQLite, Codex auth and local project folders | Keep local-first. Do not point Cloudflare at this app as if a static web build were the full service. Design a separate secure remote runtime only when needed. |
| Data and isolation | Local databases, project files and tool permissions | Separate local data/workspace boundaries, allowlisted project paths and approval gates | Preserve single-user local data model and scoped writes. No cloud multi-tenancy in this consolidation phase. |

## First parity candidate: GitHub project import

The older original README documents importing a GitHub repository into a separate local project folder, preserving Git history and remote configuration. XX1's documented M6 support confirms local-folder import, editing and preview; it separately has a read-only GitHub tool worker. These are not equivalent to a full project-import action.

Before implementation, inspect the active XX1 server/UI for any in-progress or undocumented GitHub clone path. If absent, implement the narrow safe flow:
1. Validate owner/repository and optional branch.
2. Clone into a new, isolated project folder only.
3. Never overwrite an existing project or the source repository.
4. Do not copy credentials or .env files into the new project.
5. Show import status and the resulting local remote/branch.
6. Test public and authenticated private imports, cancellation/failure cleanup, and destination collision protection.

Do not begin this candidate until the existing app's deterministic milestone suite (M7) has been run or its missing acceptance tests are added.

## Required next gates

1. Complete the M7 deterministic builder suite: five prompts (to-do list, Pomodoro, Markdown notes, expense tracker, unit converter), with at least 4/5 independently verified across three consecutive runs and zero false-positive verified results.
2. Inspect GitHub import in active code; decide whether the existing behavior already satisfies the requirements above.
3. Implement one narrowly scoped parity feature only after the gate, then rerun typecheck, app tests, component tests, production build and the relevant end-to-end test.
4. Reassess the feature matrix after each accepted integration. Do not add broad agent autonomy, voice, GhostDesk, or remote hosting as a side effect.

## Source and safety notes

- mycomind4-arch/Mycomind is a source-review snapshot of the original, experimental and shared-library trees, not a certification of production readiness.
- The local XX1 worktree contained newer uncommitted newsletter and documentation work when this unified copy was made; those changes are included here.
- Legacy local installations and repositories are being retired only after reusable source migration, private backups, and verification.
- Existing license/notice files must travel with any reused package. Compatibility and license review are required for third-party source intake.
