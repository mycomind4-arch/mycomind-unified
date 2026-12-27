# MyCoMind Open-Source Capability Acquisition Sprint

Date: 2026-12-27
Repository: `~/Projects/MyCoMind-Unified`

## Intake rules

- Reuse existing MyCoMind engines before adding dependencies.
- Import pinned sources only; preserve license and provenance.
- Prefer MIT / Apache-2.0.
- Keep external systems optional and local-first; no paid service or hosted account by default.
- Do not replace LangGraph, MycoCommander, Playwright/Stagehand or the native memory store without comparative evidence.
- Run source, dependency, security and compatibility review before installing or executing upstream code.
- A candidate is not considered integrated until MyCoMind-specific tests pass.

## Repository audit before intake

- LangGraph is already installed and used for the agent workflow with SQLite checkpointing. Do not acquire a second orchestration framework.
- OpenHands resilience/SSE cursor handling has already been assessed and adapted. Do not install the complete OpenHands runtime.
- MycoCommander native app discovery, Accessibility inspection, exact window focus, approval-gated input and recovery foundations are present. Its latest acceptance record reports 14/14 checks, but full chat-agent-to-desktop-action certification remains separate.
- The current working tree contains substantial uncommitted user work. Preserve it; no reset, broad reformat, commit or push during this sprint.
- A key policy defect was found: connected MCP writes/ambiguous actions were marked auto-approved despite the project's exact-owner-approval rule. This was repaired before external component intake.

## Seven highest-value repository candidates

| Priority | Repository | License / pin | Capability to reuse | Intake decision |
|---|---|---|---|---|
| 1 | [OpenTelemetry JS](https://github.com/open-telemetry/opentelemetry-js) | Apache-2.0 / `@opentelemetry/api@1.9.1` | Standard trace context across agent workflow stages | **Integrated**; optional provider, no exporter enabled by default |
| 2 | [Graphiti](https://github.com/getzep/graphiti) | Apache-2.0 / release `v1.0.1`, commit `946db6b` | Temporal facts, entity relationships, provenance and historical queries | **Next**; source-level intake begun; assess Relate embedded storage and local LLM support before installing |
| 3 | [DeepEval](https://github.com/confident-ai/deepeval) | Apache-2.0 / evaluate pinned release before use | Agent trajectory, task completion, hallucination and answer-quality evaluations | Test-only candidate; avoid hosted Confident AI account and remote data sync |
| 4 | [BrowserGym](https://github.com/ServiceNow/BrowserGym) | Apache-2.0 / pin a reviewed commit | Reproducible browser-agent task benchmarks | Benchmark-only candidate; port useful acceptance tasks to MycoMind's Playwright session |
| 5 | [Agent-S](https://github.com/simular-ai/Agent-S) | Apache-2.0 / pin a reviewed commit | Visual grounding, GUI planning and recovery techniques | Compare against MycoCommander; do not replace native control or assume OS compatibility |
| 6 | [Microsoft MarkItDown](https://github.com/microsoft/markitdown) | MIT / pin a reviewed release | Lightweight document-to-Markdown conversion fallback | Compare with Docling/MCDF; use narrow conversion methods and isolated inputs |
| 7 | [Browser Use](https://github.com/browser-use/browser-use) | MIT / pin exact release | Persistent REPL + CDP browser-agent patterns and local-browser operation | Benchmark against Playwright/Stagehand before adopting; Python 3.11+ and extra runtime dependencies |

### Why these seven

They cover the most consequential gaps without importing another general-purpose agent framework: observability, temporal memory, evaluation, browser reliability, desktop interaction, document ingestion and browser task execution. The first four should be evaluated before the latter three because they improve the platform's reliability and memory before adding more execution paths.

## First integration: OpenTelemetry JS

- Added direct root dependency `@opentelemetry/api@^1.9.1`; lockfile resolves `1.9.1`.
- Reused the existing optional bridge in `packages/studio-control-plane/src/telemetry.js`.
- Instrumented the LangGraph agent workflow plus prepare, execute and verify stages.
- Attributes are restricted to task class and execution pass; prompts, conversation/project IDs, tool arguments and user content are excluded.
- No SDK, collector, hosted exporter or paid service is enabled by default. A host must explicitly register an OpenTelemetry provider to collect/export spans.
- Provenance: `packages/component-foundry/sources/github/opentelemetry-js/IMPORT-RECORD.md`.

### Verification

- Root TypeScript typecheck: passed.
- Six targeted server suites: 31/31 tests passed, including exact approval enforcement and project-scoped approval execution from a conversation.
- Cloudflare/server app route tests: 17/17 passed.
- Studio Control Plane: 11/11 tests passed.
- Full one-shot monorepo suite: 437/437 tests across 84 files passed using `npm test -- --run --reporter=dot --maxWorkers=1`.

## Next integration: Graphiti temporal memory

Pinned upstream release: `v1.0.1`, commit `946db6b`.

Initial source review:
- Graphiti is a temporal graph construction/query library, not a complete memory product; MycoMind must retain tenancy, permissions, ingestion and operations.
- The embedded Relate driver can persist to a local file without a separate graph server.
- Core package targets Python 3.11+ and its default dependency set includes Neo4j, OpenAI and PostHog; the optional Relate extra adds `relate-db`.
- Graphiti expects an LLM that handles structured outputs reliably. Local-model compatibility must be demonstrated before any production integration.
- Before install: inspect PostHog/telemetry behavior, Python/uv availability, local model capabilities, and whether Relate persistence survives restart.
- Proposed architecture: keep MycoMind SQLite as the authoritative identity/permission store; use Graphiti only as an optional temporal relationship index with provenance, behind a MycoMind-owned adapter. Never let graph retrieval override owner-approved memory scope.

No Graphiti runtime dependency has been installed yet. The next step is pinned-source review and a disposable local compatibility spike, not replacing existing memory.

## Verification boundary

All code changes in this sprint remain local and uncommitted because the working tree already contained extensive user changes. GitHub and production were not modified.
