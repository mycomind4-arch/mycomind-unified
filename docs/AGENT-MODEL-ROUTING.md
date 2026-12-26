# MycoMind Agent Model Routing

MycoMind uses task classification and owner-configured model aliases. It does not guess provider prices or invent model IDs.

## Optional environment configuration

| Variable | Purpose | Precedence |
|---|---|---|
| `MYCOMIND_AGENT_MODEL` | Default coordinator model when no active profile overrides it | Explicit coordinator default |
| `MYCOMIND_ECONOMICAL_MODEL` | Owner-selected economical model for simple coordinator tasks and routine specialist work | Used when no explicit profile/subagent override applies |
| `MYCOMIND_QUALITY_MODEL` | Owner-selected higher-capability model for deep research and deep-research specialists | Used for deep-research when no explicit override applies |
| `MYCOMIND_SUBAGENT_MODEL` | Explicit specialist model override | Wins over economical/quality aliases |

An active sidebar agent profile's `defaultModel` is explicit and takes precedence over automatic coordinator tiers. Without an explicit model or a configured tier alias, MycoMind retains the existing default model (`gpt-6-luna`). No external pricing lookup or model substitution is performed.

## Task policy

- `simple`: low reasoning, no specialists; uses `MYCOMIND_ECONOMICAL_MODEL` when configured and no explicit coordinator model is set.
- `research`: medium reasoning, bounded specialist budget.
- `implementation`: medium reasoning, bounded specialist budget.
- `review`: medium reasoning, bounded specialist budget.
- `deep-research`: high reasoning, larger but capped specialist/concurrency/time budgets; uses `MYCOMIND_QUALITY_MODEL` when configured and no explicit coordinator model is set.

Specialists use `MYCOMIND_SUBAGENT_MODEL` when set. Otherwise, deep-research specialists use the quality alias, and routine specialists use the economical alias. The provider's existing default is the fallback.

## Delegation and failover

- The Python roster/planner now prepares a task-specific workstream plan for every non-trivial provider run.
- Codex runs may materialize owner-defined project-local specialist profiles and use Codex's native subagent runtime.
- Other providers receive the same workstream plan without Codex file materialization. They may delegate only if their actual runtime supports it; otherwise they execute the plan sequentially and must not claim specialists were spawned.
- Provider failover handles quota, authentication and transient network/timeout/5xx failures. Transient failures receive a 45-second cooldown. If a provider may already have changed project files, MycoMind stops rather than risking conflicting duplicate edits.

The model tier aliases are optional and owner-controlled. Configure only model IDs that the selected provider actually supports.
