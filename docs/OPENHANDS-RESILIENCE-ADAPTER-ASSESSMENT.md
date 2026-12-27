# OpenHands Execution Resilience Assessment

**Assessment date:** 2026-12-26
**Source:** staged OpenHands frontend repository under `third_party/original-20/openhands`
**Scope limit:** the staged checkout contains the frontend client/API layer, not the backend sandbox implementation. This is a code-pattern and recovery-policy comparison, not a measured OpenHands backend performance benchmark.
**Decision:** reuse one transport-resilience pattern; do not adopt the OpenHands runtime.

## Findings

| Capability | OpenHands implementation | MycoMind baseline | Decision |
|---|---|---|---|
| Live event reconnect | WebSocket hook reconnects with exponential backoff, jitter, stale-socket guards and a handshake watchdog. | MycoMind uses browser-native EventSource/SSE for conversations and project runs. | Keep SSE; use the standard `Last-Event-ID` cursor when reconnecting so the server resumes after the last delivered event. |
| Cloud sandbox resume | Paused cloud sandboxes can be resumed with transient-request retries, per-attempt identity and stale-route guards. | MycoMind has no separate cloud sandbox runtime. | Do not import cloud sandbox lifecycle code. |
| Conversation recovery | OpenHands restores a paused runtime and resumes its conversation. | MycoMind already persists task handoffs and conversation run records; startup recovery resumes substantial tasks only when the original objective is still current and no approval is pending. | Keep MycoMind's native recovery policy. |
| Project run recovery | OpenHands relies on its agent-server/runtime backend and sandbox session. | MycoMind has durable project run events, task handoffs, bounded restart depth, checkpoint verification, one active recovery per project and approval-aware fail-closed behavior. | No second agent runtime. |
| Process supervision | OpenHands uses its sandbox backend. | MycoMind has a detached native supervisor, ownership tokens, host boot identity, reattachment to a still-owned process, and safe interruption/termination rules. | MycoMind's local supervisor is the better fit for local-first execution. |

## Implemented reuse

- Added `resolveSseCursor` and applied it to both conversation and project-run event endpoints.
- The server now resumes from the greater of the optional `after` query cursor and the browser's `Last-Event-ID` header.
- Event IDs were already durable numeric sequence numbers, so this closes the reconnect gap without changing the event format or adding a runtime dependency.
- Added unit coverage for valid cursors, malformed input, negative values, fractions and unsafe integers.

## Deliberately not imported

- No OpenHands Python agent server, Docker/cloud sandbox, provider stack or conversation database.
- No OpenHands WebSocket client: MycoMind's existing EventSource client already reconnects natively, and the missing part was server-side cursor handling.
- No automatic resumption of an interrupted local shell command. MycoMind reattaches only when its own supervisor identity is verified; otherwise it marks the process interrupted and avoids signaling an unverified PID.

## Conclusion

OpenHands contributes a useful reconnect design, but its execution runtime would duplicate MycoMind's native provider router, approval system, durable task handoffs, local process supervisor and checkpoint engine. The highest-value integration is the small SSE cursor fix. The broader runtime remains reference-only.
