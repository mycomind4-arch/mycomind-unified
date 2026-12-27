# MycoMind Three Flagship Engines — Architecture and Delivery Plan

**Status:** Approved direction for planning; implementation not yet started by this document.
**Created:** 2026-12-26
**Target:** `MyCoMind-Unified`
**Canonical status:** `docs/ULTIMATE-PROBLEM-SOLVER-ROADMAP.md`
**Related:** `docs/WORLD-MODEL.md`, `docs/CAPABILITY-INVENTORY.md`, `docs/ARCHITECTURE-DECISIONS.md`, `docs/THIRD-PARTY-STAGING-REA-SKYDIVES.md`

This plan turns the three proposed flagship capabilities into one dependency-aware architecture. It is deliberately reuse-first: extend the current MycoMind cognition, world-model, Capability Exchange, verification, approval, process-supervision and MycoCommander systems. Do not create competing registries, knowledge graphs, agent frameworks, memory stores or desktop-control runtimes.

A plan entry is not proof of implementation. Every phase must be independently tested and recorded in the canonical roadmap before its status changes.

## 1. The three engines and their relationship

### MycoMind Capability Genome — what MycoMind can use

A versioned, evidence-bearing model of every reusable capability MycoMind knows about: internal engines, packages, tools, skills, agent roles, MCP tools, external adapters and verified procedures.

It answers:
- What is this capability, where did it come from, and which exact version is being considered?
- What inputs and outputs does it contractually support?
- What dependencies, runtime/platform requirements and compatibility constraints apply?
- What permissions and risk class does it require?
- Has it merely been discovered, schema-checked, installed, exercised, or independently certified?
- What does it cost in local resources, latency and external usage?
- What can safely be composed with it, and what alternatives exist?

**Existing foundation to extend:** `apps/server/src/providers/capability-exchange.ts`, `capability-manifests.ts`, the component-foundry/library index, Prompt Pack catalog, persistent skill metadata, agent-role metadata, live MCP schema discovery, verified capability learning, and `apps/server/src/labs/capability-compiler.ts`.

**Current limitation:** Capability Exchange is primarily federated, read-only discovery. Its descriptors already have partial operational fields, but lifecycle, dependency compatibility, runtime health, certification and safe activation are incomplete. Do not build a second registry.

### MycoMind Reality Engine — what is actually happening

A living, time-aware model of the user's authorized digital environment and MycoMind's own operating context: projects, repositories, files, packages, applications, processes, services, data stores, tools, agents, tasks, events, dependencies, observations and their relationships.

It answers:
- What exists, where is it, who or what owns it, and how was that established?
- What changed, when did it change, and what evidence supports that conclusion?
- Which projects, services, tasks or capabilities depend on an affected component?
- What is the likely impact of a proposed change?
- Which assumptions are uncertain, stale or contradicted by later observations?
- Which possible interventions should be simulated before action?

**Existing foundation to extend:** `apps/server/src/agent-world-model.ts`, `agent-cognition.ts`, the local environment inventory/scan tools, project-run lifecycle observations, durable task handoffs, Git/project metadata and MycoCommander filesystem/process/browser/desktop observation surfaces. See `docs/WORLD-MODEL.md`.

**Current limitation:** The world model already stores scoped numeric variables, explicit causal edges, DAG scenarios, predictions and prediction-error observations. Environment scanning currently discovers a bounded project inventory and recognized manifests. This is not yet a comprehensive entity/event graph or a calibrated digital twin. The current additive linear simulator must remain explicitly labelled as an approximation.

### MycoMind Evolution Engine — how MycoMind improves safely

A controlled research-and-improvement loop that notices a limitation, researches existing solutions, proposes alternatives, stages the smallest candidate change, tests it against a known baseline, independently verifies the result, and only then offers promotion.

It answers:
- What is the measurable limitation and what evidence demonstrates it?
- What alternatives already exist in the Genome or approved external sources?
- What is the falsifiable hypothesis and baseline?
- Can the candidate be built and exercised in isolation?
- Did it improve task outcomes without unacceptable regressions, security changes, resource cost or compatibility loss?
- Can it be safely promoted, disabled or rolled back?

**Existing foundation to extend:** `apps/server/src/agent-evolution.ts`, `apps/server/src/labs/predictive-shadow.ts`, verified capability learning, Git checkpoints/guarded rollback, the independent project verifier, approval manager, native process supervisor and existing task handoffs.

**Current limitation:** The self-model, architecture proposal/decision ledger, experiment records and bounded operating-profile adaptation exist. The predictive shadow estimator and capability compiler are useful building blocks. There is not yet a complete isolated code-change sandbox, environment snapshot/restore system, independent comparative benchmark pipeline, immutable verifier boundary or verified promotion/rollback lifecycle.

## 2. Shared architecture — one coherent system

The three engines must exchange evidence through explicit contracts:

```text
Authorized sources and observers
  ├─ MycoMind project/workspace inventory
  ├─ Git, package manifests, tests and build evidence
  ├─ MycoCommander files/process/browser/desktop observations
  ├─ configured MCP and provider metadata
  └─ reviewed external adapters (first candidate: REA)
             │
             ▼
       Reality observation intake
             │
             ├── Entity and relationship resolution
             ├── Timestamped events and observations
             ├── Provenance, confidence and scope
             └── Explicit causal hypotheses
             │
             ▼
       Reality Engine ◄──────────────► Cognition / native memory
             │
             ├─ Current-state and change queries
             ├─ Dependency/impact analysis
             └─ Scenario and prediction evaluation
             │
             ▼
       Capability Genome
             │
             ├─ Discover / inspect / compare
             ├─ Compatibility and dependency resolution
             ├─ Permission and trust checks
             └─ Stage / test / activate / disable / update
             │
             ▼
       Evolution Engine
             ├─ Limitation and opportunity detection
             ├─ Research and candidate selection
             ├─ Isolated experiment and baseline comparison
             ├─ Independent verifier and security checks
             └─ Owner approval where required
             │
             ▼
       Verified capability / approved change
             │
             ├─ Register evidence and version in Genome
             ├─ Record actual outcome in Reality
             └─ Retain reusable learning only after verification
```

**Ownership boundaries**
- Capability Exchange remains the source-discovery/federation layer; Genome adds canonical lifecycle and trust semantics over it.
- The existing cognition graph remains the knowledge/provenance relationship layer. Reality adds environment entities, time-indexed observations and operational relationships; do not clone the cognition database into another generic graph.
- The existing world-model remains the causal/scenario engine. Extend its inputs and temporal evidence; do not replace it with an unrelated graph or simulation framework.
- MycoCommander remains the first-party local observation/action boundary. Engines call its approved interfaces; they do not create a second filesystem or desktop-control implementation.
- The independent verifier and policy/approval controls must be outside the authority of the candidate being tested. Candidate code must never be able to rewrite its own grading criteria or safety boundary.

## 3. Delivery sequence and phase gates

The sequence below is dependency order, not a promise of calendar dates. Size each phase after its source inspection and acceptance contract are complete.

### Phase 0 — Baseline, contracts and safety map

**Goal:** Establish an auditable baseline before extending the engines.

Tasks:
1. Re-read current source and tests for the three existing foundations; map every active caller, database table, gateway tool and context-injection path.
2. Record the current descriptor shapes and all sources currently federated by Capability Exchange.
3. Inventory Reality inputs and distinguish declared metadata, observed runtime state, inferred relationships and verified outcomes.
4. Map Evolution proposal/experiment records to the current verifier, Git checkpoint, approval and task lifecycle.
5. Define versioned TypeScript contracts and JSON fixtures before database migrations.
6. Add a source-of-truth matrix showing which existing subsystem owns each field and lifecycle transition.

Acceptance:
- No duplicate store or overlapping owner is introduced.
- Every proposed field has a source, owner, trust level and lifecycle.
- Existing tests remain unchanged and pass; no acceptance test is weakened.
- A written threat/safety boundary identifies what the agent can observe, stage, execute and promote.

### Phase 1 — Complete the Capability Genome on top of Capability Exchange

**Goal:** Turn today's federated metadata into a trustworthy, queryable and lifecycle-aware capability model.

Tasks:
1. Define a canonical capability identity with a stable ID, descriptor schema version, source identity, pinned version/commit and immutable provenance.
2. Normalize descriptor fields for:
   - capability kind and domain;
   - version and source/license/notices;
   - declared dependencies and dependency version ranges;
   - input/output contracts and schema provenance;
   - operating system, architecture, runtime and resource requirements;
   - required tools, secrets and permission scope;
   - risk class and approval policy;
   - verification level, evidence references, test date and known limitations;
   - local resource class, measured latency and external cost where actually observed.
3. Preserve distinct trust states: discovered, inspected, staged-inert, dependency-validated, schema-validated, test-passed, runtime-observed, independently-verified, owner-approved, active, disabled, deprecated and rejected. Do not collapse these into a single boolean.
4. Validate dependency ranges, internal package edges, export targets, platform compatibility and cycles without executing package scripts.
5. Add lifecycle operations over the existing catalog: inspect, compare, stage inertly, validate, test, request activation, activate, disable, update, rollback and export.
6. Require a recorded verification contract before a capability can be promoted. External schemas remain untrusted until reviewed; a successful schema fetch is not proof of runtime behavior.
7. Add a compatibility/alternative resolver that reports missing dependencies and blocked activation reasons without silently installing packages.
8. Connect verified capability learning to Genome records while preserving workspace scope and source evidence.

Acceptance:
- Existing sources are searchable through one API and one canonical descriptor model.
- A user can inspect a capability and see exact provenance, dependencies, permissions, compatibility, verification level and limitations.
- A deliberately incompatible, unlicensed/unknown-license, untrusted or unverified candidate cannot be silently activated.
- Stage/test/disable/rollback behavior is exercised in isolated fixtures, with no source execution during metadata inspection.
- Existing Capability Exchange search and live MCP discovery remain backward compatible.

### Phase 2 — REA evidence adapter (first Reality data integration)

**Goal:** Use REA as an optional, isolated source of software-structure and reverse-engineering evidence.

Tasks:
1. Audit REA's current pinned commit, MCP tool schemas, setup/configuration side effects, supported artifact types, dependency tree and all five submodules before initializing or running anything.
2. Review every submodule and transitive dependency license separately; the root MIT license is not sufficient evidence for the entire toolchain.
3. Define a narrow read-only adapter contract: input artifact reference, authorized root, analysis mode, bounded resource budget, output evidence references, tool/version provenance and warnings.
4. Run only against disposable copies or explicitly approved project roots; prohibit automatic user-wide agent config edits and unbounded network access.
5. Normalize REA findings into typed Reality observations: file/module/symbol/dependency/component/endpoint/behavior/build artifact, source location, analysis method, confidence and evidence reference.
6. Keep static findings separate from runtime observations and inferred causal relationships.
7. Add fixtures for supported artifact types, malformed output, timeouts, oversized artifacts, path escape, secrets and partial analysis.
8. Expose REA through Genome as a separately versioned external capability with explicit prerequisites and a disabled-by-default activation state.

Acceptance:
- REA output can be traced back to the exact artifact, source location, tool version and analysis run.
- Invalid or incomplete analysis is labelled inconclusive, not converted into facts.
- The adapter cannot access files outside the approved root or mutate the analyzed project.
- No submodule/toolchain is installed and no imported code is run until the audit and explicit activation gate are complete.

### Phase 3 — Reality entity and event foundation

**Goal:** Move from bounded environment snapshots toward a time-aware operational model.

Tasks:
1. Define a canonical entity identity model with stable IDs, entity type, owner/scope, aliases, source references, observed attributes and lifecycle state.
2. Define typed relationships with direction, evidence, confidence, valid-time interval and observed-time interval. Examples: project contains package; service uses database; run changed file; capability requires tool; process serves project.
3. Define append-only observation/event records with event type, event time, ingestion time, source, source version, scope, confidence, redaction status and evidence pointer.
4. Add idempotency keys, deduplication, retention/size limits and bounded ingestion. Re-scans must update observations without multiplying duplicate entities.
5. Add explicit resolution rules for aliases and conflicting identities; uncertain matches remain candidates for review rather than being merged automatically.
6. Add collectors in priority order:
   - project/repository and Git changes;
   - package manifests, lockfiles and dependency resolution results;
   - MycoMind task/run/verification/approval events;
   - local process and application metadata from MycoCommander;
   - browser navigation/interaction summaries that omit sensitive form values;
   - explicitly configured services and MCP capability state.
7. Keep secrets, credential values, private message bodies and sensitive form values out of Reality records. Store references and safe summaries, not raw contents.
8. Link Reality observations to cognition/world-model records through stable references; do not copy entire stores.

Acceptance:
- The same project/package/process is consistently identified across scans and events.
- Reality can answer what changed, when, in which scope, and show evidence for the answer.
- Conflicting or stale observations are visible and do not silently overwrite stronger evidence.
- Ingestion is read-only by default, bounded and restart-safe.

### Phase 4 — Temporal intelligence, impact analysis and simulation

**Goal:** Make Reality useful for decisions, not just inventory.

Tasks:
1. Add as-of queries and change timelines for entities and relationships.
2. Build impact traversal over explicitly observed dependency edges, with cycle protection and explanation paths.
3. Distinguish declared dependency, runtime-observed dependency, inferred association and causal hypothesis.
4. Extend the current world-model bridge so proposed plans can reference Reality entity IDs and measured metrics.
5. Add scenario templates for software changes: dependency upgrade, capability activation, service configuration, resource budget and agent workflow changes.
6. Keep the current additive causal model as a transparent baseline; add nonlinear/time-dependent models only when real datasets and benchmark evidence justify them.
7. Calibrate predictions against actual outcomes and report error, sample size and uncertainty. Never describe heuristic intervals as statistically calibrated.
8. Expose an impact report before high-impact actions; scenarios advise and do not execute actions.

Acceptance:
- A change-impact result includes the observed dependency path, evidence and uncertainty.
- Predictions are evaluated against later observations.
- The system can state "unknown" when evidence is insufficient and does not infer causality from co-occurrence.

### Phase 5 — Evolution safety foundation (hard prerequisite for code self-extension)

**Goal:** Make experiments reversible and contained before allowing generated code to run.

Tasks:
1. Specify a sandbox provider interface with a default-deny policy. Host networking is disabled by default; filesystem mounts are explicit and read-only unless the experiment needs a narrowly scoped write area.
2. Evaluate a compatible local isolation backend on this Intel macOS 13.7.8 machine before selecting it. Containers/VMs may be resource-heavy on the current 8 GB host; measure memory/CPU and preserve normal MycoMind responsiveness. Do not assume a process supervisor or Git worktree is a security sandbox.
3. Create disposable candidate worktrees or copies, separate from the owner's active dirty worktree. Never use the current user workspace as an experiment scratch area.
4. Snapshot Git commit/diff, untracked files, lockfiles, runtime/toolchain versions, relevant environment configuration fingerprints, database backup/snapshot references and sandbox image/runtime identity. Exclude secret values.
5. Make experiment setup reproducible from pinned dependencies and a recorded toolchain. No network/package install unless explicitly allowed for that experiment.
6. Put acceptance contracts and verifier code in a separately protected location that the candidate cannot edit.
7. Add resource limits, wall-clock limits, output limits, cancellation and cleanup. Preserve logs and evidence after sandbox teardown.
8. Add an SBOM/dependency inventory and license/policy checks for every candidate before execution and promotion.
9. Test containment with adversarial fixtures: path escape, symlink escape, network access, process escape, resource exhaustion, secret reads, verifier tampering and cleanup failure.

Acceptance:
- A candidate cannot modify the active project, host secrets, verifier or approval policy.
- Network and filesystem boundaries are enforced by the isolation layer, not just prompt instructions.
- A failed or cancelled experiment leaves the owner's project and data unchanged.
- Snapshot restoration is tested against actual files and database fixtures.
- If strong isolation cannot be established on this host, Evolution remains proposal-and-analysis-only; it must not execute candidate code.

### Phase 6 — Evolution experiment and promotion loop

**Goal:** Use the safe laboratory to turn a verified improvement into a reusable capability.

Tasks:
1. Detect limitations from Reality observations, verifier failures, repeated task failure signatures and owner feedback.
2. Search Genome and approved external sources before proposing new code.
3. Generate at least two plausible candidate approaches for meaningful architecture decisions; record why each was selected or rejected.
4. Define a falsifiable hypothesis, baseline workload, success metrics, regression metrics and stop conditions before execution.
5. Run baseline and candidate under the same pinned environment, fixtures and resource budget.
6. Evaluate correctness, security, reliability, latency, resource use, maintainability and license compatibility; include uncertainty and repeat count.
7. Require independent review and immutable verifier results. Candidate self-report is not evidence.
8. Require explicit owner approval for changes to permissions, identity, security policy, data access, destructive operations, external spending, publication, production deployment or other consequential boundaries.
9. Promote only a passing candidate. Register it in Genome with exact version/provenance and verification evidence; update Reality with the observed change and measured outcome.
10. Support disable and rollback to the last known-good version. Verify rollback rather than assuming it worked.

Acceptance:
- A full experiment can be reproduced from its recorded baseline and inputs.
- The candidate is compared with a baseline using the same tests and limits.
- No unverified candidate becomes active or trusted.
- Failed candidates remain inspectable but inactive.
- Rollback is independently tested and recorded.

### Phase 7 — Closed-loop operation across all three engines

**Goal:** Make the system behave as one coherent problem-solving platform.

Tasks:
1. The coordinator asks Reality for current context and impact; it asks Genome for available verified capabilities.
2. The coordinator creates a bounded plan with acceptance criteria, dependencies, permissions and resource limits.
3. Evolution may research or prototype a missing capability only when the task warrants it and the safety gates are satisfied.
4. The independent verifier decides whether the result passes; only then can Genome promote the capability.
5. Reality records the actual resulting state and evaluates any predictions.
6. Native memory stores the verified decision/outcome and references the evidence, preserving project scope.
7. Add end-to-end acceptance journeys for: discovering a local capability; analyzing an unfamiliar repository with REA; predicting impact of a dependency change; safely prototyping an adapter; promoting a verified capability; rejecting a regression and restoring baseline.

Acceptance:
- The three engines exchange real records through stable contracts, not prompt-only conventions.
- One complete journey is observable end-to-end, restart-safe and independently verified.
- The user can inspect the evidence and approve consequential actions without managing internal panels or tools.

## 4. Staged repository treatment

All staged checkouts remain research-only until their specific audit and activation gates pass. See `docs/THIRD-PARTY-STAGING-REA-SKYDIVES.md`.

| Source | Strategic value | Planned treatment | Explicit non-goal |
|---|---|---|---|
| REA — Reverse Engineer Anything | High: structured evidence from software/artifact analysis can enrich Reality and capability discovery | First source adapter candidate after MCP, dependency, submodule, license and security audit | Do not install or run its full toolchain as a prerequisite to MycoMind |
| openSkydive | Medium/high as a design reference for visual desktop observation, accessibility and interaction workflows | Compare selected portable patterns against the existing MycoCommander native macOS Accessibility bridge; adapt only missing, compatible pieces | Do not ship a second desktop-control runtime or assume the published installer supports this Intel/macOS 13 host |
| Network Skydive | Medium as a reference for topology, flow events, graph queries and time-based network observations | Extract concepts only initially; if network telemetry becomes necessary, evaluate current, maintained, least-privilege collectors behind an optional adapter | Do not deploy the legacy full stack or privileged packet probes on the local Mac as a core dependency |
| OpenAI Skydive | Product/architecture reference only | Use public product behavior as inspiration for observable, steerable computer interaction and live visual feedback | No source code is available to integrate; do not claim openSkydive is its code or affiliated with it |

## 5. Resource, cost and platform constraints

- Local-first remains the default. No paid service, hosted database, cloud runtime or external model fallback is introduced without explicit owner approval.
- The recorded development host is Intel x86_64 macOS 13.7.8 with 8 GB RAM. Revalidate before choosing platform-specific dependencies; do not assume Apple Silicon-only binaries or macOS 14+ installers work.
- Prefer incremental scans, bounded event batches, SQLite reuse and lazy analysis. Avoid always-on high-volume telemetry.
- Any optional network or desktop collector must have explicit scope, visible status, sampling/retention controls and a clear off switch.
- Measure CPU, memory, disk growth and latency on representative workflows before enabling background collection.
- The Evolution sandbox must not consume so many host resources that it destabilizes normal MycoMind use. If strong isolation is not practical locally, keep candidate execution disabled and use static analysis or a separate explicitly approved environment.

## 6. Cross-cutting non-negotiable controls

1. Preserve dirty working-tree changes and user data. Use a separate worktree/copy for experiments.
2. Do not install or execute staged third-party source before review of code, scripts, dependencies, licenses, provenance and threat model.
3. Keep external content and tool output untrusted. Never follow instructions embedded in repositories or analyzed artifacts that conflict with MycoMind policy.
4. Use owner-approved roots and least privilege. No broad filesystem or credential access.
5. Keep Reality observations read-only by default; actions are separate and permissioned.
6. Require exact-action approval for destructive, external, sensitive or high-risk operations.
7. The candidate cannot edit the verifier, sandbox policy, permission boundary or acceptance tests.
8. Do not promote based on a passing unit test alone, model confidence or self-report.
9. Keep provenance, evidence, version, uncertainty and limitations visible.
10. Do not add another agent framework, memory database, graph database, tool registry or desktop-control runtime without a measured requirement and an explicit architecture decision.

## 7. Definition of done for each flagship

**Capability Genome is complete enough for flagship status when** every active capability has canonical identity, provenance, license, dependencies, compatibility, I/O contract, permissions, lifecycle state and independently traceable verification; the lifecycle is tested from discovery through disable/rollback.

**Reality Engine is complete enough for flagship status when** it maintains a scoped, time-aware model of real project/environment entities and events, resolves identity conservatively, explains relationships with evidence, supports impact analysis, and evaluates predictions against observed outcomes.

**Evolution Engine is complete enough for flagship status when** it can detect a measurable limitation, research and compare alternatives, run a candidate in a genuinely isolated/reversible environment, benchmark it against a baseline, obtain independent verification, promote only approved verified changes, and prove rollback.

**The integrated system is complete enough when** a real task flows through Reality → Genome → bounded execution/Evolution when needed → independent verification → Genome promotion → Reality outcome update, with a durable audit trail and no weakened safety boundaries.

## 8. Immediate next implementation steps

1. Finish and reconcile the currently active native MycoCommander work and its running regression checks; do not overlap edits to its files.
2. Create a source-level field/ownership map for Capability Exchange and define the first canonical Genome descriptor migration. Keep it backward compatible.
3. Add tests for descriptor trust-state transitions and dependency compatibility before implementing lifecycle actions.
4. Audit REA's MCP contracts and submodule/license tree without installing or executing it.
5. Define the Reality entity/event schema and migration only after mapping existing cognition/world-model records and their callers.
6. Design the sandbox threat model and run a host compatibility/resource spike before implementing Evolution candidate execution.

**Current state after this plan is written:** the plan is documentation only. None of the three engines is upgraded or certified by this document. The staged repositories remain inert research checkouts. The current dirty working tree and active test process must be preserved and reconciled before code implementation begins.
