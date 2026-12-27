# Project-level multi-agent behavior

## Core model

- **Project** is the shared container: workspace path, files, project-scoped durable memory, environment inventory, world model, research, and artifacts.
- **Agent** is a persistent role and identity: system mandate, provider/model preferences, limits, private durable memory, and performance history.
- **Conversation** belongs to exactly one project and one agent. Its message history and provider session remain separate from other agents' conversations.
- **Run** is one execution inside a conversation. It may coordinate zero or more ephemeral provider-native specialists.

The sidebar is project-filtered: changing the selected project changes the conversation lists shown under each agent. Creating a conversation from an agent always uses the currently selected project.

## Delegation behavior

MyCoMind is the primary coordinator. For substantial tasks, the task planner identifies independent workstreams and selects enabled specialist profiles within the coordinator's configured assignment and concurrency budgets.

Selected specialist profiles are supplied to the active provider in one of two ways:

- Codex: MyCoMind-managed project-local `.codex/agents/mycomind-profile-<id>.toml` definitions.
- Other providers: provider-neutral specialist mandates and objectives in the coordinated prompt. The provider must confirm actual specialist execution; planning alone is never reported as a spawned agent.

MoneyMind is a persistent built-in business specialist. It is eligible for business/revenue/acquisition workstreams, but not general tasks. MyCoMind itself is never selected as its own specialist.

## Shared and private context

The coordinator and selected specialists receive the active project's shared context. Specialist guidance also includes that specialist's own durable agent memory when available. The active conversation and coordinator retain their own history and private memory. Project checkpoints are shared at project scope; agent checkpoints remain agent-scoped.

## Safety and execution boundaries

- Specialist assignments and concurrency are bounded by the active agent profile and task planner.
- A specialist inherits the coordinator's runtime permissions and approval gates; a role profile is not a separate security sandbox.
- Each file/workstream should have one writer at a time. Independent verification should be read-only.
- Specialists cannot bypass owner approval for spending, publishing, sending, deployment, destructive operations, or other consequential actions.
- Provider-native delegated workers are run-scoped. Their activity is tracked against the parent run; they are not automatically promoted into separate sidebar conversations.
- If a provider cannot actually delegate, MyCoMind executes the workstreams itself or sequentially and must not claim a specialist was spawned.

## Verification

Focused regression coverage lives in:
- `apps/server/src/agent-team-bridge.test.ts`
- `apps/server/src/agents/chat-and-run-routing.test.ts`

The tests cover task-aware specialist selection, MoneyMind delegation/materialization, provider-neutral routing, project-scoped conversations, and recovery behavior.