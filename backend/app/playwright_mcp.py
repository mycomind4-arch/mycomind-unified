"""Playwright MCP server with MycoMind's tool-level approval gateway.

Runs as a stdio MCP server on the Mac. The actual Chromium browser runs in the
isolated GhostDesk container; this host-side bridge owns approval decisions.
"""

from __future__ import annotations

import json
import os
import re
import select
import shutil
import signal
import subprocess
import sys
import time
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit, urlunsplit

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from app import mycomind_builder, preview_bridge, tool_gate  # noqa: E402

CONTAINER = os.getenv("MYCOMIND_BROWSER_CONTAINER", "mycomind-ghostdesk")
RUNTIME = "/opt/mycomind_browser_runtime.py"
PYTHON = "/opt/mycomind-playwright/bin/python"
PENDING_TIMEOUT = 900
ACTION_WORDS = re.compile(
    r"\b(delete|remove|destroy|submit|send|pay|purchase|buy|checkout|order|"
    r"transfer|publish|deploy|release|confirm|unsubscribe|subscribe|add\s+to\s+cart|sign\s*out|signout|log\s*out|logout|"
    r"cancel|save|create|update|edit)\b",
    re.I,
)
SAFE_BUTTONS = {
    "close",
    "dismiss",
    "back",
    "previous",
    "next",
    "continue",
    "open",
    "show",
    "hide",
    "expand",
    "collapse",
    "search",
    "filter",
    "sort",
    "view",
    "read more",
    "learn more",
    "menu",
    "refresh",
    "retry",
    "tab",
}
SAFE_KEYS = {"TAB", "ESC", "ESCAPE", "ARROWUP", "ARROWDOWN", "ARROWLEFT", "ARROWRIGHT", "HOME", "END"}


class BrowserRuntime:
    def __init__(self) -> None:
        docker = shutil.which("docker")
        if not docker:
            raise RuntimeError("Docker is not available; start GhostDesk first.")
        self.project_id = os.getenv("MYCOMIND_PROJECT_ID", "")
        self.preview_token = preview_bridge.token()
        self.proc = subprocess.Popen(
            [
                docker,
                "exec",
                "-i",
                "-e",
                "MYCOMIND_PREVIEW_TOKEN=" + self.preview_token,
                "-e",
                "MYCOMIND_PROJECT_ID=" + self.project_id,
                CONTAINER,
                PYTHON,
                RUNTIME,
            ],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            text=True,
            bufsize=1,
        )
        self.sequence = 0

    def call(self, action: str, args: dict[str, Any] | None = None) -> Any:
        if self.proc.poll() is not None or self.proc.stdin is None or self.proc.stdout is None:
            raise RuntimeError("The isolated Playwright browser is not running.")
        self.sequence += 1
        request_id = self.sequence
        self.proc.stdin.write(json.dumps({"id": request_id, "action": action, "args": args or {}}) + "\n")
        self.proc.stdin.flush()
        ready, _, _ = select.select([self.proc.stdout], [], [], 40)
        if not ready:
            raise TimeoutError("The isolated browser did not respond within 40 seconds.")
        line = self.proc.stdout.readline()
        if not line:
            raise RuntimeError("The isolated browser exited unexpectedly.")
        response = json.loads(line)
        if response.get("id") != request_id:
            raise RuntimeError("Browser response did not match its request.")
        if response.get("error"):
            raise ValueError(response["error"])
        return response.get("result")

    def close(self) -> None:
        if self.proc.poll() is None:
            try:
                self.call("close")
            except Exception:
                self.proc.terminate()
            try:
                self.proc.wait(timeout=3)
            except subprocess.TimeoutExpired:
                self.proc.kill()


def _shutdown(_signum: int, _frame: Any) -> None:
    raise SystemExit(0)


_RUNTIME: BrowserRuntime | None = None


def _runtime() -> BrowserRuntime:
    global _RUNTIME
    if _RUNTIME is None or _RUNTIME.proc.poll() is not None:
        _RUNTIME = BrowserRuntime()
    return _RUNTIME


def _needs_click_approval(meta: dict[str, Any]) -> bool:
    label = " ".join(str(meta.get(key) or "") for key in ("text", "ariaLabel", "href")).strip()
    if meta.get("disabled"):
        return False
    if ACTION_WORDS.search(label):
        return True
    tag, kind = meta.get("tag"), str(meta.get("type") or "").lower()
    if tag == "a":
        href = str(meta.get("href") or "")
        safe_navigation = href.startswith(("http://", "https://", "/", "./", "../", "?", "#"))
        return bool(meta.get("download")) or not safe_navigation
    if (
        tag == "button"
        or meta.get("role") == "button"
        or (tag == "input" and kind in {"submit", "button", "image"})
    ):
        normalized = re.sub(r"\s+", " ", str(meta.get("ariaLabel") or meta.get("text") or "").strip().lower())
        return bool(meta.get("inForm")) or normalized not in SAFE_BUTTONS
    return True


def _browser_url(value: Any) -> str:
    raw = str(value or "")
    parsed = urlsplit(raw)
    if parsed.scheme == "http" and parsed.hostname in {"127.0.0.1", "localhost"}:
        project_id = os.getenv("MYCOMIND_PROJECT_ID", "")
        port = parsed.port or 80
        if not project_id:
            raise ValueError(
                "Local previews are available only inside a project-scoped MycoMind agent session."
            )
        try:
            project = mycomind_builder.get_project(project_id)
        except (KeyError, ValueError) as exc:
            raise ValueError("The current project is not registered with MycoMind.") from exc
        if int(project.get("preview_port") or 0) != port:
            raise ValueError(
                "Only this project's registered local preview port can be opened in the isolated browser."
            )
        path = parsed.path or "/"
        return urlunsplit(
            (
                "http",
                preview_bridge.BRIDGE_HOST,
                f"/p/{project_id}/{port}{path}",
                parsed.query,
                parsed.fragment,
            )
        )
    return raw


def _safe_url(value: Any) -> str:
    try:
        parsed = urlsplit(str(value or ""))
        host = parsed.hostname or ""
        if ":" in host and not host.startswith("["):
            host = f"[{host}]"
        netloc = host + (f":{parsed.port}" if parsed.port else "")
        return urlunsplit((parsed.scheme, netloc, parsed.path, "", ""))[:300]
    except ValueError:
        return "[redacted URL]"


def _preview(tool: str, args: dict[str, Any], meta: dict[str, Any] | None = None) -> str:
    safe: dict[str, Any] = {"tool": tool}
    if args.get("selector"):
        safe["selector"] = str(args["selector"])[:160]
    if args.get("url"):
        safe["url"] = _safe_url(args["url"])
    if args.get("key"):
        safe["key"] = str(args["key"])[:40]
    if "value" in args:
        safe["value"] = f"[hidden text: {len(str(args['value']))} characters]"
    if meta:
        safe["target"] = {
            "tag": meta.get("tag"),
            "text": str(meta.get("text") or "")[:100],
            "ariaLabel": str(meta.get("ariaLabel") or "")[:100],
            "type": meta.get("type"),
            "href": _safe_url(meta.get("href")),
            "formAction": _safe_url(meta.get("formAction")),
            "pageUrl": _safe_url(meta.get("pageUrl")),
            "pageTitle": str(meta.get("pageTitle") or "")[:120],
        }
    return json.dumps(safe, ensure_ascii=False)


def _approval(tool: str, args: dict[str, Any], meta: dict[str, Any] | None = None) -> bool:
    request = tool_gate.create(tool, _preview(tool, args, meta))
    deadline = time.monotonic() + PENDING_TIMEOUT
    while time.monotonic() < deadline:
        status = tool_gate.get(request["id"])["status"]
        if status == "approved":
            return True
        if status in {"denied", "expired"}:
            return False
        time.sleep(0.5)
    try:
        tool_gate.decide(request["id"], "expired")
    except (KeyError, ValueError):
        pass
    return False


def _tool(name: str, description: str, properties: dict[str, Any], required: list[str]) -> dict[str, Any]:
    return {
        "name": name,
        "description": description,
        "inputSchema": {
            "type": "object",
            "properties": properties,
            "required": required,
            "additionalProperties": False,
        },
    }


TOOLS = [
    _tool(
        "browser_navigate",
        "Open a public HTTP(S) website, or this project's registered localhost preview, in isolated Chromium. Other private, loopback, link-local and reserved destinations are blocked.",
        {"url": {"type": "string", "description": "Public URL or the current project's local preview URL"}},
        ["url"],
    ),
    _tool(
        "browser_snapshot",
        "Read page text and a structured list of links, buttons, and form controls. Read-only; use the returned selectors for subsequent actions.",
        {},
        [],
    ),
    _tool(
        "browser_click",
        "Click one element by its CSS selector. Ordinary links and a small set of non-submitting utility buttons pass; consequential buttons and ambiguous controls wait for user approval in MycoMind.",
        {"selector": {"type": "string"}},
        ["selector"],
    ),
    _tool(
        "browser_fill",
        "Fill a text input or textarea. Requires user approval because text is being disclosed to the website. Password, file and hidden fields are blocked.",
        {"selector": {"type": "string"}, "value": {"type": "string"}},
        ["selector", "value"],
    ),
    _tool(
        "browser_select",
        "Choose an option in a select control. Requires user approval.",
        {"selector": {"type": "string"}, "value": {"type": "string"}},
        ["selector", "value"],
    ),
    _tool(
        "browser_press",
        "Press a key on a focused element. Enter and other action keys require user approval; basic navigation keys do not.",
        {"selector": {"type": "string"}, "key": {"type": "string"}},
        ["selector", "key"],
    ),
    _tool(
        "browser_screenshot",
        "Capture the current page as an image. Read-only.",
        {"full_page": {"type": "boolean", "default": False}},
        [],
    ),
    _tool("browser_back", "Navigate back one page. Read-only navigation.", {}, []),
    _tool(
        "browser_wait",
        "Wait for a CSS selector or a short duration (maximum 15 seconds).",
        {
            "selector": {"type": "string"},
            "timeout_ms": {"type": "integer", "minimum": 0, "maximum": 15000, "default": 1000},
        },
        [],
    ),
    _tool("browser_tabs", "List the current isolated browser tabs.", {}, []),
]


def _call_tool(name: str, args: dict[str, Any]) -> dict[str, Any]:
    runtime = _runtime()
    if name == "browser_navigate":
        result = runtime.call("navigate", {"url": _browser_url(args.get("url"))})
    elif name == "browser_snapshot":
        result = runtime.call("snapshot")
    elif name == "browser_click":
        meta = runtime.call("inspect", {"selector": args["selector"]})
        if _needs_click_approval(meta) and not _approval(name, args, meta):
            raise PermissionError(
                "This browser action was denied or its approval expired; it was not executed."
            )
        result = runtime.call("click", args)
    elif name == "browser_fill":
        meta = runtime.call("inspect", {"selector": args["selector"]})
        if meta.get("tag") not in {"input", "textarea"} or meta.get("type") in {"password", "file", "hidden"}:
            raise ValueError("Only ordinary text inputs and textareas can be filled.")
        if not _approval(name, args, meta):
            raise PermissionError("Text entry was denied or its approval expired; nothing was entered.")
        result = runtime.call("fill", args)
    elif name == "browser_select":
        meta = runtime.call("inspect", {"selector": args["selector"]})
        if meta.get("tag") != "select":
            raise ValueError("The selected element is not a select control.")
        if not _approval(name, args, meta):
            raise PermissionError("The selection was denied or its approval expired.")
        result = runtime.call("select", args)
    elif name == "browser_press":
        meta = runtime.call("inspect", {"selector": args["selector"]})
        key = str(args["key"]).upper().replace(" ", "")
        if key not in SAFE_KEYS and not _approval(name, args, meta):
            raise PermissionError("The key action was denied or its approval expired.")
        result = runtime.call("press", args)
    elif name == "browser_screenshot":
        result = runtime.call("screenshot", args)
        return {"content": [{"type": "image", "data": result["data"], "mimeType": result["mimeType"]}]}
    elif name == "browser_back":
        result = runtime.call("back")
    elif name == "browser_wait":
        result = runtime.call("wait", args)
    elif name == "browser_tabs":
        result = runtime.call("tabs")
    else:
        raise ValueError("Unknown browser tool.")
    return {"content": [{"type": "text", "text": json.dumps(result, ensure_ascii=False)}]}


def _send(message: dict[str, Any]) -> None:
    sys.stdout.write(json.dumps(message, ensure_ascii=False) + "\n")
    sys.stdout.flush()


def main() -> None:
    signal.signal(signal.SIGTERM, _shutdown)
    signal.signal(signal.SIGINT, _shutdown)
    tool_gate.init()
    for line in sys.stdin:
        try:
            message = json.loads(line)
            if not isinstance(message, dict):
                continue
            method = message.get("method")
            request_id = message.get("id")
            if method == "initialize":
                _send(
                    {
                        "jsonrpc": "2.0",
                        "id": request_id,
                        "result": {
                            "protocolVersion": "2025-03-26",
                            "capabilities": {"tools": {}},
                            "serverInfo": {
                                "name": "mycomind-playwright",
                                "title": "MycoMind Browser",
                                "version": "0.1.0",
                            },
                            "instructions": (
                                "Use this isolated, disposable Chromium browser for semantic DOM inspection and web interaction. "
                                "The browser has no personal profile, downloads or file uploads. Public HTTP(S) websites only; "
                                "private network destinations are blocked except the authenticated loopback bridge for this project's registered preview. "
                                "Open the current project's localhost preview URL through browser_navigate; MycoMind routes only its registered port. "
                                "Read-only page inspection is immediate. "
                                "Text entry, selections and consequential clicks pause in MycoMind's Approvals tab until the user decides."
                            ),
                        },
                    }
                )
            elif method == "tools/list":
                _send({"jsonrpc": "2.0", "id": request_id, "result": {"tools": TOOLS}})
            elif method == "tools/call":
                params = message.get("params") or {}
                try:
                    result = _call_tool(str(params.get("name") or ""), params.get("arguments") or {})
                    _send({"jsonrpc": "2.0", "id": request_id, "result": result})
                except Exception as exc:
                    _send(
                        {
                            "jsonrpc": "2.0",
                            "id": request_id,
                            "result": {
                                "isError": True,
                                "content": [{"type": "text", "text": str(exc)[:600]}],
                            },
                        }
                    )
            elif method and str(method).startswith("notifications/"):
                continue
            elif request_id is not None:
                _send(
                    {
                        "jsonrpc": "2.0",
                        "id": request_id,
                        "error": {"code": -32601, "message": "Method not found."},
                    }
                )
        except Exception:
            request_id = locals().get("message", {}).get("id")
            if request_id is not None:
                _send(
                    {
                        "jsonrpc": "2.0",
                        "id": request_id,
                        "error": {"code": -32603, "message": "MycoMind browser gateway failed safely."},
                    }
                )


if __name__ == "__main__":
    try:
        main()
    finally:
        if _RUNTIME is not None:
            _RUNTIME.close()
