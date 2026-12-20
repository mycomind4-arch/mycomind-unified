# MycoMind shared local MCP gateway

**Status:** local implementation
**Scope:** MycoMind Unified on the owner's machine; no hosted gateway or public tunnel.

## Access model

- MycoMind is a single-user local workspace. Connected MCP servers are shared across all projects.
- There are no project-specific grants, per-project allowlists, or duplicate plugin setup for each project.
- The built-in Original MycoMind Tools and MycoMind Library servers are core infrastructure and are automatically restored when the server starts.
- Additional user-connected MCP servers are restored from the local plugin registry and made available to all projects.
- Codex receives one `mycomind_local_gateway` MCP server for the active project. It discovers tools from every enabled local plugin and forwards calls to the owning server.
- The gateway validates the selected project path remains inside `MYCOMIND_PROJECTS_ROOT` and records invocation metadata without storing raw arguments or results.

## Original tool inventory

The original Manus-compatible registry contains 149 unique tools across 29 categories. All 149 tool schemas are exposed through the Original MycoMind Tools MCP server:

- 68 low-risk tools are directly callable (subject to required credentials).
- 81 medium/high-risk tools are discoverable and require one-time owner approval before execution.
- No original tool is hidden by a name-based denylist.
- `mycomind_original_tools_catalog` returns the full inventory and status.
- `mycomind_request_tool_approval` queues an exact tool name and argument object for owner review.
- The approval UI executes the exact approved request once; approvals expire after 24 hours.

The risk label is inherited from the original registry and is not a substitute for reviewing a requested action. The owner can reject any request.

## Data and audit

`project_mcp_invocations` records project, server, tool, outcome, duration, error classification and timestamp. It intentionally does not store raw arguments or tool results. The approval queue lives in the local approvals database.

## Boundaries

The gateway currently proxies MCP tools. MCP resources and prompts are not yet forwarded. Provider-specific credentials remain in the local environment or credential store; they are not copied into project files. One unavailable plugin does not prevent other enabled plugins from being discovered.

## Verification status

The 149 original tool definitions are present in the embedded runtime. The adapter changes expose all schemas and retain one-time approval for medium/high-risk execution. A live MCP discovery/call smoke test and complete Codex end-to-end test are required before this integration is considered fully certified.
