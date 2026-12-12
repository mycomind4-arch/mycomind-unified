#!/usr/bin/env python3
"""Local stdio-to-HTTP MCP proxy with a human approval checkpoint for desktop mutations."""

from __future__ import annotations

import json
import os
import sys
import time
import urllib.error
import urllib.request
from typing import Any

GHOSTDESK_URL = os.getenv("MYCOMIND_GHOSTDESK_URL", "http://127.0.0.1:3100/mcp")
GATE_URL = os.getenv("MYCOMIND_TOOL_GATE_URL", "http://127.0.0.1:4321")
TOKEN = os.getenv("MYCOMIND_GHOSTDESK_TOKEN", "")
SESSION_ID: str | None = None
PROTOCOL_VERSION = "2025-03-26"
READ_ONLY = {"screen_shot", "app_list", "app_running", "app_status", "mouse_move", "mouse_scroll"}
PENDING_TIMEOUT = 900


def _http(
    url: str, payload: dict[str, Any] | None = None, *, session: bool = False
) -> tuple[int, dict[str, str], bytes]:
    headers = {"Accept": "application/json, text/event-stream"}
    if payload is not None:
        headers["Content-Type"] = "application/json"
    if TOKEN:
        headers["Authorization"] = f"Bearer {TOKEN}"
    if session and SESSION_ID:
        headers["Mcp-Session-Id"] = SESSION_ID
        headers["MCP-Protocol-Version"] = PROTOCOL_VERSION
    request = urllib.request.Request(
        url,
        data=json.dumps(payload).encode() if payload is not None else None,
        headers=headers,
        method="POST" if payload is not None else "GET",
    )
    try:
        with urllib.request.urlopen(request, timeout=35) as response:
            return response.status, dict(response.headers.items()), response.read()
    except urllib.error.HTTPError as exc:
        return exc.code, dict(exc.headers.items()), exc.read()


def _decode_response(body: bytes) -> dict[str, Any] | None:
    if not body:
        return None
    text = body.decode("utf-8", errors="replace").strip()
    if text.startswith("data:") or "\nevent:" in text or "\ndata:" in text:
        data_lines = [line[5:].strip() for line in text.splitlines() if line.startswith("data:")]
        if data_lines:
            text = data_lines[-1]
    try:
        value = json.loads(text)
        return value if isinstance(value, dict) else None
    except ValueError:
        return {
            "jsonrpc": "2.0",
            "error": {"code": -32603, "message": "Upstream MCP returned an unreadable response."},
        }


def _upstream(message: dict[str, Any]) -> dict[str, Any] | None:
    global SESSION_ID, PROTOCOL_VERSION
    method = message.get("method", "")
    is_initialize = method == "initialize"
    status, headers, body = _http(GHOSTDESK_URL, message, session=not is_initialize)
    if is_initialize:
        SESSION_ID = headers.get("Mcp-Session-Id") or headers.get("mcp-session-id")
        result = _decode_response(body)
        if result and isinstance(result.get("result"), dict):
            PROTOCOL_VERSION = result["result"].get("protocolVersion", PROTOCOL_VERSION)
        return result
    if status >= 400:
        return _decode_response(body) or {
            "jsonrpc": "2.0",
            "id": message.get("id"),
            "error": {"code": -32000, "message": f"GhostDesk returned HTTP {status}."},
        }
    return _decode_response(body)


def _preview(tool: str, args: dict[str, Any]) -> str:
    # Never store arbitrary argument payloads: typed text can contain passwords or private data.
    safe: dict[str, Any] = {}
    for key, value in args.items():
        if key.casefold() in {"text", "value", "content", "password", "token", "secret"}:
            rendered = str(value)
            safe[key] = f"[hidden text: {len(rendered)} characters]"
        elif isinstance(value, (str, int, float, bool)) or value is None:
            safe[key] = value
        elif isinstance(value, list):
            safe[key] = f"[{len(value)} items]"
        elif isinstance(value, dict):
            safe[key] = "[structured value]"
    return json.dumps(safe, ensure_ascii=False)


def _request_gate(tool: str, args: dict[str, Any]) -> str:
    payload = {"tool_name": tool, "preview": _preview(tool, args)}
    status, _, body = _http(GATE_URL + "/api/tool-gate/requests", payload)
    response = _decode_response(body) or {}
    if status >= 400 or not response.get("id"):
        raise RuntimeError("MycoMind approval gateway is unavailable.")
    return str(response["id"])


def _wait_for_decision(request_id: str) -> str:
    deadline = time.monotonic() + PENDING_TIMEOUT
    while time.monotonic() < deadline:
        status, _, body = _http(GATE_URL + "/api/tool-gate/requests/" + request_id)
        result = _decode_response(body) or {}
        decision = result.get("status")
        if decision in {"approved", "denied"}:
            return decision
        if status >= 400:
            return "denied"
        time.sleep(1)
    _http(GATE_URL + "/api/tool-gate/requests/" + request_id + "/expired", {})
    return "expired"


def handle(message: dict[str, Any]) -> dict[str, Any] | None:
    method = message.get("method", "")
    if method.startswith("notifications/"):
        _upstream(message)
        return None
    if method == "tools/call":
        params = message.get("params") or {}
        tool = str(params.get("name") or "")
        if tool not in READ_ONLY:
            args = params.get("arguments") or {}
            try:
                request_id = _request_gate(tool, args)
                decision = _wait_for_decision(request_id)
            except Exception:
                decision = "denied"
            if decision != "approved":
                reason = (
                    "The user denied this desktop action."
                    if decision == "denied"
                    else "Desktop action approval expired or the approval gateway was unavailable."
                )
                return {
                    "jsonrpc": "2.0",
                    "id": message.get("id"),
                    "error": {"code": -32003, "message": reason},
                }
    return _upstream(message)


def main() -> None:
    for line in sys.stdin:
        try:
            message = json.loads(line)
            if not isinstance(message, dict):
                continue
            response = handle(message)
            if response is not None and "id" in message:
                sys.stdout.write(json.dumps(response, ensure_ascii=False) + "\n")
                sys.stdout.flush()
        except Exception:
            message_id = locals().get("message", {}).get("id")
            if message_id is not None:
                sys.stdout.write(
                    json.dumps(
                        {
                            "jsonrpc": "2.0",
                            "id": message_id,
                            "error": {"code": -32603, "message": "MycoMind desktop gateway failed safely."},
                        }
                    )
                    + "\n"
                )
                sys.stdout.flush()


if __name__ == "__main__":
    main()
