# MycoMind XX1 implementation plan

## M0 — local foundation
- TypeScript workspace, Hono API, Vite/React UI, SQLite/Drizzle schema.
- Black borderless workspace and collapsible text-first navigation.
- Project creation copies the vendored starter and creates an initial Git commit.
- Exit test: create a project from the UI, verify folder, database row and Git commit.

## M1 — real run path
- Codex SDK adapter plus deterministic fake adapter.
- One run endpoint, one event mapper, SQLite event persistence and replayable SSE.
- Cancel a run and kill the child process promptly.
- Fake adapter proves pipeline contracts without consuming model quota; fake runs never count as real builds.

## M2 — preview (implemented)
- Local dev-server manager, allocated port range, health polling, log stream and process-tree cleanup.
- Project UI includes embedded preview, open-in-browser and stop controls.
- Smoke test passed: npm install, Vite launch, HTTP 200 and clean stop.

## M3 — independent verifier (implemented; live smoke test pending)
- Project-owned verifier validates package.json, installs dependencies when needed, runs configured typecheck/test scripts, requires a production build, starts the app, checks HTTP, and uses Playwright with installed Chrome to check rendered content and uncaught browser errors.
- Verification results persist in SQLite and appear in the project view.
- Verified is only assigned when every executed required gate passes; optional scripts are explicitly shown as skipped.
- Preview process is stopped after verification.
- Browser uses the locally installed Chrome channel; no separate browser download is required.

## M4 — bounded fix loop (implemented; live Codex repair pending)
- After a real Codex build, run the independent verifier automatically.
- Feed failed check names, summaries and bounded output tails to the same agent thread.
- Maximum three repair attempts; stop when the normalized failure signature repeats.
- Persist repair/verification events; only a passing independent verifier yields `verified`.
- Fake adapter stays pipeline-only and never invokes repair.

## M5 — checkpoints and rollback (implemented)
- Pre-run Git snapshot for every real Codex run; exclude local secrets and generated dependencies/build output.
- Post-run commit, changed-file view, and rollback to the pre-run commit.
- Rollback is guarded: refuse when HEAD moved or the working tree is dirty.
- Isolated repository tests cover successful rollback, secret exclusions and protection of later user edits.

## M6 — import and edit existing projects (implemented)
- Import a local folder into the workspace while preserving its Git history and source structure.
- Browse, read, edit, save, create and delete text files in the project.
- Preview npm dev/start projects and static HTML projects inside the embedded local preview.
- Protect secrets, Git internals, generated dependencies/build output and paths outside the project.

## M7 — milestone suite
Five deterministic prompts: to-do list, Pomodoro timer, Markdown notes, expense tracker, unit converter. Require at least 4/5 verified on three consecutive runs and zero false positives.

## Deferred until M6
OpenCode adapter, MCPM-managed integrations, voice, multi-agent delegation, remote access, deployment, GhostDesk and self-modification.