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


## New open-source visual and technical intake (2026-12-10)

### Magic UI — MIT
Pinned source: magicuidesign/magicui at d1a2d1c35cf3d0ff37737e3aa1fbfa2b9f68e383.
Copied into the isolated sandbox: Animated Grid Pattern, Animated Beam, Border Beam, Magic Card, Number Ticker, Terminal, Dock, Marquee, Orbiting Circles, Flickering Grid, Glyph Matrix, Neon Gradient Card, Aurora Text and Animated Circular Progress Bar. Globe remains a candidate pending cobe API compatibility.
Useful for premium product surfaces, technical backgrounds, animated KPI cards, terminal sequences and interface motion. Added motion to the sandbox only.

### Motion Primitives — MIT, upstream beta
Pinned source: ibelick/motion-primitives at 120f64f6ca60348e251f929e9c81f11ccbe45eda.
Copied into the isolated sandbox: Animated Background, Animated Number, Border Trail, Spotlight, Text Effect, Text Scramble, Tilt and Text Loop.
Useful for restrained product motion and micro-interactions. Review reduced-motion behavior and API stability before promotion.

### Kibo UI — MIT
Pinned source: shadcnblocks/kibo at 3d63cdb15b79d972e3dc38a10997987672f9b263.
Copied into the isolated sandbox: Contribution Graph.
Retained as candidates for a later dependency review: Code Block, Video Player, Glimpse, Status, Ticker, Reel and Color Picker. Avoid importing duplicate Gantt/Kanban/table functionality already represented by ReUI or stable MyComind components.

All four upstream repositories are preserved as shallow Git checkouts under sources/; their licenses are copied to licenses/. The sandbox is intake-only. Nothing in the stable @mycomind/ui-components package has been overwritten or promoted.


### Atlas — MIT design-system reference (not component code)
Pinned source: pacifio/ui at bac5e272b2da5bb9a391fbc95a0bcbf5fc8cd003.
Preserved as a reference for AMOLED-black surfaces, dense technical layouts, three-pane workspaces, agent chat patterns, compact spacing and token-driven theming. Its CSS classes style controls but do not implement interaction behavior. No stylesheet has been applied to the sandbox or stable package; assess it as an optional theme/pattern source.


## Newsletter Engine — promoted shared package (2026-12-11)

Package: `@mycomind/newsletter-components`, maintained at `Reusable Libraries/Newsletter Engine/`.

Includes campaign composer, template gallery/cards, subscriber table/profile/status badges, segment rule builder, sandboxed HTML preview, email header preview, campaign metrics, automation sequence and journey stepper, newsletter archive, consent-aware signup form, topic preference center, compliance footer settings, CSV import preview/parser, deliverability checklist, test-send form, subject editor, human approval panel and email-size clipping warning. Also includes typed provider adapter/capability contracts for Ghost, listmonk, Dittofeed and Plunk.

- MyComind-authored React package with no mandatory UI framework or provider dependency.
- One directly copied Ghost MIT utility: `email-size.ts`; exact source commit, path and full license preserved.
- Dittofeed UI patterns reviewed; no Dittofeed code copied.
- 23 package tests passed; TypeScript typecheck and build passed.
- XX1 receives a local package copy and generated starter dependency. Original MycoMind consumes the shared library; its protected source installation was not modified.
