# MycoMind consolidation feature-gap audit

Read-only comparison of the original local MycoMind reference (~/Projects/Standalone), the XX1 application (~/Projects/mycomind XX1), and the unified application.

## Consolidation decision

The unified application remains the target. It uses the XX1 TypeScript/Hono/SQLite/Codex project-building foundation, carries selected original MycoMind library/tool capabilities, and now includes PerchReedsy as native Book Studio. Do not merge the old Python application wholesale or run two databases against the same files.

## Capability map

| Capability | Original MycoMind | XX1 / unified baseline | Unified status | Decision |
|---|---|---|---|---|
| Chat-driven project building | FastAPI SSE chat + Codex CLI | Codex run manager + event stream | Present as project-scoped runs; not a full historical chat product | Keep current single-agent run model; add durable conversation history only if needed |
| Local project create/import | Local folder and browser folder import | Local folder copy/import | Present; source remains separate | Keep; improve project registration and import UX |
| GitHub project import | Dedicated GitHub clone route | GitHub MCP plugin | Browse tools exist, but no dedicated clone/import endpoint | High priority gap; add explicit repository import with branch selection and preserved Git history |
| Project files/editor | Project file browser/editor | Project file APIs and editor | Present | Keep |
| Preview and verification | Local preview and checks | Preview manager, independent verification, Git checkpoints/rollback | Stronger unified implementation | Keep; do not replace with legacy preview manager |
| Reusable library | Visible library catalog, refresh, per-project staging | MCP library tools/catalog | Search/inspect/stage tools exist; visible Library page is still a placeholder | High priority gap; build the UI over the existing library MCP/catalog, not a second catalog |
| Custom tools | Create/test/delete and enable/disable | Generic MCP plugin registry | Generic MCP plugins present; custom-tool builder is not ported | Medium priority; inspect existing builder and safety model before adapting |
| Tool approvals | Approval manager + separate tool-gate flow | One-time approval and execution flow | Core approvals present; no separate legacy tool-gate API | Keep one approval system; do not duplicate gates |
| Jobs / long-running work | General job manager | Project run manager and SSE events | Build runs covered; general-purpose job queue not equivalent | Defer until a concrete non-build job needs it |
| Virtual computer / browser | Optional GhostDesk + Playwright MCP | Deferred by XX1 design | Not integrated into unified shell | Keep deferred; only add for tasks ordinary browser/API tools cannot handle |
| Agent teams | Agent roster/team module | Single-agent-first architecture | Not integrated | Defer; preserve one-agent/one-thread scope |
| Book authoring | Not a core original MycoMind feature | Added through PerchReedsy integration | Native Book Studio integrated; standalone library transfer still pending | Import the full .djlib backup, then surface book records in global Library |
| Soundscape Studio | Not present in original README feature set | XX1 creative module | Present in unified app | Keep as a capability module; production generation remains locked until explicitly approved |
| Settings / plugins | Tool toggles and runtime settings | Settings, GitHub/Drive and MCP plugins | Present | Keep; callback URLs now follow the actual local ports |

## Priority order

1. **Finish Book Studio migration.** Import the user's actual .djlib backup into native Book Studio. Keep the standalone PerchReedsy library untouched until counts and sample chapters reconcile.
2. **Make Library real.** Replace the placeholder Library screen with search/filter/detail views backed by the existing library MCP/catalog and the Book Studio library. Avoid copying or rebuilding the library index.
3. **Add GitHub project import.** Reuse the existing authenticated GitHub CLI/plugin connection and the unified local import safeguards. Clone into the dedicated MycoMind workspace; never edit the source repository.
4. **Audit custom tools.** Review the original builder's allowed operations and tests. Port only low-risk, bounded functionality into the existing plugin/approval architecture.
5. **Review conversation history and general jobs.** Only add these after the core project, library and manuscript workflows are reliable.

## Explicitly deferred

- GhostDesk/virtual computer and multi-agent orchestration.
- Cloud/paid AI fallback for Book Studio.
- Automatic production deployment or Cloudflare cutover.
- Any wholesale replacement of the original MycoMind, XX1 or PerchReedsy source repositories.

## Preservation rules

- ~/Projects/Standalone, ~/Projects/mycomind XX1, and the original PerchReedsy repository are reference/source projects, not consolidation targets.
- Unified MycoMind persistent state belongs in ~/.mycomind; XX1's ~/.mycomind-xx1 remains separate.
- New imports are copies into MycoMind's workspace. Never delete or overwrite the source.
- Back up before any future database migration. Do not point both applications at the same SQLite database while both are running.
