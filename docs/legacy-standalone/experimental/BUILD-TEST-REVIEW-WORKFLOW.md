# MycoMind build / test / review workflow

Every Codex request receives a coordinator workflow contract. For non-trivial tasks it asks the coordinator to:

1. Plan outcomes and acceptance criteria with the Planner.
2. Inspect reusable packages with the Library Curator.
3. Implement with one designated writer.
4. Run project checks and, for UI work, inspect the real local preview using the isolated Playwright browser and Computer Operator.
5. Obtain an independent, read-only QA review.
6. Obtain an independent, read-only security review for meaningful changes.
7. Remediate valid findings with one writer.
8. Rerun affected checks and verify acceptance criteria.
9. Report which roles actually ran and which checks were actually completed.

## Live job phases

The coordinator emits standalone `MYCOMIND_PHASE: <phase>` progress markers. MycoMind strips these from the chat transcript and records the phase and coarse progress in the SQLite job record. The Jobs inspector displays the current stage and refreshes it automatically while the Jobs tab is open.

Recognized phases: planning, library discovery, implementation, browser/runtime QA, independent QA review, security review, remediation, final verification, complete.

Phase markers are agent-reported progress, not proof that a specialist was successfully invoked or that a check passed. The final report must distinguish actual results from skipped or unavailable work. A job reaching complete means the Codex turn ended and MycoMind finalized its job record; it is not a guarantee that all specialist stages ran.

## Roles and concurrency

The seven roles remain Planner, Researcher, Developer, QA Reviewer, Security Reviewer, Library Curator, and Computer Operator. Codex native subagents share the parent session's permissions, tools, and usage. The concurrency ceiling is adaptive per task, up to six specialists.

## Current verification boundary

- Workflow instructions and marker parsing are covered by automated tests.
- Job records persist the current phase and progress.
- The Jobs inspector displays the phase.
- A live run that actually spawns specialists and returns their results is still pending because the signed-in Codex CLI is currently reporting a usage limit. Do not treat the installed role files or the phase UI as evidence that delegation occurred.
