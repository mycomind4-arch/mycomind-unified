# MycoMind Library UI Reuse Audit

Audit date: 2026-12-06  
Scope: experimental MycoMind workspace, local reusable libraries, Component Foundry, and UI dependencies.  
Outcome: component inventory and integration recommendations only. No component was newly promoted or wired into the app during this audit.

## Library snapshot

- The MycoMind library API currently reports 97 catalog entries across 12 top-level library families.
- There are 95 package.json manifests in the library tree; many are nested packages and upstream examples rather than directly reusable product components.
- The library directory is approximately 393 MB / 10,560 files, largely because full upstream source trees are kept isolated.
- The current MycoMind UI is FastAPI-served HTML/CSS/vanilla JavaScript. It does not mount a React root or import React/React DOM.
- Most of the general UI package and Foundry components are React components. They need a deliberate React island/bundle or a framework-independent web-component adapter before the vanilla app can use them.
- The current app already imports the compiled mycomind-approval-card custom element from the UI Components package. Its static route responded HTTP 200 during this audit.
- The existing voice control is also a framework-independent custom element and provides a good model for further cross-framework controls.

## Best candidates for MycoMind itself

| Priority | Component / source | What it adds | Best landing place | Decision |
|---|---|---|---|---|
| 1 | CommandPalette — UI Components / interactions.tsx | Cmd/Ctrl+K command launcher, searchable actions, arrow-key selection, Enter/Escape behavior | Global app navigation: New chat, Apps, Library, Plugins, recent projects, tools and workspace modes | Strongest next UI addition. Build as a small custom element or a carefully scoped React island. |
| 2 | AgentActivity and ChatMessageList — UI Components / ai.tsx | Consistent agent activity stages, streaming/error states and structured message display | Main agent conversation and job/activity view | High value, but adapt to MycoMind's current SSE/message model rather than replacing the composer. |
| 3 | Advanced Filters — Component Foundry / sandbox / components / reui / filters | Nested AND/OR filters, typed editors, date conditions, chips and serializable query state | Tool Manager, project directory, library catalog, job history | Strong capability gap. Promote only after defining and testing a stable filter/query schema. |
| 4 | Data Grid — Component Foundry / sandbox / components / reui / data-grid | Virtualization, sorting, filtering, column visibility, resizing/reordering, selection, drag/drop and tree rows | Large tool catalog, project inventory, job history, integration registry | Valuable when lists become large. The existing MycoMind DataTable is simpler and should remain the default for basic tables. |
| 5 | assistant-ui — Component Foundry / integrations | Rich assistant conversation surfaces, streaming/tool-call UI and runtime adapters | Advanced agent conversation/workbench | High potential. Installed as an isolated React 18 package, but no MycoMind runtime adapter or model connection is in place. |
| 6 | Plate — Component Foundry / integrations | Structured rich-text editing, plugins and extensible document-authoring surface | Adaptive writing/book/document workspace | High potential for writing tasks; not needed in the shell or basic chat. Check each additional @platejs package license before copying code. |
| 7 | Kanban, Event Calendar, Gantt, Tree, Sortable, Cascader — Component Foundry ReUI sandbox | Board/task scheduling, hierarchical browsing, nested selection and reordering | Jobs, future automations/schedules, project/library navigation | Medium priority; only bring in alongside a real product workflow that needs the interaction. |
| 8 | Legal Evidence Components | Evidence exhibit cards, citation/provenance panels, claim-evidence matrix, evidence timeline, audit trail, comparison and annotations | Legal/evidence application workspaces | Reuse selectively in legal projects, not as generic shell UI. |
| 9 | Tremor | Dashboard metrics and charts | Analytics dashboard | Defer. Stable UI package already provides simple Sparkline and BarChart; Tremor 3.18.7 is isolated because it expects React 18. |
| 10 | Signature Pad, Date Selector, File Type | Signature capture, date-range selection and file identity cues | Document/forms workspaces | Useful specialist controls; lower priority than the command palette, filters and agent activity. |

## Existing components worth reusing before importing more

The stable @mycomind/ui-components 0.4.0 package already provides:

- Button, IconButton, Badge, Card, Skeleton, EmptyState, Alert
- TextField, TextAreaField, Checkbox, Switch
- AppShell, Sidebar, NavItem, Tabs
- DataTable, StatCard, Progress, Sparkline, BarChart
- StepProgress, Timeline, ToastProvider, useToast
- DropdownMenu, Tooltip, Popover, Drawer, CommandPalette
- ChatMessageList, ChatComposer, AgentActivity, ApprovalCard
- FileDropzone, DocumentWorkspace, DocumentPageList, ReviewNote

Do not recreate these from scratch in future React-based app projects. For the current vanilla MycoMind shell, expose selected patterns through shared custom elements or small isolated UI bundles instead of migrating the whole app.

## ReUI / Component Foundry maturity

- The Component Foundry sandbox contains 100 source files, including 71 ReUI files and two example blocks.
- It uses React 19, Tailwind CSS v4, Base UI, Radix UI and supporting table/virtualization/drag-drop packages.
- The imported catalog is explicitly limited to selected free ReUI source/examples. Do not treat the entire upstream catalog as a free-to-copy set.
- The Data Grid and Filters examples have compiled Vite output in sandbox/dist.
- Foundry's own audit notes say browser interaction and accessibility audits remain pending and production readiness is not certified.
- registry/registry.json is an internal source inventory, not a hosted component registry.

## Specialist package notes

- assistant-ui 0.15.38: MIT; isolated React 18 integration package. A model/runtime adapter is still required.
- @tremor/react 3.18.7: Apache-2.0; kept separate because its declared peer support in this intake was React 18. The source notes Recharts 2 as a deprecated dependency to monitor.
- platejs 53.5.8: MIT for the inspected package. Review package-level licenses for every additional plugin package before copying source.
- Harper: Apache-2.0 writing/language tooling, potentially useful as a writing assistant, but it is an engine/editor integration rather than a drop-in MycoMind shell component.
- Foliate-JS: MIT ebook reader/viewer, potentially useful for a future book-reading/preview workspace, not an editor and not a general app UI kit.
- Browserable/ui: MIT, but it is an older full React/Redux/Saga boilerplate with a large dependency set. Do not import its app shell into MycoMind; reuse only a clearly isolated, necessary subcomponent after review.

## Theme and integration constraints

1. The stable UI package exports React modules with react / react-dom peer dependencies (>=18.2.0) and has no runtime dependencies of its own.
2. The current MycoMind app has no React runtime mounted. A React component cannot be directly imported into static/app.js.
3. The stable UI package's CSS defaults to light surfaces; its dark theme is charcoal rather than pure black. MycoMind's black, borderless style will need explicit token overrides and component-specific review.
4. The compiled mycomind-approval-card is already a framework-independent custom element and is a proven cross-framework integration route.
5. Prefer custom elements for self-contained controls needed in the current vanilla app. Use a small React island only when a component's state/interaction complexity justifies the extra runtime and build pipeline.
6. Preserve upstream license files, notices and source attribution when adapting or distributing imported components.

## Verification limitations

- The stable UI, Legal Evidence, ReUI sandbox and specialist integration folders currently have no local node_modules directory, so their npm test/typecheck/build scripts could not be rerun in this audit without installing dependencies.
- The UI Components package has compiled dist output and 29 test cases in source; Legal Evidence Components has compiled dist output and 10 test cases in source. These counts do not mean the tests were rerun during this audit.
- The Foundry documentation records an earlier successful typecheck/build for the sandbox and an earlier import smoke test for the specialist packages. These are prior recorded checks, not new verification.
- The app's current approval-card module route was checked live and returned HTTP 200. No other candidate component was newly mounted or certified in the current app during this audit.

## Recommended next implementation sequence

1. Add a global command palette to the current shell, using the existing command definitions and navigation actions. Prefer a web-component adapter to avoid a full React migration.
2. Add a consistent agent activity/message presentation pattern, preserving the existing chat composer, approval gate and SSE lifecycle.
3. Build a typed query/filter schema and use it for the Tool Manager and Library before promoting the ReUI Advanced Filters UI.
4. Decide whether to keep the basic DataTable or introduce an advanced grid based on measured list size and actual user tasks.
5. Create an isolated writing workspace proof of concept with Plate only when the document/book editing mode is ready for real editing behavior.


## Addendum — comparison with the untouched original MycoMind app

Comparison checked on 2026-12-06. This comparison is read-only; no files were changed in <legacy Standalone checkout>.

The original application already contains these capabilities, so they should not be proposed as new library imports:

- Seven-specialist team view.
- Persistent jobs/task manager with pause, resume, cancel and workflow progress.
- Request-level and computer/browser action approvals. The original app already loads the reusable mycomind-approval-card web component.
- Tool Management Center, including tool search, category filter, risk filter, enable/disable, restricted tools, execution history and custom safe-tool creation/testing.
- Project file browser, library catalog, per-project staged-package view and library refresh.
- GhostDesk computer controls, local preview, activity feed and per-project Codex conversation reset.
- Tool filtering is already implemented as plain search plus category/risk selects. It is not the nested AND/OR Advanced Filters component.

Not found in the original app's current UI source during this scan:

- A global searchable command palette with Cmd/Ctrl+K actions.
- A first-class recent-conversations list across projects. The current data model remains one active Codex conversation/thread per project, with a reset action, rather than multiple named chat threads per project.
- A virtualized, resizable/reorderable advanced data grid. Existing views use custom DOM-rendered lists/cards.
- An integrated Plate writing editor, assistant-ui runtime surface, or Tremor dashboard.
- General AgentActivity / ChatMessageList package components in the main UI. The app has its own agent/job/activity renderers.

The original app mounts the same UI Components compiled distribution path and imports the reusable approval-card element. Three sampled library files — UI Components package manifest, UI interactions source, and Component Foundry catalog — have matching SHA-1 hashes between the original and experimental copies. This confirms those sampled files match; it is not a byte-for-byte verification of the entire library tree.

### Revised component decisions for the experimental UI

1. Command Palette: genuinely additive; best candidate for the next experiment-only implementation.
2. Recent conversations: implement only if the conversation/thread model is intentionally expanded beyond one thread per project. Do not disguise project switching as full conversation history.
3. Agent Activity / ChatMessageList: consider visual reuse only; first compare with the original app's established SSE flow and custom agent/job UI before adding a React runtime.
4. Advanced Filters: optional future capability for more complex library/tool searches; keep current category/risk filters unless nested query use cases are real.
5. Advanced Data Grid: defer until current card/list views become a demonstrable scale or workflow bottleneck.
6. Plate: optional isolated writing-workspace enhancement, not a shell requirement.
7. assistant-ui and Tremor: defer until a concrete runtime/dashboard gap is identified.

Scope rule: UI changes continue in the experimental copy only. Treat the original MycoMind as the reference baseline; do not copy components into it or modify it as part of this experimental UI work.
