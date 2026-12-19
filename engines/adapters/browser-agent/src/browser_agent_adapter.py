"""A deliberately local-only factory around Browser Use 1.x."""
from __future__ import annotations

import os
from typing import Any, Sequence
from urllib.parse import urlparse


def validate_local_model_endpoint(base_url: str) -> str:
    parsed = urlparse(base_url)
    if parsed.scheme not in {"http", "https"} or parsed.hostname not in {
        "localhost", "127.0.0.1", "::1"
    }:
        raise ValueError("Local model endpoint must use localhost, 127.0.0.1, or ::1.")
    if parsed.username or parsed.password:
        raise ValueError("Do not embed credentials in the model endpoint URL.")
    return base_url.rstrip("/")


def create_local_browser_agent(
    task: str,
    *,
    model: str,
    base_url: str = "http://127.0.0.1:11434/v1",
    api_key: str = "ollama",
    allowed_domains: Sequence[str],
    workspace: str | None = None,
    headless: bool = True,
    max_steps: int = 12,
) -> Any:
    if not task.strip():
        raise ValueError("task must not be empty")
    if not model.strip():
        raise ValueError("model must not be empty")
    if isinstance(allowed_domains, str) or not allowed_domains:
        raise ValueError("Set allowed_domains as a non-empty sequence of domains.")
    if any(not isinstance(domain, str) or not domain.strip() for domain in allowed_domains):
        raise ValueError("Every allowed domain must be a non-empty string.")
    if max_steps < 1:
        raise ValueError("max_steps must be positive")
    endpoint = validate_local_model_endpoint(base_url)

    os.environ.setdefault("ANONYMIZED_TELEMETRY", "false")
    os.environ.setdefault("BROWSER_USE_SETUP_LOGGING", "false")
    try:
        from browser_use import Agent, Browser
        from browser_use.llm import ChatOpenAI
    except ImportError as exc:
        raise RuntimeError(
            "Browser Use is not installed. Install this package with the [browser-use] extra."
        ) from exc

    llm = ChatOpenAI(model=model, base_url=endpoint, api_key=api_key)
    browser = Browser(
        "chromium",
        headless=headless,
        allowed_domains=list(allowed_domains),
    )
    return Agent(
        task,
        llm=llm,
        browser=browser,
        workspace=workspace,
        web_search=False,
        judge=False,
        use_vision=False,
    )


async def run_local_browser_task(task: str, **options: Any) -> Any:
    """Run one task and always close its local browser session."""
    max_steps = int(options.pop("max_steps", 12))
    agent = create_local_browser_agent(task, max_steps=max_steps, **options)
    try:
        return await agent.run(max_steps=max_steps)
    finally:
        await agent.close()
