# MyComind Component Integrations

Isolated npm package intake for specialized open-source React component collections that do not belong in the ReUI copy-and-own sandbox.

## Installed packages
- `@assistant-ui/react@0.15.38` — MIT; AI chat and assistant interaction primitives.
- `@tremor/react@3.18.7` — Apache-2.0; charts, metrics and dashboard components.
- `platejs@53.5.8` — MIT; rich-text editor framework and plugins.

## Compatibility decision
This integration workspace pins React 18.3.1 because Tremor 3.18.7 declares React 18 as its peer dependency. Assistant UI supports React 18 and 19; Plate supports React 18+.

## No paid services wired
These are local package dependencies only. No model API, hosted service, analytics, telemetry or paid account has been configured. Assistant UI still needs an application-provided runtime/model adapter before it can generate responses.

## License notes
- Assistant UI: MIT; preserve AgentbaseAI notice.
- Tremor: Apache-2.0; include full license and required notices if distributing copied source.
- Plate: MIT for the inspected `platejs` package; check individual `@platejs/*` package licenses before copying their source.
- See the parent `licenses/` directory.

## Validation
`src/import-smoke.tsx` verifies the packages resolve and expose module APIs. This is not a full product integration or UI certification.
