# ReUI import record

- Upstream: https://github.com/keenthemes/reui
- Pinned upstream main commit checked: `067aa0dc7f8bbfec1cd76fc5ad31f842be5f569a` (2026-10-16)
- License: MIT; exact upstream text retained at `../../licenses/REUI-LICENSE.md`.
- Import date: 2026-12-05.
- Import method: official shadcn registry CLI, copy-and-own source files.
- Registry style: `base-nova` (Base UI primitive set + Nova visual variant).
- shadcn CLI version used for stable registry resolution: `4.23.0`. Newer CLI auto-rewrote custom style to a stock Tailwind v4 style, so the older version was used to respect ReUI's documented `base-nova` registry route.

## Registry items imported

### Free component primitives
- `@reui/data-grid`
- `@reui/kanban`
- `@reui/event-calendar`
- `@reui/gantt`
- `@reui/timeline`
- `@reui/tree`
- `@reui/stepper`
- `@reui/sortable`
- `@reui/signature-pad`
- `@reui/number-field`
- `@reui/phone-input`
- `@reui/date-selector`
- `@reui/file-type`

### Free composed example blocks
- `@reui/c-data-grid-9`
- `@reui/c-filters-5`

The ReUI documentation describes free components and `c-*` examples as open-source/free-to-install, and distinguishes Pro blocks and icons. No Pro assets were imported.

## Imported capabilities
- Advanced data grid, virtualization, sorting/filtering, column controls, row/column drag/drop, cell selection.
- Advanced filters with nested boolean query tree, operators, typed editors, date conditions, chips and query serialization.
- Cascader primitives required by the filter and data-grid examples.
- Kanban boards and sortable lists.
- Event calendar with month, agenda, resource and time-grid views, recurrence and drag/drop.
- Gantt with resource tree, time axis, zoom, drag/resize, recurrence and baseline/dependency support.
- Timeline, stepper and hierarchical tree.
- Signature pad, phone input, number field, date selector and file-type presentation.
- Data-grid and advanced-filter example blocks.

## Adaptation boundary
- Imported into the isolated Foundry sandbox, not the stable `@mycomind/ui-components` package.
- The upstream app-specific `IconPlaceholder` dependency in examples is replaced by a local Lucide compatibility shim.
- Base UI and ReUI's `base-nova` style are used consistently; do not mix with the Radix variant.
- Upstream names and source identity remain documented. This is not represented as wholly original MyComind code.
- No files in the existing UI Components package were overwritten.

## Next validation
- TypeScript check.
- Browser render and interaction tests for grid, filters, Kanban, calendar and signature pad.
- Review keyboard accessibility, responsive behavior, recurrence and drag/drop edge cases.
- Check dependency licenses and security advisories before promoting.
- Promote only tested, differentiated components into the stable MyComind package.
