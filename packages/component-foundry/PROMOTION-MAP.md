# Promotion Map — MyComind vs Imported Collections

Do not copy an imported component into the stable UI package merely because it is available. Promote only where it provides a material capability gain.

| Imported component | Existing MyComind equivalent | Decision |
|---|---|---|
| ReUI Data Grid | DataTable | **High priority comparison.** ReUI adds virtualization, column pinning/reordering/resizing, row/column DnD, tree rows and cell selection. Keep the simpler DataTable for basic use; expose an AdvancedDataGrid adapter if it proves stable. |
| ReUI Filters | No full nested query builder identified | **High priority.** Add as an AdvancedFilterBuilder after we normalize its query AST and write serialization tests. |
| ReUI Cascader | Basic select/fields | **High priority.** Useful for jurisdiction, category and nested taxonomy selection. |
| ReUI Kanban | Workflow timeline/progress, but no full board | **Medium-high.** Useful for task and case queues. |
| ReUI Event Calendar | No equivalent calendar identified | **Medium-high.** Useful for scheduling and deadline views. |
| ReUI Gantt | No equivalent identified | **Medium.** Useful for project plans, legal deadline schedules and roadmap views. |
| ReUI Timeline | Workflow timeline exists | **Compare before promotion.** Preserve existing workflow timeline unless ReUI has a clear API/accessibility advantage. |
| ReUI Stepper | Workflow stepper/progress exists | **Do not duplicate.** Compare and selectively port only missing behaviors. |
| ReUI Sortable | No generic sortable primitive identified | **Medium.** Useful for reordering sections, steps, tasks and document packets. |
| ReUI Tree | No equivalent identified | **Medium.** Useful for evidence hierarchies, document outlines and category trees. |
| ReUI Signature Pad | No equivalent identified | **High for forms/legal workflows.** Needs export, retention and consent review. |
| ReUI Phone Input | Basic fields exist | **Low-medium.** Promote only if international formatting/validation is needed. |
| ReUI Number Field | Basic fields exist | **Low.** Use existing field unless ReUI behavior is materially better. |
| ReUI Date Selector | Date fields exist | **Medium.** Consider for date ranges and preset selection. |
| ReUI File Type | File dropzone exists | **Medium.** Complementary file identity/preview icon, not a replacement. |
| ReUI Icon Stack | Empty states/cards exist | **Low.** Decorative; not a foundational engine. |
| assistant-ui | Basic AI chat primitives exist | **High.** Treat as optional advanced chat adapter for tool calls, streaming and message states; do not replace all MyComind UI at once. |
| Tremor | No chart library identified in the current UI package | **High.** Reusable analytics/chart foundation; keep isolated on React 18 until React 19 compatibility is verified or a new compatible release is available. |
| Plate | Document workspace and PDF Engine exist | **High.** Separate rich-text editing engine for manuscript and structured document authoring; not a PDF replacement. |

## Recommended promotion order
1. AdvancedFilterBuilder + Cascader.
2. AdvancedDataGrid adapter.
3. Assistant UI adapter.
4. Plate editor adapter.
5. Signature Pad.
6. Kanban / Event Calendar / Gantt.
7. Tremor after React 19 compatibility is addressed.

## Shared architecture requirement
Each promoted component should use MyComind's:
- Design tokens and theme contract.
- Standard loading, empty, error and disabled states.
- Accessibility and keyboard behavior.
- Typed callbacks and controlled/uncontrolled state conventions.
- License and source manifest.
- Minimal peer dependency surface.

The internal `registry/registry.json` is currently a source inventory, not yet a hosted shadcn registry endpoint. Do not tell Lovable or another builder it can install from this local manifest until the public registry API and item metadata are implemented.


## Newsletter / publishing capability

| Package | Existing equivalent | Decision |
|---|---|---|
| `@mycomind/newsletter-components` | No newsletter-specific family in stable UI package | **Promoted as a separate domain package.** Reuses the existing MyComind UI package by composition at the application layer; does not duplicate core primitives. Provider adapters remain server-side and separate from UI. |
