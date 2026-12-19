# MycoMind Tool Management Center

The Tools pane provides a searchable inventory of the legacy Manus tool registry, category and risk filters, per-tool enable/disable preferences, and recent execution history. Restricted tools remain visible but cannot be enabled from the UI.

## API

- `GET /api/tools` returns the registry catalog, categories, summary counts, and latest 30 execution records.
- `POST /api/tools/{tool_name}/enabled` accepts `{ "enabled": true|false }`.
- Tool preferences persist in `data/tool-manager.json`.
- Execution history persists in `data/tool-manager.sqlite3`.

## Runtime behavior

The MCP gateway checks enablement both when listing tools and immediately before execution. Changes therefore apply to active sessions the next time the agent requests the list or invokes a tool. The 26 legacy tools withheld for safety cannot be enabled from this UI; they require a separate safety review and replacement/integration plan.

The UI is local-only, consistent with the rest of MycoMind. Execution history records tool name, status, duration, timestamp, and a bounded error summary; it does not record tool arguments or file contents.
