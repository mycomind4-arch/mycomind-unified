# Manus tool integration

MycoMind now connects the legacy Manus tool registry as a separate stdio MCP server. The original source under `legacy/manus-agent/` is preserved; MycoMind does not merge its database or import its modules into the main application process.

## Inventory

The legacy registry currently imports **149 distinct tools** across 29 categories, including files, GitHub, web search, memory, knowledge, records, workflows, schedules, discovery, evolution, missions, simulations, app building, documents, and browser operations. The initial AST-only inventory found 140; importing the full registry also loads nine browser tools.

## Runtime

- MCP gateway: `app/manus_tools_mcp.py`
- Isolated legacy registry worker: `legacy/manus-agent/mycomind_tool_runtime.py`
- MCP server name: `manus`
- Workspace: the currently selected MycoMind project path (`MYCOMIND_PROJECT_PATH`); fallback is `data/manus-workspace`.
- Persistent legacy data: `data/manus-data/`; public output: `data/manus-public/`.
- Optional dependencies: `requests` and `APScheduler`, declared in the `manus-tools` extra.

The gateway currently exposes **123 tools** and withholds 26 legacy tools pending safer replacements. The Codex command attaches this MCP server on every project session, whether or not GhostDesk is running.

## Approval and restrictions

Tools declared `medium` or `high` risk pause in the existing MycoMind tool-approval queue. Approval previews redact secret-like keys and hide free-form content fields. The decision is required before execution.

The following 26 legacy tools are deliberately not exposed because they could execute arbitrary code on the Mac, run untrusted project lifecycle scripts, access arbitrary private network destinations, or bypass the newer isolated browser: shell/Python execution, arbitrary HTTP and URL fetching, the old browser suite, project build/test/lint/launch/dev-server/preview helpers, and legacy agent delegation. Use Codex's project sandbox and the GhostDesk/Playwright computer for those capabilities instead.

This is a compatibility layer, not a claim that every legacy tool is production-hardened. The original tool risk labels are inherited and should be reviewed individually before expanding the enabled set. External publishing, deployment, GitHub writes, permission changes, scheduling, and other medium/high-risk actions remain approval-gated.

## Verification

- Full legacy registry imports successfully: 149 tools.
- MCP initialize and tools/list smoke test succeeds.
- MCP read-only `current_time` call succeeds.
- Live approval test: `write_file` paused, content was redacted in the approval preview, approved write completed inside a temporary selected-project workspace.
- Live block test: `bash` was not exposed and direct call was rejected; no command ran.
- Unit tests cover tool filtering, risk-based approvals, preview redaction, and Codex MCP registration.
- Live Codex agent execution remains subject to the existing Codex usage limit; this does not prevent the MCP server itself from being tested.
