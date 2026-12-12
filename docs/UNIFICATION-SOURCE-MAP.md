# MycoMind Unified — source map

| Source | Role in consolidation | Handling |
|---|---|---|
| mycomind4-arch/mycomindxx1 | Active technical foundation | Copied from the local working tree into this new project. Original source remains intact. |
| mycomind4-arch/Mycomind | Review snapshot of original + experimental MycoMind and shared library | Reference for gap analysis and selective reuse; not copied wholesale. |
| ~/Standalone | Protected original local application | Read-only reference only. |
| ~/Standalone Engines | Reusable engine/component collection | Inspect per package; preserve licenses and notices. |
| mycomind4-arch/mycomind-tanstack-starter | Existing starter candidate | Keep as a source to evaluate; do not replace the current starter without compatibility tests. |

## Carried-forward local changes

The copied source includes the local XX1 working-tree state at the time this project was created, including modified manifests, README and library/tool documentation, plus the untracked Newsletter Components package and its documentation. The full source tree was copied without Git metadata, runtime logs, local workspace projects, environment files, dependencies, or generated root build output.

The local XX1 working tree remains the authoritative pre-consolidation copy until the new project passes its baseline checks and is backed up independently.
