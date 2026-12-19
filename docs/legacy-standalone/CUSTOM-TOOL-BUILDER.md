# Custom Tool Builder

The Tools pane can create, test, enable, disable, and delete custom agent-callable tools.

## Safety model

Custom tools are declarative records, not uploaded Python/JavaScript. The builder accepts only four built-in operations: `text_stats`, `slugify`, `json_validate`, and `csv_preview`. Their input schemas are generated from the selected operation and validated server-side. Arbitrary code, shell commands, network requests, filesystem access, and dynamic imports are not supported. Inputs are bounded to 100,000 characters per string; CSV previews are capped at 50 rows and JSON formatting output at 20,000 characters.

Tools are stored in `data/custom-tools.sqlite3` and are registered dynamically in the Manus-compatible MCP `tools/list` response. They execute through the gateway and are recorded in the normal tool execution history. New custom tools are low-risk pure transformations and have no external side effects.

## API

- `GET /api/custom-tools/operations`
- `POST /api/custom-tools`
- `POST /api/custom-tools/{name}/test`
- `DELETE /api/custom-tools/{name}`
- Existing `POST /api/tools/{name}/enabled` toggles custom tools as well.

This is a deliberately constrained first version. Adding new operation implementations requires a reviewed code change and tests; the UI cannot author executable code.
