# OpenTelemetry JavaScript — MycoMind import record

- Upstream: https://github.com/open-telemetry/opentelemetry-js
- Upstream release: `v1.9.1` API package
- Imported package: `@opentelemetry/api@1.9.1`
- License: Apache-2.0
- Acquisition mode: npm dependency; source is not vendored.
- Local dependency pin: `package.json` range `^1.9.1`; `package-lock.json` resolves `1.9.1`.

## Adaptation

MycoMind already had an optional OpenTelemetry bridge in `packages/studio-control-plane/src/telemetry.js`. The API is now a direct root dependency and is used by `apps/server/src/agent-workflow.ts` to trace the LangGraph workflow and its prepare, execute and verify stages.

Only task class and execution-pass metadata are emitted. Prompts, conversation IDs, project IDs, tool arguments and user content are excluded. The bridge is optional and no collector, hosted exporter or paid service is enabled by default.

## Verification

- Root TypeScript typecheck: passed.
- Agent workflow, approval, effect-ledger and MCP plugin regression suites: 31/31 passed.
- Cloudflare/server app route tests: 17/17 passed.
- Studio Control Plane tests: 11/11 passed.
- Full monorepo suite: 437/437 tests across 84 files passed.
- This is an instrumentation integration; an OTel SDK/provider and exporter must be explicitly configured by the host to collect or export spans.

## Changes

MycoMind-authored adapter/instrumentation only. No upstream OpenTelemetry source files were copied or modified.
