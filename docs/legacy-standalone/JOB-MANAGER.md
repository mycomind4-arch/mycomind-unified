# MycoMind Persistent Job Manager

## What it provides
- SQLite-backed job records linked to a project and original prompt.
- Append-only job event history for starts, activity, checkpoints, controls, completion and failure.
- Saved progress, last checkpoint, timestamps and error details.
- Pause, resume and cancel requests exposed through the local API and Jobs inspector tab.
- Startup recovery marks formerly active jobs as `interrupted` instead of falsely showing them as running.

## API
- `GET /api/jobs?project_id=<id>` — list recent jobs (all projects if omitted).
- `GET /api/jobs/<job_id>` — job plus event history.
- `POST /api/jobs/<job_id>/pause`
- `POST /api/jobs/<job_id>/resume`
- `POST /api/jobs/<job_id>/cancel`

## Runtime behavior and limits
The current build request creates a job before Codex starts and updates its events as the coordinator streams output. Pause is cooperative: the Codex process holds at the next event boundary, so it is not an OS-level suspend. Cancel terminates the Codex child process. A process or MycoMind restart cannot safely resume a live Codex process; startup records the job as interrupted and preserves its prompt and last checkpoint for review. Retrying an interrupted task is a future enhancement.

Progress percentages are coarse phase indicators, not a precise estimate of work remaining. Native Codex specialists still share the coordinator's model, tools and permissions. Job records do not create independent security boundaries.

## Safety
MycoMind remains loopback-only. The manager does not automatically approve external actions, publish projects, or deploy anything.
