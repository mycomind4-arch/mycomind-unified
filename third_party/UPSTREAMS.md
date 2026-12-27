# Upstream repository integration register

A reference is not an installed or operational integration.

| Project | Upstream | Intended use | Status |
|---|---|---|---|
| Dockview | https://github.com/dockview/dockview | Dockable panels, tab groups, layout serialization | Reference only; not in active UI |
| A2UI | https://github.com/google/A2UI | Declarative agent-to-UI protocol; allowlisted renderer only | Research reference |
| Pane | https://github.com/Fortylaunch/pane | Atomic UI primitives and agent-composed workspace patterns | Research reference |
| CopilotKit | https://github.com/CopilotKit/CopilotKit | Agent state synchronization and human-in-the-loop UI | Research reference |
| OpenHands | https://github.com/All-Hands-AI/OpenHands | Isolated coding-agent runtime option | Candidate adapter |
| n8n | https://github.com/n8n-io/n8n | Workflow execution service behind an adapter | Candidate adapter |
| Dify | https://github.com/langgenius/dify | LLM workflow and tool orchestration | Candidate adapter |
| Pipecat | https://github.com/pipecat-ai/pipecat | Realtime voice pipeline | Candidate adapter |
| LiveKit Agents | https://github.com/livekit/agents | Realtime voice/video agent runtime | Candidate adapter |
| Dyad | https://github.com/dyad-sh/dyad | App-builder workflow and project UX reference | Product reference only |
| bolt.diy | https://github.com/stackblitz-labs/bolt.diy | Prompt-to-app workflow reference | Product reference only |
| LobeChat | https://github.com/lobehub/lobehub | Plugin UX and provider-management patterns | Product reference only |
| MCP Registry | https://github.com/modelcontextprotocol/registry | MCP server discovery and registry patterns | Candidate adapter |

## Integration rules

- Preserve upstream license files and notices for copied source.
- Pin versions/commits before production integration.
- Prefer focused adapters/packages over merging entire competing products.
- Render only validated, registered UI components; never execute model-generated UI code directly.
- Every external engine needs a health check, permission model, timeout, error contract and uninstall path.
- Search and inspect the original MycoMind library before building a new capability. Stage only the specific permissively licensed package needed.
- Do not execute imported code before reviewing its package scripts, dependencies and source.
- Do not edit the protected original installation at `~/Standalone`.

## MycoMind XX1 core implementation choices

| Project / package | Upstream | Intended use | Status |
|---|---|---|---|
| Hono | https://github.com/honojs/hono | Small local API and SSE endpoints | Integrated |
| Drizzle ORM | https://github.com/drizzle-team/drizzle-orm | Typed SQLite data access and schema | Integrated |
| better-sqlite3 | https://github.com/WiseLibs/better-sqlite3 | Local single-file database | Integrated |
| simple-git | https://github.com/steveukx/git-js | Per-project Git initialization, checkpoints and rollback | Integrated |
| Codex TypeScript SDK | https://github.com/openai/codex/tree/main/sdk/typescript | Default agent runtime, streamed thread events and cancellation | Integrated; live model task remains unverified due account usage limit |
| OpenCode SDK | https://github.com/anomalyco/opencode | Optional alternate runtime and local-model path | Deferred until the core agent and approval workflow are stable |
| Playwright Test | https://github.com/microsoft/playwright | Independent MycoMind-owned verifier | Integrated; package, test, build, preview and browser smoke checks |
| assistant-ui | https://github.com/assistant-ui/assistant-ui | Chat streaming, tools and approval UI primitives | Source/manifest copied into isolated React 18 workspace; MycoMind runtime adapter deferred |
| shadcn/ui | https://github.com/shadcn-ui/ui | Accessible copy-in UI components | Evaluate selectively; prefer the MycoMind component package first |
| MCPM | https://github.com/pathintegral-institute/mcpm.sh | Optional MCP server installation and profiles | Deferred until a real task needs MCP |

## Original MycoMind library and tools

The source is the protected local installation at `~/Standalone`. The source app, databases and credentials remain untouched.

| Source package / runtime | License | Intended use | XX1 status |
|---|---|---|---|
| MycoMind UI Components (`@mycomind/ui-components`) | MIT | Accessible React UI primitives, navigation, fields, data, workflow, chat and document components | Copied package; generated-app dependency; 29 component tests pass |
| MycoMind Legal Evidence Components (`@mycomind/legal-evidence-components`) | MIT | Evidence citations, provenance, exhibits, timelines and comparison UI | Copied package; generated-app dependency; 10 component tests pass |
| ReUI selected source | MIT, Keenthemes | Advanced grids, filters, kanban, calendar, Gantt, tree, signature and related components | Selected source copied with notices; React 19/Tailwind v4/Base UI dependencies must be inspected per component |
| Assistant UI | MIT | Advanced chat/tool-call UI | Isolated React 18 source/manifest reference; not wired to the agent runtime |
| Tremor | Apache-2.0 | Analytics dashboards and charts | Isolated React 18 source/manifest reference; not in the React 19 starter |
| Plate | MIT for inspected `platejs` package | Rich-text editor | Isolated React 18 source/manifest reference; review individual plugin licenses |
| Original Manus-compatible tool runtime | Original MycoMind MIT source | Reuse the original registered tools behind an XX1 MCP adapter | 149 tools catalogued; 60 low-risk tools directly available, 59 medium/high-risk tools available through one-time approval, 30 blocked |
| Original library index | Original MycoMind local metadata | Search original engines and reusable packages | 96-entry snapshot plus named component catalog exposed through MCP |

The generated React starter uses local `file:` dependencies for the two stable MycoMind packages. Component Foundry specialist packages remain isolated until their peer dependencies and runtime wiring are verified. The original tool worker uses a separate XX1 data directory and only the selected project as its workspace; it does not use the original application's databases.

Dyad and bolt.diy remain product references for preview UX and project templates, not runtime dependencies. Do not copy fair-source Dyad `src/pro` code. Verify exact upstream revisions and licenses before vendoring source.


## REA and Skydive research candidates (staged 2026-12-26)

| Project | Upstream | Intended use | Local source | Status |
|---|---|---|---|---|
| REA — Reverse Engineer Anything | https://github.com/morluto/rea | Evidence-backed software, website, runtime and binary investigation via CLI/MCP | `third_party/research-checkouts/rea` | Shallow research checkout at `7055e9ba3ca57471f6218c3b239921e98d5a3a2b`; MIT; five submodules not initialized; no tools installed |
| openSkydive | https://github.com/ThinkFlowLab/openSkydive | Open desktop-control agent and MCP implementation to evaluate against OpenAI Skydive | `third_party/research-checkouts/openSkydive` | Shallow research checkout at `aebbb8bfa3df700e635a6a9fbc0bc65882646840`; Apache-2.0; not affiliated with OpenAI |
| Skydive network analyzer | https://github.com/skydive-project/skydive | Network topology, flow capture, graph history and infrastructure observability | `third_party/research-checkouts/skydive-network` | Shallow research checkout at `a4452f21475423ba507db191901357fec8ac98fe`; Apache-2.0; legacy candidate pending compatibility/security audit |
| OpenAI Skydive | https://openai.com/index/meet-skydive/ | Product/architecture reference for real-time desktop interaction | No source checkout exists | Closed product; reference only; do not claim open-source code or affiliation |

The local source trees are excluded from the parent Git repository due their size. Their exact provenance and integration constraints are tracked in `docs/THIRD-PARTY-STAGING-REA-SKYDIVES.md`.

Do not install dependencies, initialize REA's submodules, grant desktop permissions, run privileged probes, capture network traffic or deploy any of these systems until their separate security, compatibility and license reviews are approved.
