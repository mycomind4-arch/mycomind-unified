# MycoMind local preview bridge

The isolated Playwright browser runs inside GhostDesk, while app previews run on the Mac. This bridge lets the browser inspect the active MycoMind project's preview without exposing the Mac's general localhost services.

## How it works

- MycoMind starts a small HTTP proxy on **127.0.0.1:4322**. It binds to loopback only; it does not listen on the Mac's LAN interface.
- Docker Desktop containers reach that loopback listener through `host.docker.internal:4322`.
- Each browser MCP process receives the current project ID. A localhost preview URL is rewritten to the bridge only when its port exactly matches that project's registered `preview_port`.
- A random token is stored in `data/preview-bridge.token` with owner-only file permissions. The browser runtime receives it through the Docker exec environment and injects it only for requests to the exact bridge host and port.
- The host proxy checks the bearer token, the expected Host header, a project header injected by the host-controlled Playwright route, the project ID, and the registered preview port. The browser route only injects credentials for the active project's exact bridge path. It forwards only to `127.0.0.1` on that registered port.
- The bridge rejects unregistered projects/ports, invalid paths, oversized request/response bodies, and unauthenticated requests.

## Security boundaries

- The bridge does not bind to `0.0.0.0` or the Mac's LAN address.
- It does not expose the Mac filesystem, arbitrary localhost ports, or general private-network destinations.
- The Playwright request guard continues to block private, loopback, link-local, reserved and non-HTTP(S) destinations, except the exact authenticated preview bridge.
- The browser has no personal profile, file upload, or download capability.
- The bridge token is not injected into public website requests.
- Browser text entry, form selections and consequential controls continue to use MycoMind's approval queue.

## Limitations

- This is a scoped HTTP preview proxy, not a general-purpose tunnel.
- WebSocket upgrades are not proxied, so development hot-module-reload connections may not work. Reload the preview page after code changes.
- The proxy is intended for local development previews, not production traffic.
- The browser's private-network guard is a Playwright routing-layer control, not an OS-level firewall or a complete defense against browser vulnerabilities or DNS rebinding.

## Verification

- Host-side preview proxy returned the Coastal Scribe preview with HTTP 200.
- The isolated Chromium runtime navigated through `host.docker.internal`, rendered the preview title and extracted page text and interactive elements.
- Missing bearer token returned HTTP 401.
- A port not registered to the selected project returned HTTP 403.
- A bridge path for another project is rejected by the active-session project header.
- Automated MycoMind tests cover token permissions, project-port scoping, path traversal rejection and localhost URL rewriting.
