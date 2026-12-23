# MycoMind World Model and Causal Reasoning

The world model is a local SQLite-backed causal state store. It is deliberately separate from ordinary semantic memory: memories describe what was said or observed; world variables describe measurable state; causal edges encode an explicit mechanism and effect estimate.

## Records

- **World variables** have a stable key, label, description, numeric observed value, unit, uncertainty, confidence, scope, source and source reference.
- **Causal edges** connect two variables in the same scope and record a linear effect coefficient, mechanism, confidence and evidence reference. Directed cycles are rejected.
- **Scenarios** store one or more interventions and the resulting predictions for every variable in the model's directed acyclic graph.
- **Predictions** store baseline, expected value, lower/upper uncertainty bounds and confidence. Later observations evaluate pending predictions and record absolute error.
- **Calibration** updates edge evaluation counts, mean absolute error and confidence. A single downstream miss does not automatically change a causal coefficient because it cannot identify which mechanism was wrong.

The simulator uses a local additive structural model:

`predicted(effect) = baseline(effect) + Σ((predicted(cause) - baseline(cause)) × coefficient)`

This is a transparent approximation, not a universal causal law. It assumes the entered relationships are valid over the intervention range and does not model nonlinearities, confounding, feedback loops, or time delays. Confidence intervals are heuristic uncertainty ranges, not statistically calibrated credible intervals.

## Local API

- `GET /api/agent/world-model?scopeType=project&scopeId=<project-id>` — state, graph analysis, variables and edges.
- `POST /api/agent/world-model/variables` — create/update an observed variable.
- `POST /api/agent/world-model/edges` — create/update an explicit causal mechanism.
- `POST /api/agent/world-model/scenarios` — persist and simulate an intervention scenario.
- `GET /api/agent/world-model/scenarios/:id` — retrieve predictions and later evaluation.
- `POST /api/agent/world-model/observations` — record an actual value and compare pending predictions.

Example variable:

```json
{
  "key": "project.test_coverage",
  "label": "Test coverage",
  "description": "Measured coverage for the project test suite.",
  "value": 0.72,
  "unit": "ratio",
  "uncertainty": 0.08,
  "confidence": 0.95,
  "scopeType": "project",
  "scopeId": "PROJECT_ID",
  "source": "coverage_report",
  "sourceRef": "run-or-report-id"
}
```

Example causal edge: `project.test_coverage -> project.regression_risk`, with a negative coefficient if higher coverage is hypothesized to reduce regression risk. The edge must include a mechanism and evidence reference where available; do not add it merely because the variables correlate.

## Automatic integration

Conversation and project-run prompts receive the relevant scoped world-model context alongside Soul–Heart–Brain, shared cognition, durable memory and evolution context. Project execution maintains run lifecycle variables (`project.run.active`, `project.run.success`, and `project.run.repair_attempts`) and records observed outcomes when runs finish. Pending predictions for registered outcome variables are evaluated against actual run results.

Run metrics are created automatically, but project architecture, tools, package dependencies, goals, constraints and arbitrary external conditions are not yet continuously discovered. They must currently be entered through the API or a future environment-ingestion capability.

## Interpretation and limitations

- An edge is a modeled causal hypothesis, not proof of causality.
- The current simulator is numeric and additive, with no automatic confounder discovery or nonlinear/time-series inference.
- The graph analyzer reports transitive dependencies, candidate leverage points, uncertain variables and high-error/low-confidence edges. These are investigation leads, not guaranteed opportunities or risks.
- Counterfactual scenarios are stored and comparable, but the language agent does not yet have a dedicated internal function-call tool that automatically turns every proposed natural-language action into a scenario. The API and injected context are available; fully automatic action-plan-to-simulation orchestration remains future work.

## Environment ingestion and action-planning bridge

The local MCP gateway now exposes a read-only environment inventory for the current isolated project or conversation workspace:

- `mycomind_environment_inspect` reads the latest persisted inventory.
- `mycomind_environment_scan` walks a bounded workspace tree (maximum 12,000 files and depth 7), records recognized dependency manifests and package names, and updates environment metrics in the world model.
- `mycomind_world_model_inspect` returns the scoped variables, causal hypotheses, dependencies, candidate leverage points, uncertainty and modeled risks.
- `mycomind_world_model_compare_plans` simulates up to five competing intervention sets and persists each scenario/prediction without executing a plan.
- `mycomind_world_model_observe` records an actual measured outcome and compares it with pending predictions.

The inventory skips symlinks, hidden paths, credentials/config files, dependency folders and generated build/cache folders. It reads recognized manifests only to extract dependency names and script names; it never executes project code. Package declarations do not prove that a dependency is installed, active or compatible. Environment snapshots are stored in local SQLite and summarized into later chat/project-run context. The agent is instructed to inspect or refresh the inventory before substantial work, compare competing plans when relevant model variables exist, and record verified outcomes.

Dependency inventory is intentionally kept separate from causal edges: package co-occurrence is not evidence that one package causes another outcome. Action-plan simulations require explicitly modeled variable keys and interventions. They remain advisory and never execute the chosen plan. Automatic project-run outcome tracking remains the execution feedback channel.
