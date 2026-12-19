# Browser Use — Local Audit

- Upstream: https://github.com/browser-use/browser-use
- Checked out: 2026-12-05
- Revision: f109c3840bbbc707277928d5ffc0b3d3626f261b
- Upstream package: `browser-use` 1.0.11
- License: MIT; upstream LICENSE preserved.
- Stars at audit: approximately 120,500.
- Python requirement: >=3.11; this Mac has Python 3.14.6.
- Checkout: sparse source checkout of `browser_use/`, tests, examples, README, pyproject, lockfile and LICENSE; approximately 4.5 MB.

## What is reusable

- AI browser agent using a persistent Python REPL and Chrome DevTools Protocol.
- Local Chrome/Chromium and custom CDP browser support.
- OpenAI-compatible model support, including local Ollama endpoints through `ChatOpenAI(model, base_url="http://localhost:11434/v1", api_key="ollama")`.
- Typed/structured output, custom tools, file uploads/downloads, domain allowlists and MCP/CLI entry points.

## Local verification

- Python syntax compilation: PASS (`python3 -m compileall -q browser_use`).
- Git worktree: clean.
- Unit/integration tests: NOT RUN; project dependencies are not installed.
- Browser: Google Chrome application is present.
- Ollama: executable is installed, but its local HTTP service was not reachable during this audit; no local model was verified.
- No package install, model download, API key, or paid service was used.

## Cost and integration notes

- The Python source is MIT-licensed and can be used without Browser Use Cloud.
- Explicitly configure a local browser and a local or otherwise approved model. The default agent/browser path uses Browser Use hosted services; web search and cloud browsers may incur charges.
- Pin the exact version. Upstream warns that APIs change quickly.
- The current OpenHands Tools checkout also depends on Browser Use; test their version compatibility before installing both into one environment.

## Security cautions

- Browser Use agents execute model-generated Python in the current process/user context. Domain restrictions are guardrails, not a sandbox.
- Do not give untrusted tasks access to personal browser profiles, credentials, or local files. Run untrusted jobs in a container or VM with a restricted workspace.
- Telemetry is enabled by default upstream; set `ANONYMIZED_TELEMETRY=false` when a consuming app requires it disabled.

## Decision

KEEP as a high-priority third-party browser-agent engine. Next step is a small isolated local-browser smoke test with an already-installed local model; do not install dependencies or download models until disk and runtime requirements are reviewed.
