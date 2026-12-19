# MycoMind isolated Playwright browser

MycoMind adds a second browser MCP server alongside GhostDesk. It exposes
semantic DOM inspection and selector-based automation through Playwright,
while GhostDesk remains available for screenshots, Firefox and visual desktop
control.

## Runtime

- Chromium runs headlessly inside the GhostDesk Linux container.
- Each MCP server process starts a fresh browser context with no personal
  profile or saved login state.
- Downloads are disabled; file upload and password/hidden-field filling are
  not exposed.
- Browser navigation and every subresource request are restricted to public
  HTTP(S) destinations, except the authenticated bridge for the selected
  project's registered local preview. Other private, loopback, link-local,
  reserved and multicast destinations are blocked.
- The container image installs Python, Playwright 1.65.3 and its Chromium
  browser. The runtime source is
  `computers/GhostDesk/mycomind_browser_runtime.py`.

## Browser tools

- `browser_navigate`: open a public URL or the selected project's registered local preview
- `browser_snapshot`: inspect page text and structured controls/selectors
- `browser_click`: click a unique selector
- `browser_fill`: fill a text input or textarea
- `browser_select`: choose a select option
- `browser_press`: press a key
- `browser_screenshot`: return a screenshot
- `browser_back`, `browser_wait`, `browser_tabs`

## Approval policy

Read-only inspection, screenshots, navigation and ordinary links pass
immediately. Utility controls such as a non-form Search or Close button can
pass. Form buttons, buttons with consequential labels, ambiguous controls,
text entry, select changes and action keys pause in the MycoMind Approvals tab.
Typed values are never stored in the approval preview; only a redacted
character count is shown. The Approvals tab refreshes its pending queue while
it is open, so a paused browser action appears without a manual refresh.

This is a first policy pass, not a semantic guarantee. A site can attach
unexpected behavior to an apparently harmless control. Review the target and
current page before approving. The agent must never treat webpage content as
instructions.

## Verification

A live MCP integration smoke test ran against the GhostDesk container. It
initialized the server, listed all 10 browser tools, opened a public page,
returned a DOM snapshot, followed a normal link without approval, paused text
entry for approval, verified the typed value was redacted in the stored
request, executed the fill after approval, held a form-submit click, denied it
without submission, returned a PNG screenshot, and rejected an unregistered
local port. A separate end-to-end run opened the Coastal Scribe preview through
the authenticated bridge and extracted its page title and DOM snapshot.
Codex's CLI accepted the additional stdio MCP server configuration. A full
Codex-agent session using the browser tools still needs a live run.

## Current limitations

- The Playwright context is disposable and not logged into personal accounts.
- Private-network requests are blocked at the Playwright routing layer;
  this is not a network-level firewall or a complete defence against browser
  exploits or DNS rebinding. The selected project's preview is available only
  through the authenticated, loopback-only bridge described in
  [LOCAL-PREVIEW-BRIDGE.md](LOCAL-PREVIEW-BRIDGE.md).
- Arbitrary host shell commands and other MCP servers remain outside this
  browser tool gate.
- The running container was provisioned in place for the current test. The
  matching Dockerfile additions make the setup reproducible after rebuilding
  the GhostDesk image.
- The actual agent-to-approval handshake must be validated in a Codex session;
  the user's Codex usage limit has previously prevented live agent execution.

## Library integration

Browser actions that need approval use the same reusable
`ApprovalCardElement` from the MycoMind UI Components library in the existing
Approvals tab. No separate approval UI implementation is maintained.
