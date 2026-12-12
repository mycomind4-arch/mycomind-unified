# Original MycoMind Library and Tools in XX1

## Source boundary

The protected source installation is `~/Standalone`. XX1 reads that library as a reference and does not edit its source, database, credentials, runtime data or running app. XX1 contains local copies of the first-party UI packages, selected Component Foundry source, the 96-entry library-index snapshot and the original Manus-compatible tool runtime.

## Components available to generated projects

- `@mycomind/ui-components` — copied MIT React package, version 0.4.0. Includes primitives, fields, navigation, data tables, charts, workflow/feedback, overlays/interactions, command palette, chat/agent activity/approval presentation and document UI.
- `@mycomind/legal-evidence-components` — copied MIT React package. Includes evidence exhibits, citations/provenance, evidence timelines, claim/evidence matrix, audit trail, comparison and annotations.
- `packages/component-foundry/reui/` and `ui/` — selected ReUI source and its MIT license. This is source intake, not a published package. Inspect imports and `reui-package.json` before adapting; it expects React 19, Tailwind v4, Base UI and supporting dependencies.
- `packages/component-foundry/integrations/` — isolated source/manifest intake for assistant-ui, Tremor and Plate. The inspected integration workspace pins React 18.3.1; do not merge it into the React 19 starter without compatibility testing. Assistant UI still needs a MycoMind runtime adapter. Review individual Plate plugin licenses before copying their source.

The generated React/Vite starter now declares local `file:` dependencies on the two stable MycoMind packages. Import their stylesheet and components from `@mycomind/ui-components` or `@mycomind/legal-evidence-components`. Preserve each package's LICENSE and notices.

## Agent library tools

The auto-connected `mycomind-library` MCP server provides:

- `mycomind_library_search` — search 96 indexed library items plus named UI/Foundry components.
- `mycomind_library_list` — list items/components by category.
- `mycomind_library_inspect` — inspect README, manifest, license, maturity, runtime and file tree.
- `mycomind_library_read_file` — read a bounded text file from the original library.
- `mycomind_library_stage` — stage a selected item into the active project under `.mycomind/staged-library/`.

Staging is restricted to the selected project inside `workspace/projects`, does not overwrite an existing item, rejects symlink destinations and source escapes, skips caches/dependencies/secrets, enforces file/size limits, preserves license files and never executes imported code. Non-Foundry packages must carry a recognized permissive license (MIT, Apache-2.0, BSD, ISC or MPL-2.0); restricted, non-commercial and pending-review items are refused. Inspect first; stage only what the task needs. The library MCP server reads the original source path on this Mac, while the copied first-party packages remain in the XX1 repository.

## Original tool runtime

The copied original Manus-compatible registry imports 149 tools in 29 categories. XX1 auto-connects it as `original-tools` and exposes:

- `mycomind_original_tools_catalog` — discover all 149 tools and their execution status.
- 60 low-risk tools — available to the agent through MCP after filtering blocked legacy operations.
- 30 blocked tools — the original 26 blocked tools plus four additional low-risk operations withheld in XX1 (notifications, persistent legacy memory writes and legacy shell-session output/listing).
- 59 medium/high-risk tools — listed but not executable until XX1 has its own approval queue.

When the existing GitHub CLI login is available, XX1 obtains its token in memory using `gh auth token` and passes it only to this read-only GitHub tool worker; the token value is not stored in the plugin database or project files. Without that login, GitHub tools are withheld. The runtime uses a separate XX1 data directory under `~/.mycomind-xx1/original-tools-data` and receives the selected project as its workspace. It does not use the original app's databases. The Python interpreter currently uses the existing read-only environment at `~/Standalone/.venv/bin/python`; the runtime source itself is copied under `third_party/mycomind-manus-runtime/`.

The 59 withheld tools are not silently allowed just because the original application once had an approval gate. XX1 must implement its own approval UX and enforcement before exposing them. The original arbitrary shell/Python, generic HTTP/fetch, legacy browser and project lifecycle helpers remain blocked.

## Verification

- Original tool registry import: 149 tools, 29 categories; 68 tools carry the original low-risk label before XX1's additional denylist.
- MCP live smoke: original tool catalog returned 149 entries; `current_time` executed successfully.
- Library and original-tools MCP servers connected and exposed their declared tool schemas.
- XX1 typecheck passed.
- MycoMind UI Components package typecheck passed.
- Legal Evidence Components package typecheck passed.
- XX1 tests: 21 passed.
- XX1 production build passed.
- The UI package's component interaction tests were not rerun inside XX1 because `@testing-library/react` is not installed in the root workspace. The source package retains its own test suite and Vitest/jsdom configuration.
- No live Codex task using these new MCP tools has been certified yet. The local MCP servers and tool calls were smoke-tested independently; this is not proof of a complete model-driven agent run.

## One-time tool approval queue

- The original-tools MCP server exposes `mycomind_request_tool_approval` to the agent.
- The agent must inspect the catalog schema and submit the exact tool name, arguments and plain-language reason.
- A request is stored in a separate local SQLite approval database and expires after 24 hours.
- The Approvals page displays the risk level, full arguments and reason before the user can approve or reject.
- Approval is single-use: pending → approved → executing → executed/failed. Rejected and expired requests cannot execute.
- The hidden execution tool is not advertised to the agent. Only the local UI's approval action can call it.
- Blocked tools remain blocked; there is no blanket permission or automatic allowlist.
- The approval database is shared by the app and MCP subprocesses through `MYCOMIND_APPROVAL_DB`.


## Newsletter Engine package

A separately maintained `@mycomind/newsletter-components` package is now available in `packages/newsletter-components/` and included in the generated React/Vite starter. The source of truth is `~/Standalone Engines/Reusable Libraries/Newsletter Engine`; XX1 carries a synchronized local copy so generated projects can install it through a local `file:` dependency. The package provides campaign setup, templates, subscriber table, segment rules, preview, metrics, automation, archive, consent signup, CSV import and send-readiness UI. See `docs/NEWSLETTER-COMPONENTS.md` and the package's upstream notices. This does not change the protected `~/Standalone` installation.
