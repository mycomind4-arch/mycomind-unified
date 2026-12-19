# OpenHands SDK — Reuse Guide

Upstream: https://github.com/OpenHands/software-agent-sdk
Pinned local source revision: 1532bf1
License: MIT (upstream LICENSE retained)

## Reusable capabilities

- Agent + Conversation model for persistent, resumable task execution.
- Event stream and callbacks for progress, metrics, and durable UI updates.
- Tool registration for terminal, file editor, task tracker, browser, and custom tools.
- Local workspace abstraction for development/testing.
- Remote Agent Server / remote workspace pattern for isolated execution.
- Hooks, security policy, confirmation mode, skills/plugins, context condensation, and agent delegation.

## Minimal SDK shape

The upstream example `examples/01_standalone_sdk/01_hello_world.py` uses:

    from openhands.sdk import LLM, Agent, Conversation, Tool
    from openhands.tools.file_editor import FileEditorTool
    from openhands.tools.task_tracker import TaskTrackerTool
    from openhands.tools.terminal import TerminalTool

    llm = LLM(
        model=os.environ["LLM_MODEL"],
        api_key=os.environ.get("LLM_API_KEY"),
        base_url=os.environ.get("LLM_BASE_URL"),
    )
    agent = Agent(llm=llm, tools=[
        Tool(name=TerminalTool.name),
        Tool(name=FileEditorTool.name),
        Tool(name=TaskTrackerTool.name),
    ])
    conversation = Conversation(agent=agent, workspace=workspace_path)
    conversation.send_message("...")
    conversation.run()

Use the configured LiteLLM-compatible provider/model syntax for the selected local inference server. Do not assume a model name works with every server; validate tool calling before adopting it.

## Integration boundary and safety

- A local workspace runs commands as the current macOS user. It is not a sandbox.
- Never point an autonomous agent at the user's home directory, engine library root, or a live production checkout with unrestricted terminal access.
- Use a dedicated disposable clone/worktree with a narrow filesystem scope.
- For untrusted tasks, use the upstream Agent Server with an isolated container/remote workspace and explicit network limits.
- Require human approval before commits, pushes, deployments, destructive filesystem operations, secrets access, or external account changes.
- Give the agent only the tools needed for its task. A read-only audit should not receive write-capable tools.
- Store credentials outside prompts and repository workspaces. Do not log secrets or full environment variables.
- Use hooks/confirmation mode and security policy as defense in depth, not as a substitute for isolation.

## Current local verification

- Core and tools Python syntax compilation passed.
- Runtime installation, unit tests, LLM calls, workspace execution, and remote Agent Server were not run.
- The SDK dependency set is substantial. Do not install it into the global Python environment.
- `openhands-tools` declares a Browser Use dependency; check version resolution before sharing environments with the separately pinned Browser Use checkout.

## Decision

Use OpenHands as the reference implementation for durable coding-agent conversations, event streams, tool registration, and isolated workspaces. Do not vendor the entire SDK into our engine library. Start with a narrow adapter around one capability only when a consumer project requires it.
