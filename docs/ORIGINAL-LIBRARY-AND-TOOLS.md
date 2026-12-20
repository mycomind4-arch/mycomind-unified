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

The copied original Manus-compatible registry imports **all 149 tools across 29 categories**. MycoMind Unified connects it as the built-in `original-tools` MCP server and exposes every original tool schema to the agent:

- **149 original tools discoverable** through MCP, plus `mycomind_original_tools_catalog` and `mycomind_request_tool_approval`.
- **68 low-risk tools** are directly callable, subject to required provider credentials (for example GitHub CLI authentication).
- **81 medium/high-risk tools** are discoverable and available through the one-time approval workflow. Calling one directly returns instructions to submit the exact name and arguments for approval.
- **0 original tools are hidden or name-blocked** by the Unified adapter.

The built-in Original Tools and Library MCP servers are core workspace infrastructure and are automatically restored on every Unified server start. All connected MCP plugins are shared across all projects; there are no project-specific grants or allowlists.

When the existing GitHub CLI login is available, MycoMind Unified obtains its token in memory using `gh auth token` and passes it only to this read-only GitHub tool worker; the token value is not stored in the plugin database or project files. Without that login, GitHub tool schemas remain visible but calls return an authentication-required error. The runtime uses its own local data directory under `~/.mycomind/original-tools-data` and receives the selected project as its workspace when `MYCOMIND_PROJECT_PATH` is set; otherwise it uses `~/.mycomind/tool-workspace`. It does not use the original app's databases. The Python bridge uses the Unified-owned environment at `~/.mycomind/venv/bin/python`, configured by the plugin manager. Its requirements are installed from `backend/requirements.txt`; it no longer depends on `~/Standalone/.venv`.

The 81 medium/high-risk tools retain one-time, exact-action owner approval before execution. This is an execution safeguard, not a project access restriction: every tool schema is visible to the agent in every project. Low-risk tools are callable directly. No tool is removed from the imported catalog.

## Verification

- Original tool registry import: 149 unique tools across 29 categories (68 low, 63 medium, 18 high).
- Unified adapter policy: all 149 original tool schemas are exposed; 68 low-risk tools are directly callable and 81 medium/high-risk tools use one-time owner approval. The adapter no longer applies a name-based denylist.
- Library and original-tools MCP servers are configured to auto-connect at Unified startup; live discovery/call verification is recorded after the current integration smoke test.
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
- The hidden execution tool is not advertised to the agent. Only the local UI's approval action can call it. The approval-to-execution path is code-wired and requires a live end-to-end action test.
- All original tool schemas are available globally across projects. Medium/high-risk actions still require one-time owner approval; there are no per-project grants or allowlists.
- The approval database is shared by the app and MCP subprocesses through `MYCOMIND_APPROVAL_DB`.


## Newsletter Engine package

A separately maintained `@mycomind/newsletter-components` package is now available in `packages/newsletter-components/` and included in the generated React/Vite starter. The source of truth is `packages/newsletter-components/` inside MycoMind Unified; generated projects can install it through a local `file:` dependency. The package provides campaign setup, templates, subscriber table, segment rules, preview, metrics, automation, archive, consent signup, CSV import and send-readiness UI. See `docs/NEWSLETTER-COMPONENTS.md` and the package's upstream notices. The old Standalone runtime is being retired only after local data and repository backups are verified.
