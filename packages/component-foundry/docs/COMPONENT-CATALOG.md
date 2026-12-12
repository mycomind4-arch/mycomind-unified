# MyComind Component Foundry — Intake Catalog

Inventory date: 2026-12-05.

## Imported from ReUI (MIT)

### Data and query
- **Data Grid** — virtualized tables, sorting, filtering, pagination, column visibility, resizing/reordering, selection, drag/drop and tree-row support.
- **Advanced Filters** — nested AND/OR query builder, typed value editors, filter chips, date conditions, drag/drop reordering and query serialization.
- **Cascader** — hierarchical selection, multi-column/tree presentations, async levels, search and drill-down.

### Workflow and scheduling
- **Kanban** — sortable task boards and overlays.
- **Event Calendar** — month, agenda, resource and time-grid views, recurrence and drag/drop scheduling.
- **Gantt** — resource tree plus time axis, zoom, drag/resize, recurrence, baseline and dependency rendering.
- **Timeline** — vertical/horizontal milestone and activity presentation.
- **Stepper** — multi-step process and progress navigation.
- **Sortable** — drag-and-drop ordering.
- **Tree** — hierarchical data with keyboard navigation.

### Documents, forms and capture
- **Signature Pad** — pointer/touch signature capture and export.
- **File Type** — file-type icons and file metadata presentation.
- **Date Selector** — date/range selection.
- **Phone Input** — international number input.
- **Number Field** — numeric input controls.
- **Icon Stack** — layered icon composition.

### Imported composed examples
- `c-data-grid-9` — realistic data grid example with expandable detail rows.
- `c-filters-5` — advanced date-filter example.

## Installed specialist integrations

These are installed in a separate React 18 workspace to avoid peer-dependency conflicts with ReUI's React 19 sandbox.

- **assistant-ui** (`@assistant-ui/react@0.15.38`, MIT) — production AI conversation UI, streaming, tool-call interfaces and adapters.
- **Tremor** (`@tremor/react@3.18.7`, Apache-2.0) — charts, KPI and dashboard visualization components. This package declares React 18 as its peer dependency.
- **Plate** (`platejs@53.5.8`, MIT) — rich-text editor framework and plugins.

The integration workspace's TypeScript import smoke test passes. No model provider, cloud account or paid API is connected. These packages are not yet composed into MyComind wrappers or certified for production.

## Local inventory
- ReUI sandbox: 100 source files (71 ReUI files, 21 UI primitives, 2 example blocks and local app/compatibility code).
- Specialist integration workspace: three direct component packages installed under React 18.

## Existing MyComind overlap
The stable `@mycomind/ui-components` already includes foundational buttons, fields, navigation, cards, overlays, data table, workflow timeline/stepper, AI chat primitives, document workspace, file dropzone and review notes.

The imported ReUI modules remain separate until we compare API quality and dependencies. Promote only the modules with clear superiority or genuinely new capability.

## Validation state
- ReUI registry installation: complete.
- ReUI TypeScript check: passed.
- ReUI Vite production build: passed; examples are lazy-loaded into separate chunks.
- ReUI dev server: responds HTTP 200; example modules transform successfully.
- Specialist integration package install: completed, zero npm audit findings.
- Specialist integration TypeScript import smoke test: passed.
- Browser-level interaction tests: pending.
- Accessibility audit: not yet performed.
- Production readiness: not certified.

## Upstream links
- [ReUI repository](https://github.com/keenthemes/reui)
- [ReUI free component catalog](https://reui.io/components)
- [ReUI registry documentation](https://reui.io/docs/registry)
- [Assistant UI repository](https://github.com/assistant-ui/assistant-ui)
- [Tremor repository](https://github.com/tremorlabs/tremor-npm)
- [Plate repository](https://github.com/udecode/plate)
