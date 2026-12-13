# MycoMind unified build status

## M0 — local foundation: passed

- TypeScript workspace: React 19 + Vite UI, Hono API, SQLite + Drizzle schema.
- UI: `http://127.0.0.1:5174`; API: `http://127.0.0.1:4326`, loopback only.
- Project creation copies the local React/Vite starter and creates an initial Git commit.
- The original root-level Python backend and React frontend have been preserved as reference material; they are not part of the active TypeScript runtime.
- Production build and initial API tests passed.
- `npm audit`: 0 vulnerabilities at the last check.

## M1 — real run path: implemented; live Codex test blocked

- Added the official `@openai/codex-sdk` TypeScript package (0.174.0).
- Added a real adapter using streamed Codex thread events, resumable project threads and an abort signal.
- Codex runs are restricted to workspace-write, use on-request approvals, and have network access disabled.
- Added a deterministic fake adapter. It makes no model calls, executes no commands and changes no project files.
- Added run creation, run status, event replay over SSE, persistent SQLite events and cancellation endpoints.
- Connected the UI composer to the run API. It displays streamed messages, command activity and file changes, with a subtle Codex/Fake Test mode switch and cancel control.
- Fake pipeline end-to-end smoke test passed: project creation, run creation, event replay and terminal `unverified` state.
- Cancellation smoke test passed: cancel request accepted, terminal `cancelled` state and persisted cancellation event.
- Fake adapter unit tests cover deterministic event delivery and abort handling.

The real Codex adapter is wired to the official SDK but has not completed a live model-backed run. The last live attempt reported an account usage limit. A later CLI check confirmed that the global Codex CLI is signed in, but login status does not establish whether model usage is currently available. A fake run is never represented as a real build. Real agent completion remains unverified until the M3 verifier passes; M4 now invokes that verifier automatically after a real Codex run.

## M2 — local preview manager: implemented and smoke-tested

- Added project-scoped start, status, stop and preview-event endpoints.
- Allocates loopback-only ports from 5180–5280; refuses project paths outside the workspace and projects without a dev script.
- Installs a project's declared npm dependencies when its node_modules directory is absent; uses --no-audit --no-fund and no paid services.
- Launches the dev server bound to 127.0.0.1 with a strict allocated port.
- Polls the local HTTP endpoint and reports ready only after an HTTP success response.
- Streams status and bounded logs to the project UI; embeds the running preview and offers open/stop controls.
- Stop aborts an in-progress dependency install or terminates the preview process group; API shutdown also stops tracked previews.
- End-to-end smoke test passed: create project, install dependencies, launch Vite on port 5180, receive HTTP 200, stop server, remove test project.
- Preview is a development server, not a production deployment.

## M3 — independent verifier: implemented and end-to-end smoke-tested

- Added a project-owned verification endpoint and persistent SQLite verification history.
- Checks the project manifest, installs dependencies using npm ci when a lockfile exists (otherwise npm install), runs configured typecheck and test scripts, and requires a production build.
- Starts the project through the local preview manager, verifies a successful HTTP response, then launches Playwright against the locally installed Chrome browser.
- Browser smoke test confirms navigation, non-empty rendered body text and no uncaught page errors.
- The project UI displays the latest verification status and each gate's result; skipped optional scripts are visible and not silently reported as passing.
- The preview is stopped after verification, including failed runs.
- End-to-end smoke test passed on a freshly created project: npm ci, typecheck, 2 starter tests, production build, Vite startup, HTTP 200 and Chrome browser smoke test. Final result: `verified`.
- Temporary smoke projects and their database records were removed after testing.
- Root `npm audit`: 0 vulnerabilities.

## M4 — bounded self-repair: implemented; live Codex repair remains untested

- A real Codex run now automatically invokes the independent M3 verifier after the agent finishes.
- If verification fails, MycoMind sends the failed check names, summaries and bounded output tails to the same resumable Codex thread.
- Repair prompts explicitly prohibit weakening or bypassing tests/verifier checks and ask for the underlying defect to be fixed.
- Maximum of three repair attempts; stop immediately when the same normalized failure signature repeats.
- Every verification result and repair attempt is persisted in the run event stream; the existing UI shows verification outcomes and repair activity.
- A run becomes `verified` only after the independent verifier passes. Exhausted/repeated failures become `failed`; fake adapter runs remain `unverified` and never invoke repairs.
- Deterministic tests cover evidence inclusion, successful repair, repeated-failure stop and the three-attempt cap.
- Live Codex repair has not been exercised because the local Codex usage limit was previously reported; the orchestration is verified with deterministic tests only.

## M5 — Git checkpoints, change review and rollback: implemented and tested

- Every real Codex run creates a pre-run Git checkpoint before the agent can edit project files; fake pipeline runs do not create misleading agent checkpoints.
- Existing uncommitted work is included in the pre-run snapshot, while sensitive-looking files are blocked or excluded from the local Git index. Local Git exclusions cover environment files, credentials/secrets, private keys, dependency folders, build output and coverage output.
- After the build/repair/verification path ends, MycoMind commits the run's resulting project changes and stores the pre/post refs on the run record.
- Project UI shows changed file names/statuses and exposes Roll back run only when HEAD still matches the run commit and the working tree is clean.
- Rollback restores the exact pre-run commit. It refuses to reset if newer commits or uncommitted edits are present.
- Tests passed for change capture and rollback, secret/dependency exclusion, and refusal to overwrite newer uncommitted user work.
- M5 validation: TypeScript typecheck passed; 15 tests passed; production web build passed; `git diff --check` passed; API and UI both returned HTTP 200.
- Live Codex execution is still untested due the previously reported local Codex usage limit; Git checkpoint behavior is validated with isolated temporary repositories.

- M7: deterministic milestone suite and decision on additional runtimes/integrations.

## M6 — import, source editing and live preview: implemented and tested

- Added Import project. It copies an existing local folder into the MycoMind workspace, preserves an existing .git directory/history, and initializes a Git snapshot when the source has no repository.
- Import skips bulky generated folders such as node_modules, framework caches, build output and coverage. The original source folder is not modified.
- Added a project file browser and in-app text editor with save, create and delete actions. It lists source/configuration files, skips Git internals, dependencies, build output and environment/credential files, and refuses path traversal or symlink escapes.
- Text editing is limited to regular text files up to 1 MB; binary files and protected secret files are not opened in the editor.
- Preview supports projects with npm dev or start scripts, plus static projects with a root index.html using the workspace Vite runtime. The preview stays loopback-only and appears in the embedded project preview.
- Import/editor API test passed, including source copy, file listing, read/save/create, secret hiding, path traversal rejection and static HTML preview startup/stop.
- Existing imported projects are ordinary project folders in the workspace and use the existing agent, verifier, Git checkpoint and rollback paths.
- Preview support is web-focused. Native desktop/CLI and non-Node server runtimes can be imported and text-edited, but need a dedicated runtime adapter before they can run inside the browser preview.

## Current boundaries

- Local-only, single-user, no cloud accounts, telemetry or paid provider fallback.
- One agent and one thread per project. No agent swarm or self-modification.
- GhostDesk remains deferred; use ordinary local workspace tools first.
- No run is labelled verified based only on agent self-report or process exit.


## M7 pilot and Codex environment update — 2026-12-12

### Confirmed fixes

- Generated React/Vite template: repaired the template lockfile so a clean `npm ci` resolves all three local component packages (MycoMind UI, Legal Evidence, Newsletter). A clean install passed in an isolated generated pilot project, installing 90 packages.
- Codex SDK: updated the unified project from `@openai/codex-sdk` 0.174.0 to 0.177.3, which also updates its embedded platform Codex CLI to 0.177.3. The global Codex installation and `~/.codex/config.toml` were not changed.
- Model selection: added optional `MYCOMIND_CODEX_MODEL` support to the unified agent adapter. It is blank by default; the isolated pilot used `gpt-6-luna`, which was present in the CLI's effective model catalog.
- Skills catalog: the unified app now passes `skills.max_context_tokens=10000` to its Codex subprocess only. This avoids changing the user-wide skills configuration.
- Thread identity: new agent threads use `mycomind-unified` as their source identifier.

### M7 live pilot outcome

The isolated API/database/project workspace was created under `/tmp/mycomind-unified-m7-pilot`; generated project files and test data did not touch the user's normal projects or protected original installation.

- First attempt: blocked by stale Codex model metadata for `gpt-6-astra` before generation.
- Second attempt: blocked by an empty session metadata file referenced by the isolated test project's stored thread ID. That one test-project DB field was cleared so a fresh thread could be created; no global session files were edited.
- Third attempt: surfaced the skill-catalog budget warning. The app was updated to use the supported 10,000-token metadata budget.
- Fourth attempt with the updated SDK, `gpt-6-luna`, and expanded skills budget: Codex reported that the account's current usage limit had been reached. No task code was generated and the independent verifier did not run.
- Follow-up M7-01 attempt on 2026-12-11 (Pacific time): started the unified API on isolated port 4396 with a temporary SQLite database and `/tmp/mycomind-unified-m7-round1/projects`. The API accepted a fresh responsive-landing-page run, secured its pre-run Git checkpoint, then Codex returned the same usage-limit response and provider-reported retry time of December 31, 2026 at 2:28 PM (timezone not specified). The run ended `failed` due to provider quota, created no project file changes, and did not invoke the verifier. This is a blocked benchmark attempt, not an app-quality failure. The temporary API listener was stopped.

**M7 remains pending.** These pilot attempts are not benchmark results and cannot be counted as generated-app successes or failures. The five-app / three-consecutive-run acceptance target remains unchanged. Do not implement the GitHub clone/import parity feature until M7 can be exercised with a live model-backed build.

### Post-update checks

After the SDK, model-selection, and skills-budget changes, the full local validation sequence passed:
- TypeScript typecheck passed.
- Application tests: 8 files, 25 tests passed.
- Component tests: 9 files, 62 tests passed.
- Production build: passed; Vite transformed 1,582 modules.

These checks validate the platform source and dependency update, not a model-generated project. Re-run the full sequence after any further implementation changes.
