# Browser Agent Adapter

A local-only factory around Browser Use 1.x.

## Install

    python -m pip install -e '.[browser-use]'

Start a local OpenAI-compatible inference endpoint (for example Ollama) and ensure a Chromium/Chrome installation is available. Do not pull a model until its disk and memory requirements are understood.

## Example

    import asyncio
    from browser_agent_adapter import run_local_browser_task

    result = asyncio.run(run_local_browser_task(
        "Open the documentation homepage and summarize its main sections.",
        model="your-local-tool-capable-model",
        allowed_domains=["docs.example.org"],
        workspace="./browser-workspace",
    ))
    print(result.final_result())

The adapter rejects non-loopback model endpoints, explicitly uses a local Chromium browser, disables Browser Use web search and post-run judging, and requires a domain allowlist.

## Safety

Browser Use executes model-written Python in the agent process. Domain restrictions are not a sandbox. Run untrusted tasks in a disposable container/VM with a restricted workspace. Never attach to a personal Chrome profile for autonomous tasks.

## Tests

    python -m unittest discover -s tests -v

Tests use fake Browser Use modules and do not install or launch a browser.
