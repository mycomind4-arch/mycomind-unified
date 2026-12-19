# Upstream Source Audit

Audit date: 2026-12-05

| Source | Repository | License | Strong capabilities | Status | Important caveats |
|---|---|---|---|---|---|
| ReUI | https://github.com/keenthemes/reui | MIT | Data Grid, Filters, Cascader, Kanban, Event Calendar, Gantt, Timeline, Tree, Stepper, Sortable, Signature Pad, Number Field, Phone Input, Date Selector, File Type | **Imported to isolated sandbox** | Uses Base UI + Tailwind v4 in `base-nova` style. Preserve MIT notice. Only free primitives and free `c-*` examples imported; no Pro assets. |
| assistant-ui | https://github.com/assistant-ui/assistant-ui | MIT | Production AI chat UX, streaming, tool UI, adapters, runtime patterns | **Installed as npm integration** | React 18/19 compatible. No model provider or cloud account wired. Upstream monorepo requires Node >=24.11, but published package installs on local Node 22. |
| Tremor | https://github.com/tremorlabs/tremor-npm | Apache-2.0 | Dashboard and chart components | **Installed as npm integration** | React 18 peer dependency; isolated from ReUI React 19 sandbox. Recharts 2 dependency is deprecated upstream; monitor upgrade path. |
| Plate | https://github.com/udecode/plate | MIT for inspected platejs package | Rich text editor, plugins, structured content, comments and AI extensions | **Installed as npm integration** | Check package-level licenses for every additional `@platejs/*` package before copying source. |
| Shadcn UI Kit | https://github.com/bundui/shadcn-ui-kit | MIT repository root | UI blocks, examples, admin dashboards | Discovery only | Mixed free/paid catalog; import only files explicitly in free source and under applicable license. |
| Shadcn Admin | https://github.com/satnaing/shadcn-admin | MIT | Full admin shell and page patterns, responsive and RTL support | Reference only | Application template; avoid importing whole app and duplicating our navigation. |
| XYFlow | https://github.com/xyflow/xyflow | MIT | Node-based workflow editors | Reuse existing React Flow 11 first | Fair Process already uses React Flow 11; evaluate migration separately. |
| React-PDF | https://github.com/wojtekmaj/react-pdf | MIT | PDF viewing | Compare against our PDF Engine | Avoid duplicating PDF rendering stack without a concrete need. |
| Shadcn UI MCP Server | https://github.com/Jpisnice/shadcn-ui-mcp-server | MIT | MCP discovery of components, blocks, demos and metadata | Evaluate for builder bridge | Integration tool, not a component collection itself. |

## ReUI import summary

Actual import record: `sources/reui/IMPORT-RECORD.md`.

- Installed 13 free ReUI primitives and 2 free example blocks into the isolated sandbox.
- 100 source files in sandbox `src/`, including 71 ReUI source files.
- Uses documented `base-nova` style and Base UI primitive layer.
- shadcn CLI 4.23.0 was used to preserve ReUI's custom style path.
- Existing stable `@mycomind/ui-components` package remains unchanged.

## Specialist npm integration summary

Actual package workspace: `integrations/`.

- `@assistant-ui/react@0.15.38` — MIT.
- `@tremor/react@3.18.7` — Apache-2.0; React 18 peer dependency.
- `platejs@53.5.8` — MIT.
- Isolated under React 18.3.1 to keep Tremor compatible.
- npm installation completed with zero reported vulnerabilities.
- TypeScript import smoke test passed.
- No hosted AI runtime, model key, paid API, analytics or cloud service is configured.

## License rules
- MIT: retain copyright and license notice in substantial copies.
- Apache-2.0: retain license, notices, mark modifications, and check NOTICE requirements.
- Do not assume all content in a mixed free/paid repository is licensed identically.
- A package being public does not make it public domain.
- Never remove attribution or rename an upstream project to imply original authorship.


## Additional visual/technical sources (2026-12-10)

| Source | Repository | License | Strong capabilities | Status | Caveats |
|---|---|---|---|---|---|
| Magic UI | https://github.com/magicuidesign/magicui | MIT | Animated backgrounds, beams, interactive cards, terminal, dock, KPI counters; globe candidate only | Selected components copied to isolated sandbox | Use only free registry source; retain MIT notice; motion dependency is sandbox-only. |
| Motion Primitives | https://github.com/ibelick/motion-primitives | MIT | Shared-layout transitions, animated numbers, spotlight, tilt, text effects | Selected components copied to isolated sandbox | Upstream is beta; review reduced-motion support and API stability. |
| Kibo UI | https://github.com/shadcnblocks/kibo | MIT | Contribution graph, code blocks, video player, URL glimpse, status and media controls | Contribution Graph copied; other components candidates | Workspace packages use shadcn aliases; audit each component and dependencies before copying. |
| Atlas | https://github.com/pacifio/ui | MIT | AMOLED-black design language, 180+ tokens, 50+ CSS patterns, 36 component references, agent chat and three-pane workspace patterns | **Design reference only** | Styling-only; interactions need host implementation. Translate selected tokens; do not overlay the full stylesheet or replace MyComind's identity. |

Pinned commits and exact intake lists are in the source records under sources/records/. License copies are in licenses/.



## Newsletter / email publishing sources (2026-12-11)

| Source | Repository | License | Strong capabilities | Status | Caveats |
|---|---|---|---|---|---|
| Ghost | https://github.com/TryGhost/Ghost | MIT | Newsletter publishing, archive, subject/preview and email size estimation | One pure email-size utility copied into Newsletter Engine; source and MIT license retained | Large application; UI components depend on Ghost's internal design system and were not bulk-copied. |
| listmonk | https://github.com/knadh/listmonk | AGPL-3.0 | Subscriber lists, segments, campaigns, SMTP queues, analytics | API/architecture reference only | Keep as separate service; no AGPL code copied. |
| Keila | https://github.com/pentacent/keila | AGPL-3.0 | Newsletter editor, contact forms and campaign management | Workflow reference only | No AGPL code copied. |
| Mautic | https://github.com/mautic/mautic | GPL-3.0 | Campaign automation, segmentation and contact journeys | Workflow reference only | No GPL code copied. |
| Plunk | https://github.com/useplunk/plunk | AGPL-3.0 | Transactional email and broadcasts | Provider integration reference only | No AGPL code copied. |
| Dittofeed | https://github.com/dittofeed/dittofeed | MIT core | Segments, email preview and lifecycle journeys | UI patterns reviewed; no source copied | Verify package/subdirectory licenses before future extraction. |
| phpList | https://github.com/phpList/phplist3 | AGPL-3.0 | CSV contacts, bounce and suppression workflows | Architecture reference only | No AGPL code copied. |
| BillionMail | https://github.com/Billionmail/BillionMail | AGPL-3.0 | Self-hosted MTA and campaign administration | Infrastructure reference only | No AGPL code copied; not a component package. |
