# MycoMind Approval and Execution Gate

## Purpose
A conservative preflight gate holds known high-impact external actions before a Codex job is created or started. Requests in the supported categories create a persistent approval record and return HTTP 202. The user reviews the exact request in the Approvals inspector and chooses **Approve & run** or **Deny**.

## Current categories
- Publishing and deployment
- GitHub pushes, merges, pull requests, and destructive remote repository actions
- Sending email/letters/messages, posting publicly, and submitting forms
- Payments, refunds, purchases, and subscriptions
- Destructive production data or infrastructure changes
- Production DNS and secret changes

The classifier intentionally uses conservative phrase matching. It can miss differently worded or indirect actions; it is not a complete semantic policy engine.

## Approval lifecycle
- `GET /api/approvals?status=pending&project_id=<id>`
- `POST /api/approvals/<approval_id>/approved`
- `POST /api/approvals/<approval_id>/denied`

An approval is bound to the exact project and exact prompt hash. It can be consumed once only. Rewording the request, changing project, or reusing an approval does not authorize execution. The approval record is retained as consumed or denied for audit history.

## Execution posture
Codex now runs with the `workspace-write` sandbox and `on-request` approval policy. MycoMind no longer uses `--approve-for-me`, which routes approvals through automatic review rather than the user's approval queue. The agent is instructed not to perform consequential external actions without the current request passing this gate.

## Important limitations
- This is a request-level preflight gate, not a per-tool transaction firewall. The phrase classifier is not exhaustive, and agent instructions are not a hard security boundary.
- Native Codex subagents inherit the coordinator's tools and permissions.
- The isolated GhostDesk browser can interact with websites; this version does not yet intercept every browser click, form submission, MCP tool call, or shell network action. Keep GhostDesk and MycoMind loopback-only and do not treat this gate as a substitute for reviewing the exact target and consequences.
- Codex CLI's on-request approval behavior in non-interactive JSON mode still needs a live integration test. The user's Codex usage limit currently prevents that test.

## Design rule
Local project edits and local previews are allowed within the project workspace. Publishing, sending, paying, deleting, submitting, and production infrastructure changes require explicit review.
