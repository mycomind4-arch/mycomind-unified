# OpenHands Software Agent SDK — Local Audit

- Upstream: https://github.com/OpenHands/software-agent-sdk
- Checked out: 2026-12-05
- Revision: 1532bf1 (shallow sparse checkout)
- License: MIT; upstream LICENSE preserved.
- Upstream package versions in this revision: `openhands-sdk` 1.66.0 and `openhands-tools` 1.66.0.
- GitHub popularity at audit: approximately 1,400 stars for the SDK repository; the wider OpenHands product repository is much more popular.
- Python requirement: >=3.12; this Mac has Python 3.14.6.
- Checkout: approximately 9.4 MB. Includes core SDK, tools, examples, README, package manifests and LICENSE. Agent Server, workspace package, TypeScript client, and full test suite are not included in this sparse checkout.

## What is reusable

- Modular agent, conversation, event and tool abstractions.
- Local workspace support in the core SDK.
- Built-in terminal, file editor and task-tracker tools.
- Optional Agent Server / remote workspace architecture for isolated execution.
- Python SDK and browser-compatible TypeScript client are separate integration surfaces upstream.

## Local verification

- Python syntax compilation: PASS (`python3 -m compileall -q openhands-sdk openhands-tools`).
- Git worktree: clean.
- Package installation, unit tests and runtime execution: NOT RUN.
- No model keys, external services, Docker images or paid dependencies were configured.

## Dependency and security cautions

- Core SDK has a substantial dependency set, including LiteLLM, FastMCP, Pydantic, tree-sitter and related packages.
- The tools package declares a Browser Use dependency. Test its resolved version against the separately stored Browser Use 1.0.11 checkout before sharing a Python environment.
- Local workspace execution can affect files and commands available to the current user. Use the Agent Server with an isolated Docker/remote workspace for untrusted or production workloads; do not treat a local workspace as a security boundary.
- The sparse checkout is a source reference, not a complete runnable OpenHands deployment.

## Decision

KEEP as a high-priority agent-runtime reference. Evaluate the core SDK and tool contracts before considering adoption. Prefer its isolated workspace architecture for agents that modify repositories; do not install the full dependency tree on this Mac until a specific consumer and resource budget are selected.
