# MycoMind Unified Library and Original Tools

## Source boundary

MycoMind Unified is now the source of truth for first-party reusable engines, components, adapters and templates. The legacy Python runtime source is retained/adapted under `backend/`; local databases, tokens and logs are not part of this repository.

## Components available to generated projects

- `@mycomind/ui-components` — copied MIT React package, version 0.4.0. Includes primitives, fields, navigation, data tables, charts, workflow/feedback, overlays/interactions, command palette, chat/agent activity/approval presentation and document UI.
- `@mycomind/voice-agent-components` — MIT framework-neutral custom element for microphone, interaction mode, mute/stop and transcript controls; host audio/transcription wiring remains separate.
- `@mycomind/studio-control-plane` — internal project registry, autonomy policy, agent catalog and approval-aware orchestration port.
- `GhostDesk Browser Runtime Adapter` — internal semantic Playwright wrapper for the separately licensed GhostDesk container; not production-wired yet.
- `@mycomind/civicsignal-contracts` — canonical CivicSignal evidence contracts; internal-only until a license is explicitly chosen.
- `@mycomind/engineeringbible-calculators` — MIT-licensed Ohm's law and concrete-volume calculators with unit validation and fuzz checks.
- `@mycomind/platform-foundations` — private, non-stageable collection manifest grouping backend, forms, search/knowledge, notifications and observability packages.
- Eight MIT geospatial/scene packages — geospatial core, GeoJSON geometry, share links, weather effects, rate limits, screen clustering, scene playback, and scene document validation.
- `@mycomind/legal-evidence-components` — copied MIT React package. Includes evidence exhibits, citations/provenance, evidence timelines, claim/evidence matrix, audit trail, comparison and annotations.
- `packages/component-foundry/reui/` and `ui/` — selected ReUI source and its MIT license. This is source intake, not a published package. Inspect imports and `reui-package.json` before adapting; it expects React 19, Tailwind v4, Base UI and supporting dependencies.
- `packages/component-foundry/integrations/` — isolated source/manifest intake for assistant-ui, Tremor and Plate. The inspected integration workspace pins React 18.3.1; do not merge it into the React 19 starter without compatibility testing. Assistant UI still needs a MycoMind runtime adapter. Review individual Plate plugin licenses before copying their source.

The generated React/Vite starter now declares local `file:` dependencies on the two stable MycoMind packages. Import their stylesheet and components from `@mycomind/ui-components` or `@mycomind/legal-evidence-components`. Preserve each package's LICENSE and notices.

## Agent library tools

The `mycomind-library` MCP server provides:

- `mycomind_library_search` — search the refreshed 44-item first-party engine/package catalog plus named UI/Foundry components.
- `mycomind_library_list` — list items/components by category.
- `mycomind_library_inspect` — inspect README, manifest, license, maturity, runtime and file tree.
- `mycomind_library_read_file` — read a bounded text file from the Unified library.
- `mycomind_library_stage` — stage a selected item into the active project under `.mycomind/staged-library/`.

Staging is restricted to the selected project inside `workspace/projects`, does not overwrite an existing item, rejects symlink destinations and source escapes, skips caches/dependencies/secrets, enforces file/size limits, preserves license files and never executes imported code. Non-Foundry packages must carry a recognized permissive license (MIT, Apache-2.0, BSD, ISC or MPL-2.0); restricted, non-commercial and pending-review items are refused. Inspect first; stage only what the task needs. The library MCP server resolves paths inside the Unified repository; it no longer requires `~/Standalone/library`.

## Original tool runtime

The copied original Manus-compatible registry imports 149 tools in 29 categories. MycoMind Unified connects it as `original-tools` and exposes:

- `mycomind_original_tools_catalog` — discover all 149 tools and their execution status.
- 60 low-risk tools — available to the agent through MCP after filtering blocked legacy operations.
- 30 blocked tools — the original 26 blocked tools plus four additional low-risk operations withheld (notifications, persistent legacy memory writes and legacy shell-session output/listing).
- 59 medium/high-risk tools — require a per-request approval through the Unified approval workflow; no blanket permission is granted.

When the existing GitHub CLI login is available, MycoMind Unified obtains its token in memory using `gh auth token` and passes it only to this read-only GitHub tool worker; the token value is not stored in the plugin database or project files. Without that login, GitHub tools are withheld. The runtime uses its own local data directory under `~/.mycomind/original-tools-data` and receives the selected project as its workspace when `MYCOMIND_PROJECT_PATH` is set; otherwise it uses `~/.mycomind/tool-workspace`. It does not use the original app's databases. The Python bridge uses the Unified-owned environment at `~/.mycomind/venv/bin/python`, configured by the plugin manager. Its requirements are installed from `backend/requirements.txt`; it no longer depends on `~/Standalone/.venv`.

The 59 gated tools are not silently allowed just because the original application once had an approval gate. MycoMind Unified must enforce its own exact-action approval before each execution; blocked tools remain unavailable. The original arbitrary shell/Python, generic HTTP/fetch, legacy browser and project lifecycle helpers remain blocked.

## Verification

- Original tool registry import: 149 tools, 29 categories; 68 tools carry the original low-risk label before XX1's additional denylist.
- MCP live smoke: catalog returned 149 entries (60 available, 30 blocked, 59 approval-gated, 0 withheld); `tools/list` exposed 60 low-risk tools plus catalog/request-approval controls, but not the hidden execute tool. A medium-risk `entity_create` request was queued in a temporary approval DB, and a direct call was correctly rejected. No medium/high-risk tool was executed.
- Library and original-tools MCP servers connected and exposed their declared tool schemas.
- Unified typecheck and package checks are recorded in the engine consolidation inventory.
- MycoMind UI Components package typecheck passed.
- Legal Evidence Components package typecheck passed.
- Historical XX1 baseline: 21 tests passed.
- Historical XX1 baseline production build passed.
- Current package test results are recorded in `docs/ENGINE-CONSOLIDATION-INVENTORY.md`; this historical XX1 baseline note is superseded.
- No live Codex task using these new MCP tools has been certified yet. The local MCP servers and tool calls were smoke-tested independently; this is not proof of a complete model-driven agent run.

## One-time tool approval queue

- The original-tools MCP server exposes `mycomind_request_tool_approval` to the agent.
- The agent must inspect the catalog schema and submit the exact tool name, arguments and plain-language reason.
- A request is stored in a separate local SQLite approval database and expires after 24 hours.
- The Approvals page displays the risk level, full arguments and reason before the user can approve or reject.
- Approval is single-use: pending → approved → executing → executed/failed. Rejected and expired requests cannot execute.
- The hidden execution tool is not advertised to the agent. Only the local UI's approval action can call it. The approval-to-execution path is code-wired but still needs a live end-to-end action test.
- Blocked tools remain blocked; there is no blanket permission or automatic allowlist.
- The approval database is shared by the app and MCP subprocesses through `MYCOMIND_APPROVAL_DB`.


## Newsletter Engine package

A separately maintained `@mycomind/newsletter-components` package is now available in `packages/newsletter-components/` and included in the generated React/Vite starter. The source of truth is `packages/newsletter-components/` inside MycoMind Unified; generated projects can install it through a local `file:` dependency. The package provides campaign setup, templates, subscriber table, segment rules, preview, metrics, automation, archive, consent signup, CSV import and send-readiness UI. See `docs/NEWSLETTER-COMPONENTS.md` and the package's upstream notices. The old Standalone runtime is being retired only after local data and repository backups are verified.
