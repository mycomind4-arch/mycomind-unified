# MycoMind XX1 architecture

## Active foundation
- React 19 + TypeScript + Vite + Dockview + Lucide.
- FastAPI bound to 127.0.0.1:4326.
- Codex CLI using the existing ChatGPT sign-in; no API key or paid provider fallback.
- SQLite-backed projects, messages, jobs, approvals and activity.
- Project workspaces created from the existing TanStack starter.
- Shared reusable component library and Manus tool runtime referenced from the Experimental MycoMind workspace.
- Local preview bridge and optional GhostDesk integration; GhostDesk is not required for routine work.

## Trust model
The agent proposes and builds. MycoMind independently verifies. Never label a run verified from agent text or exit code alone. Acceptance tests live outside generated projects. Every run needs structured events and evidence for each gate.

## Build order
1. Simplify to one Codex run at a time and one event mapper.
2. Add independent install/typecheck/build/boot/HTTP/smoke/acceptance verification.
3. Add bounded fix loop: maximum three attempts; stop on repeated failure signature.
4. Add pre-run and post-run Git checkpoints, diff and rollback.
5. Prove the milestone suite before reintroducing optional integrations.

## Deferred
Swarm execution, broad specialist routing, plugin marketplace, remote access, cloud deployment, self-modification and default GhostDesk usage.
