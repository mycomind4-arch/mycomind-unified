# Source Checkout Manifest

All entries are shallow Git clones. Their `origin` remotes are the original public GitHub repositories. Only the paths listed below are checked out locally; omitted upstream paths are not present in the working tree.

| Source | Selected paths | Intended study |
|---|---|---|
| A2UI | `typescript/`, `samples/`, `specification/`, `docs/` | Protocol, web renderers, agent SDK and examples |
| Dockview | `packages/dockview-core/`, `packages/dockview-react/`, `packages/docs/` | Core docking/layout manager and React adapter |
| Pane | `packages/`, `docs/`, `examples/` | Agent-composed primitives, recipes, renderer and workspace layout patterns |
| CopilotKit | `packages/react-core/`, `packages/react-ui/`, `packages/a2ui-renderer/`, `docs/`, `examples/` | Agent state bridge, React UI and A2UI rendering integration |
| OpenCreator | `apps/`, `packages/`, `docs/`, `runtime/`, `template/` | Creative production workflow and workspace product reference |

## Excluded from extraction

- Dockview Enterprise is not checked out; upstream identifies it as proprietary/commercial.
- No `node_modules`, build outputs, or installed package dependencies were added.
- No upstream source files were intentionally edited.
- No upstream package was installed in MycoMind.

## Reproducibility

Use the commit hashes in `THIRD-PARTY-NOTICES.md` to identify the imported upstream revisions. To refresh a source, fetch and review upstream changes deliberately; do not run bulk updates automatically.
