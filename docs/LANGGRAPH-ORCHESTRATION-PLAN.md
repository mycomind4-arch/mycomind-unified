# LangGraph orchestration integration

## Decision

Adopt LangGraph.js as MycoMind's workflow runtime, not as a replacement application framework. Do not migrate the existing provider, MCP, memory, approval, project, or specialist systems into LangChain abstractions unless a concrete gap justifies it.

Pinned dependency ranges:
- `@langchain/langgraph`
- `@langchain/langgraph-checkpoint-sqlite`

The SQLite checkpointer uses the existing MycoMind database file. It stores short-lived execution state; it is not the native long-term memory system.

## Existing systems retained

- Project/agent/conversation ownership and project-scoped context.
- Provider router, provider failover, provider session continuity and task budgets.
- Agent-team bridge and specialist profiles.
- MCP gateway and existing tool permission policy.
- Approval manager and approval store.
- Durable task handoffs, project memory and agent memory.
- Agent run metrics and optional Langfuse export.

## Initial integration — 2026-12-27

Implemented:
- `apps/server/src/agent-workflow.ts`: shared StateGraph for conversation-agent preparation, provider execution, response checking and one bounded recovery pass.
- SQLite checkpointer persists graph state under the existing agent run ID, with synchronous durability.
- Chat agent delegates its existing provider execution pass to this graph. The graph's preparation node now performs the existing task-specific specialist selection and enriches the coordinated prompt before execution. Provider selection, streaming events, specialist activity, approvals and tool calls remain owned by existing MycoMind services.
- Recovery preserves the existing `agent.recovery` activity event and recovery instruction.
- Tests cover normal execution, checkpoint persistence after closing/reopening the SQLite connection, one recovery pass, failure after the bounded retry, and run-thread isolation.

Verified in the initial slice:
- Workflow tests: 4/4 passed.
- Root TypeScript typecheck passed.
- Combined workflow, chat-routing and specialist-team regression: 25/25 passed after restoring the legacy `agent.recovery` activity event. Root TypeScript typecheck and `git diff --check` passed after moving specialist planning into the graph preparation node.

## Important boundaries

- The current response-check node confirms a non-empty final response; it does not independently verify that requested code, files or external actions are correct.
- Existing server-restart recovery still uses MycoMind's task-handoff recovery path. It has not yet been changed to resume a paused LangGraph thread.
- Do not automatically replay an interrupted provider-execution node until side-effect idempotency and interrupted-node reconciliation are implemented. A node may have performed file or external actions before a process crash.
- Human approval is not yet represented as a LangGraph interrupt. The existing approval manager remains authoritative.
- Graph stages are persisted but are not yet exposed as a dedicated UI timeline.
- Checkpoint retention/pruning, execution replay controls, graph versioning and migration compatibility remain to be implemented.

## Next implementation sequence

1. Close chat/provider routing regression tests and verify the live server starts with the graph module.
2. Add a durable node-effect ledger and idempotency keys around provider execution and consequential tools.
3. Integrate approval requests with graph interrupts, resuming only after the existing approval manager records an owner decision.
4. Connect restart recovery to the original graph thread, with safe reconciliation for a node interrupted mid-side-effect.
5. Move task classification and specialist planning into graph nodes; add bounded parallel branches and deterministic merge/verification.
6. Add stage streaming, run inspection, replay/debug controls and retention policy.
7. Convert Book Studio/MCDF, research, media and MycoCommander tasks into reusable specialist subgraphs.

## Operating constraints

- Local project remains the active workspace.
- Preserve uncommitted changes and avoid unrelated dependency upgrades.
- No paid service is required; no LangSmith account is required.
- No deployment, commit, push, reset, merge or deletion is implied by this integration.


## Additional verification — 2026-12-27

- Production build: `npm run build` passed (component packages, root typecheck and Vite production build; 4,232 modules). Existing Book Studio/PDF chunks still trigger the >500 kB advisory.
- Production dependency audit: `npm audit --omit=dev --audit-level=high` found 0 vulnerabilities.
- Full root regression: 80 test files, 413/417 tests passed. Four failing files were backup-manager (project record count), plugin-manager (conversation-scope assertion), agent-config (built-in enabled-state assertion), and local-process-manager (supervisor identity/timing). None were in the LangGraph workflow or chat-routing test files. The first three have appeared in earlier repository regression runs; the local-process-manager suite also had a different supervisor identity failure when rerun alone (15/16 passed), so it remains an independent native-process reliability issue.
- No unrelated failing test assertions were changed. No commit, push or deployment was performed.


## Approval and effect safety foundation

- Added `agent-effect-ledger.ts`: atomic SQLite claims, exact argument fingerprints, cached completed results, and fail-closed handling of started or uncertain effects.
- Added `agent-approval-gate.ts`: a resumable LangGraph interrupt that reads the existing approval store on resume. A resume payload cannot itself grant approval.
- Focused tests: 4/4 passed across the two modules. These are foundations, not yet connected to the live chat tool execution path.
- Next: connect the gate to the existing approval lifecycle, bind ledger keys to stable action identities, and reconcile uncertain effects before enabling restart replay. Do not automatically retry started actions.
