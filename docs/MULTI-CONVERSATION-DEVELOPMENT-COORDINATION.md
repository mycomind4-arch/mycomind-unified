# Multi-Conversation Development Coordination
**Status:** Active implementation specification  
**Owner:** MycoMind project owner  
**Target:** MyCoMind Unified

## 1. Outcome
The owner can run several ChatGPT conversations at the same time, each assigned a distinct MycoMind task. MycoMind maintains one durable coordination record and enforces workspace, branch, task, and file ownership boundaries. Every worker can recover its assignment after a long conversation, context reset, or new chat.

The system coordinates external ChatGPT conversations; it does not assume their private histories are automatically shared. Each conversation must register or receive a session identity and retrieve its task packet from MycoMind.

## 2. Existing architecture to extend
Reuse the existing project/conversation model, MycoMind coordinator, dynamic specialist roster, task planner, durable handoffs, project memory, approval gates, effect ledger, local filesystem/process services, Git checkpoints, verification manager, local SQLite database, and local-only Hono API.

Do not introduce a second agent framework, external hosted coordination service, paid dependency, mandatory Desktop Commander dependency, or separate permanent dashboard.

## 3. Core entities
### Development session
One independently operating conversation/worker, with a durable ID, project ID, human-readable worker label, originating conversation label/reference, branch, worktree path, status, heartbeat, timestamps, and metadata. Statuses: active, paused, completed, abandoned.

### Development task
A bounded objective with title, description, priority, acceptance criteria, status, assigned session, timestamps, and evidence/handoff. Statuses: queued, claimed, in_progress, review, blocked, completed, cancelled.

### File lease
A time-limited exclusive write claim for a project-relative path or directory. Leases are exclusive across overlapping paths (same path, parent, or child). A live lease cannot be stolen. Expired leases are reclaimable. Read-only review does not require a write lease.

### Worktree
An isolated Git worktree and branch for each worker once safely provisioned. The main working directory is never shared by concurrent writers. A worktree must be created from a recorded base commit/checkpoint, and must not silently omit owner changes from a dirty source tree.

## 4. Required workflow
1. Coordinator audits repository state, current branches, dirty files, active sessions, tasks, leases, and recent verification.
2. Coordinator decomposes work into independent tasks with explicit acceptance criteria and module/file ownership.
3. Each conversation registers as a session and receives a durable task packet: project objective, assigned task, allowed paths, forbidden paths, branch/worktree, dependencies, acceptance criteria, latest handoff, and relevant architecture instructions.
4. Each worker heartbeats, claims/updates its task, acquires leases before writes, and releases leases on completion. Leases expire after missed heartbeats.
5. Workers report changed paths, commits, tests, risks, blockers, and handoff notes. Self-report is not verification.
6. MycoMind checks overlap, branch ancestry, uncommitted changes, dependency ordering, and acceptance criteria.
7. Independent QA reviews changes read-only. MycoMind runs required tests against the integration candidate.
8. Only verified, conflict-free changes are eligible for integration. Merge/push/deploy continue to obey the existing explicit approval policy.

## 5. Isolation and concurrency rules
- Never let two workers write to the same shared working tree.
- Never allow overlapping active write leases, including parent/child directory overlap.
- One writer per file/module at a time; independent reviewers are read-only.
- Task ownership and file ownership are separate; a task can lease several paths.
- Workers cannot change another session's assignment, status, lease, or handoff.
- Session IDs are opaque identifiers, not authentication credentials. Keep API local-only and behind existing local-origin protections; add authenticated remote session access only through a separately reviewed MycoMind-native mechanism.
- A stale heartbeat expires leases; it does not delete work or abandon a session automatically.
- Secrets, environment files, Git internals, credentials, dependency/build output, and paths outside the project are not leaseable.
- No destructive cleanup, force-push, production deployment, or approval bypass.

## 6. Git and integration policy
- Each worker receives a dedicated branch and isolated worktree.
- Base commit and source-tree fingerprint are recorded at provisioning time.
- Do not create worker worktrees from a dirty tree until the dirty state is safely checkpointed and explicitly represented in the base. Do not silently drop or commit the owner's uncommitted changes.
- Workers commit only their own coherent changes when authorized by project policy.
- Integration uses a staging/integration branch, never direct concurrent writes to main.
- Before merge: inspect full diff, confirm lease/task ownership, check for stale base, run typecheck and relevant tests, run independent review, and record evidence.
- Conflicts return to the coordinator for resolution; never auto-resolve semantic conflicts.
- Main branch merge, remote push, and deployment follow existing owner approval rules.

## 7. Durable context and handoff
Every session/task stores the user objective, task-specific scope, confirmed/provisional decisions, paths owned and forbidden, dependencies/blockers, completed work and evidence, branch/worktree/base commit, tests and results, next action, and recovery instructions.

On a new conversation, MycoMind retrieves the active project's sessions/tasks/handoffs. The new conversation resumes the existing task when the owner requests continuation; it must not duplicate active work.

## 8. User experience
Conversation-first. The owner can ask MycoMind to split work into workstreams, assign tasks to conversations, show active work, pause a worker, release a lease, or review and integrate completed branches.

Expose compact status in project conversation context and the existing activity stream. Do not add a large dashboard or permanent side panel. Provide copyable session/task instructions for external ChatGPT conversations until native cross-conversation MCP handoff is available.

## 9. API and service contract
Local project-scoped operations: register/list/update/heartbeat sessions; create/list/claim/update tasks; acquire/list/renew/release file leases; retrieve a consolidated coordination snapshot and durable task packet. All writes validate project ownership, path scope, session state, task assignment, and lease expiry.

## 10. Implementation phases
### Phase 1 — Durable coordination core
SQLite session/task/lease records; transactional, expiring, overlapping-path-safe file leases; local project-scoped API; unit and API tests.

### Phase 2 — Worker handoffs
Task packet generation and copy/export; durable progress, changed-path, test, blocker, and handoff records; session recovery and duplicate-work prevention.

### Phase 3 — Git worktree manager
Safe worktree provisioning, branch naming, base fingerprints, cleanup previews, dirty-tree checkpoint strategy, and per-worker isolated execution roots.

### Phase 4 — Integration gate
Staging branch, conflict and stale-base detection, independent review, test evidence, merge eligibility, and explicit approval for merge/push/deploy.

### Phase 5 — Minimal conversation UX and native MCP
Natural-language coordinator actions, compact session/task status, and native MCP tools for external conversations to register, retrieve task packets, heartbeat, lease files, and submit handoffs through MycoMind.

### Phase 6 — Concurrency certification
Test 2, 5, then 10 sessions. Cover lease races, stale sessions, task claims, restart recovery, conflicting branches, simultaneous integration attempts, SQLite contention, resource load, and recovery behavior.

## 11. Acceptance criteria
- Sessions, tasks, and leases survive server restart.
- Two sessions can claim different tasks and non-overlapping paths concurrently.
- Overlapping path leases are rejected transactionally, including directory/file parent-child overlap.
- Expired leases are reclaimable; live leases are not.
- A session cannot claim another session's task or release another session's lease.
- Project A cannot read or mutate Project B's coordination data.
- Invalid, traversal, absolute, secret, Git-internal, and out-of-project paths are rejected.
- API errors are explicit and non-destructive.
- Dirty owner changes remain intact throughout implementation.
- No worktree is created from an uncheckpointed dirty tree.
- A worker's claim of completion never bypasses independent verification.
- No main-branch merge, push, or production deploy occurs without required owner authorization.

## 12. Current checkpoint
Initial repository audit (2026-12-27): project-level conversations and dynamic agent delegation exist; durable project/task handoffs and recovery exist; no dedicated external-conversation session registry or transactional cross-session file lease service was found. The repository has substantial pre-existing uncommitted changes. Initial implementation covers the durable registry, task assignment, leases, and local API. Actual Git worktree provisioning and cross-conversation MCP transport remain later phases.
