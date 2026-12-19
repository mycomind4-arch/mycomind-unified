# GhostDesk tool approval gateway

MycoMind attaches GhostDesk to Codex through a local stdio MCP proxy
(`app/ghostdesk_proxy.py`) rather than exposing the desktop MCP server
directly to the agent.

## Tool policy

Read-only observation tools pass through: screenshots, app catalogue/window
inspection and app status. Cursor movement and scrolling are also allowed
because they do not submit or alter external data. Clipboard reads are held for
approval too, because the clipboard can contain passwords or private text.

Desktop-changing tools pause before they reach GhostDesk: clicks, double-clicks,
drags, key presses, text entry, clipboard writes and application launches. The
proxy creates a persistent request in MycoMind, waits for a decision, and
forwards the original tool call only after approval. Denials and expired
requests are returned to the agent without executing the action.

Typed text and clipboard contents are not written to the approval database.
The approval preview reports only that text was supplied and its character
count. Other scalar arguments are shown so the user can review the request.
The proxy keeps the original call in process memory while it waits.

## Security boundary and limitations

- This is a tool-call gate for the GhostDesk MCP connection used by new
  Codex sessions. It does not intercept arbitrary host shell commands, other
  MCP servers, direct network access, or unrelated processes.
- The policy is intentionally conservative: every desktop-changing action
  needs an individual approval. It does not yet distinguish a harmless browser
  navigation click from clicking a purchase, submit, or publish control.
- Review coordinate-based clicks against the live Computer view. Coordinates
  alone cannot identify the button or its consequences.
- The gateway uses the local GhostDesk bearer token to authenticate its
  requests to MycoMind. It does not expose that token in Codex command-line
  arguments or project files.
- Keep MycoMind, GhostDesk MCP and noVNC loopback-only. The noVNC viewer remains
  unauthenticated and must not be exposed to the LAN or internet.
- Existing Codex sessions created before the proxy change continue using
  their original MCP configuration. Start a new agent session to use the gate.

## Interface component

The live tool queue renders the library's reusable `ApprovalCardElement`
component from `@mycomind/ui-components`. Its source lives at
`src/components/approval-card-element.ts`, is exported from the package, and is
served from the package build at `/library-ui/components/approval-card-element.js`.
The component owns its accessible action controls and renders user-supplied
preview text with text nodes rather than injecting HTML.

## Verification

The proxy's MCP initialize and tools/list handshake was exercised against the
running GhostDesk server and returned all 14 advertised tools. Automated tests
cover persistent one-time decisions and redaction of typed text. A live
human-approved click/typing round-trip still needs to be exercised in a real
agent session.
