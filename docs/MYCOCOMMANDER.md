# MyCoCommander — Native Computer Control

MyCoCommander is the native local-computer capability layer for MyCoMind. It composes existing services rather than duplicating them:

- `local-filesystem.ts`: owner-approved filesystem roots and bounded file operations.
- `local-process-manager.ts`: allowlisted process execution, risk classification, approval gates, output history, cancellation and interrupted-run recovery.
- `local-terminal-sessions.ts`: persistent interactive stdin/stdout sessions for approved executables and workspace roots.
- `native-desktop-control.ts` + `native/macos/MyCoMindDesktopBridge.swift`: macOS application inventory, accessibility inspection, screenshots and approval-gated GUI interaction.
- `project-mcp-gateway.ts`: agent-facing tool discovery and execution.

## Agent tools

- `mycomind_commander_status`
- `mycomind_filesystem_*`
- `mycomind_local_process_*`
- `mycomind_terminal_session_start|write|status|list|stop`
- `mycomind_desktop_*`

All tools are exposed through the project MCP gateway. MyCoCommander capabilities remain available to specialist agents even when their optional integration tool lists are restricted; an explicit agent-level denial still takes precedence. GUI actions that can change application state continue to require owner approval.

## Session lifecycle

Interactive sessions are started without a shell and with an executable plus argument array. Commands must pass the existing local process executable catalog and approved-root validation. High-risk commands are rejected from the interactive-session interface and must use the approval-gated process runner. Input is bounded to 10 KB per write and output history is capped. Session records persist in SQLite, while live stdin/stdout handles belong to the MCP gateway process that created them. A different gateway can inspect the durable record but reports a still-running session as `unavailable`; it will not resume it or signal a PID it does not own. A session can be controlled only through its owning gateway process.

## Security boundary

Approved-root validation constrains the selected working directory and executable/script paths; it is not an operating-system sandbox. Child processes still inherit the logged-in macOS user's permissions, subject to the filtered environment. Do not represent this as isolation from the rest of the user's account. Never disable Desktop Commander until native acceptance tests pass with that fallback unavailable.

## Replacement acceptance gates

1. Filesystem create/read/edit/search/delete with approval for destructive operations.
2. Allowlisted command execution, output capture, status, cancellation and recovery.
3. Interactive session start, stdin write, output read, list, stop and interrupted-state handling.
4. macOS application inventory, app launch, accessibility inspection, screenshot and owner-approved GUI interaction.
5. Unauthorized root, executable, application, stale-window and sensitive-field operations are rejected.
6. Repeat the complete suite with Desktop Commander unavailable; only then consider removing the fallback.

The implementation is not considered a complete Desktop Commander replacement until all gates above are executed successfully on the target Mac.
