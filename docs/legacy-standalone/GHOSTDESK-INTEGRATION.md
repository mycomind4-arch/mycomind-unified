# GhostDesk computer runtime

MycoMind uses GhostDesk as its isolated Linux desktop runtime. This is the first
computer-control layer; the model/agent remains separate from the desktop.

## Local endpoints

- MycoMind: `http://127.0.0.1:4321`
- GhostDesk MCP: `http://127.0.0.1:3100/mcp`
- GhostDesk noVNC desktop: `http://127.0.0.1:6180/`
- Container: `mycomind-ghostdesk`
- Image: `ghcr.io/yv17labs/ghostdesk:latest`

The two published ports are explicitly bound to `127.0.0.1`; do not change
them to wildcard or LAN bindings. The MCP endpoint uses a generated bearer
token stored in `data/ghostdesk.json` with owner-only file permissions. The
noVNC interface is not password-protected in this local-only posture, so it
must remain loopback-only. Do not tunnel or expose either port to another
machine without implementing TLS, VNC authentication, and an authenticated
proxy.

## Resource and persistence policy

- One desktop container, not one per role yet.
- 2 GiB container memory limit, 1.5 CPU limit, 1 GiB shared memory.
- Named Docker volume `mycomind-ghostdesk-home` persists the agent desktop home.
- The container has no host project directory mounted into it.
- No `SYS_ADMIN` capability is granted; the shipped Firefox workflow does
  not require the Electron-only capability described by GhostDesk.
- Stop the desktop from MycoMind when it is not needed.

## Agent connection

When the container is running, MycoMind attaches two local stdio MCP servers
to each new/resumed Codex execution: a GhostDesk proxy for visual desktop
control and a Playwright bridge for semantic DOM automation. The GhostDesk
proxy forwards to its Streamable HTTP endpoint and pauses desktop-changing
tool calls in MycoMind's approval queue. The Playwright bridge launches a
separate headless Chromium instance inside the same isolated container and
uses that same approval queue for text entry, form selections and consequential
controls. The bearer token is passed through the child process environment;
it is not put into project files, committed configuration, or command-line
arguments. See [GHOSTDESK-TOOL-GATEWAY.md](GHOSTDESK-TOOL-GATEWAY.md) and
[PLAYWRIGHT-BROWSER.md](PLAYWRIGHT-BROWSER.md) for policies and limitations.

The model still needs to support visual tool results for screenshot-driven
computer use. GhostDesk supplies the computer and MCP tools; it does not
supply an LLM or bypass model-provider quotas.

## Current scope and next increments

Implemented now: Docker lifecycle, local status/health, desktop iframe, MCP
registration for Codex sessions, bounded local resource usage, and a
project-local Computer Operator specialist role.

Next: verify screenshot round-tripping and a user-approved desktop action in
a live multimodal agent session; add browser DOM/Playwright automation as a
complement to visual Firefox control. The tool gateway is an initial control
point, not a full OS sandbox: arbitrary shell/network activity and other MCP
servers are outside its scope. Computer Operator instructions do not create a
separate permission sandbox: all subagents inherit the coordinator's session
permissions and MCP tools. Keep the desktop loopback-only until authenticated
remote access is implemented.
