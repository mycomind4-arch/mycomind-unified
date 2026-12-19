# Component Foundry — Third-Party Notices

This inventory records third-party source used for evaluation or integration. It is not legal advice. Before promotion or distribution, review the exact package/component license, bundled assets, fonts, icons, transitive dependencies and any upstream license changes.

| Project | Upstream repository | License | Pinned source / version | Foundry use | Status |
|---|---|---|---|---|---|
| ReUI | https://github.com/keenthemes/reui | MIT | 067aa0dc7f8bbfec1cd76fc5ad31f842be5f569a | 13 free primitives and 2 free examples | Isolated sandbox intake |
| assistant-ui | https://github.com/assistant-ui/assistant-ui | MIT | 0.15.38 | AI chat and streaming UI integration | Installed integration; wrapper/promotion pending |
| Tremor | https://github.com/tremorlabs/tremor-npm | Apache-2.0 | 3.18.7 | Charts and dashboard components | Installed in separate React 18 workspace |
| Plate | https://github.com/udecode/plate | MIT for inspected package | 53.5.8 | Rich-text editor framework | Installed integration; package-level add-ons require review |
| Magic UI | https://github.com/magicuidesign/magicui | MIT | d1a2d1c35cf3d0ff37737e3aa1fbfa2b9f68e383 | 14 selected visual/motion components | Isolated sandbox intake |
| Motion Primitives | https://github.com/ibelick/motion-primitives | MIT | 120f64f6ca60348e251f929e9c81f11ccbe45eda | 8 selected motion components | Isolated sandbox intake; upstream beta |
| Kibo UI | https://github.com/shadcnblocks/kibo | MIT | 3d63cdb15b79d972e3dc38a10997987672f9b263 | Contribution Graph; other specialist components retained as candidates | Isolated sandbox intake |
| Atlas | https://github.com/pacifio/ui | MIT | bac5e272b2da5bb9a391fbc95a0bcbf5fc8cd003 | Design-language reference only; no CSS or component code applied | Candidate reference |

## Required handling

- Retain the corresponding upstream license text in the licenses/ directory.
- Keep upstream snapshots under sources/ separate from MyComind-authored adaptations.
- Record pinned commit, component path, dependencies, modifications and validation for each intake.
- Do not assume all content in a mixed free/paid repository is licensed identically.
- Do not copy paid/pro-only components, proprietary packages, sample assets or fonts without a separate rights review.
- Stable @mycomind/ui-components is not changed by these intake imports.
- The Motion Primitives Animated Number copy has a small React 19/Motion 15 type compatibility adaptation; the upstream checkout remains unchanged.
- Magic UI Globe is not copied because its current cobe type/API does not match the upstream component. It remains a candidate.


| Ghost email-size utility | https://github.com/TryGhost/Ghost | MIT | 7e7364d62ca74bb382975b179cc3c3454fc6c0c4; clients/admin/src/editor/email-size.ts | Email byte-size estimation and tracked-link adjustment | Copied into Newsletter Engine; full MIT license and attribution preserved |
| Dittofeed UI patterns | https://github.com/dittofeed/dittofeed | MIT root license; verify package-level license before future copying | 91277939a9afcee797ab2562025f6b02d823b00c | Email header, preview, segment and journey patterns | Reviewed only; no Dittofeed source copied |
