"""MycoMind approval-gated MCP bridge to the isolated legacy Manus tool registry."""

from __future__ import annotations

import json
import os
import re
import select
import subprocess
import sys
import time
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[2]
BACKEND_ROOT = Path(__file__).resolve().parents[1]
ROOT = PROJECT_ROOT
sys.path.insert(0, str(BACKEND_ROOT))
from app import capability_registry, capability_router, custom_tool_builder, tool_gate, tool_manager  # noqa: E402

LEGACY = Path(os.getenv("MYCOMIND_MANUS_ROOT", str(PROJECT_ROOT / "third_party" / "mycomind-manus-runtime"))).expanduser().resolve()
RUNTIME = LEGACY / "mycomind_tool_runtime.py"
PENDING_TIMEOUT = 900
DISABLED = {
    # These execute arbitrary code, run project lifecycle scripts, or bypass the
    # newer isolated browser/network controls. Use Codex/ GhostDesk instead.
    "bash",
    "python",
    "run_shell",
    "shell_kill",
    "http_request",
    "fetch_url",
    "research",
    "browser_click",
    "browser_close",
    "browser_console_exec",
    "browser_navigate",
    "browser_press_key",
    "browser_screenshot",
    "browser_scroll",
    "browser_type",
    "browser_view",
    "build_project",
    "build_app",
    "lint_project",
    "run_tests",
    "launch_app",
    "stop_app",
    "dev_server",
    "preview_app",
    "task",
    "delegate",
}
SENSITIVE = re.compile(r"(token|secret|password|authorization|cookie|api.?key|credential)", re.I)
PRIVATE_CONTENT = re.compile(r"^(content|body|code|prompt|message|text|value|markdown|data|command)$", re.I)


class Runtime:
    def __init__(self):
        env = os.environ.copy()
        env.update(
            {
                "WORKSPACE": os.getenv("MYCOMIND_PROJECT_PATH") or str(Path.home() / ".mycomind" / "tool-workspace"),
                "DATA_DIR": os.getenv("MYCOMIND_DATA_DIR") or str(Path.home() / ".mycomind" / "original-tools-data"),
                "PUBLIC_DIR": os.getenv("MYCOMIND_PUBLIC_DIR") or str(Path.home() / ".mycomind" / "original-tools-public"),
                "AGENT_MODE": "ask",
                "GATED_RISKS": "medium,high",
                "PYTHONPATH": str(LEGACY),
            }
        )
        for p in (
            Path(env["WORKSPACE"]),
            Path(env["DATA_DIR"]),
            Path(env["PUBLIC_DIR"]),
        ):
            p.mkdir(parents=True, exist_ok=True)
        self.proc = subprocess.Popen(
            [sys.executable, str(RUNTIME)],
            cwd=str(LEGACY),
            env=env,
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            text=True,
            bufsize=1,
        )
        self.seq = 0

    def call(self, method, params=None, timeout=180):
        if self.proc.poll() is not None:
            raise RuntimeError("Manus tool runtime stopped.")
        self.seq += 1
        rid = self.seq
        self.proc.stdin.write(
            json.dumps({"jsonrpc": "2.0", "id": rid, "method": method, "params": params or {}}) + chr(10)
        )
        self.proc.stdin.flush()
        ready, _, _ = select.select([self.proc.stdout], [], [], timeout)
        if not ready:
            raise TimeoutError("Manus tool runtime timed out.")
        line = self.proc.stdout.readline()
        if not line:
            raise RuntimeError("Manus tool runtime exited.")
        response = json.loads(line)
        if response.get("id") != rid:
            raise RuntimeError("Mismatched Manus runtime response.")
        if "error" in response:
            raise RuntimeError(response["error"].get("message", "Manus runtime error"))
        return response.get("result") or {}

    def close(self):
        if self.proc.poll() is None:
            self.proc.terminate()
            try:
                self.proc.wait(timeout=3)
            except subprocess.TimeoutExpired:
                self.proc.kill()


runtime = None


def get_runtime():
    global runtime
    if runtime is None or runtime.proc.poll() is not None:
        runtime = Runtime()
    return runtime


def safe_preview(name, args):
    safe = {}
    for k, v in args.items():
        if SENSITIVE.search(k):
            safe[k] = "[redacted]"
        elif isinstance(v, str):
            safe[k] = (
                f"[hidden text: {len(v)} characters]" if PRIVATE_CONTENT.search(k) or len(v) > 240 else v
            )
        else:
            safe[k] = v
    return json.dumps({"tool": name, "arguments": safe}, ensure_ascii=False)[:1000]


def tool_requires_approval(name: str, description: str) -> bool:
    if name in DISABLED:
        return False
    match = re.search(r"risk=(low|medium|high)", description)
    risk = match.group(1) if match else "high"
    return risk in {"medium", "high"}


def approval(name, args):
    req = tool_gate.create("manus:" + name, safe_preview(name, args))
    deadline = time.monotonic() + PENDING_TIMEOUT
    while time.monotonic() < deadline:
        state = tool_gate.get(req["id"])["status"]
        if state == "approved":
            return True
        if state in {"denied", "expired"}:
            return False
        time.sleep(0.5)
    try:
        tool_gate.decide(req["id"], "expired")
    except (KeyError, ValueError):
        pass
    return False


def handle(msg):
    method = msg.get("method")
    if method == "initialize":
        return {
            "protocolVersion": "2024-11-05",
            "capabilities": {"tools": {"listChanged": False}},
            "serverInfo": {"name": "mycomind-manus-tools-gateway", "version": "1.0.0"},
        }
    if method in {"notifications/initialized", "ping"}:
        return {}
    if method == "tools/list":
        result = get_runtime().call("tools/list")
        result["tools"] = [
            item
            for item in result.get("tools", [])
            if item["name"] not in DISABLED and tool_manager.is_enabled(item["name"])
        ]
        result["tools"].extend(custom_tool_builder.mcp_specs())
        result["tools"].extend([
            {
                "name": "mycomind_capabilities_recommend",
                "description": "Recommend the most relevant enabled MycoMind tools and platform capabilities for a task. Discovery only; this tool does not execute actions or grant permissions.",
                "inputSchema": {
                    "type": "object",
                    "properties": {
                        "task": {"type": "string", "description": "The user's task or desired outcome."},
                        "limit": {"type": "integer", "description": "Maximum recommendations (1-30)."},
                    },
                    "required": ["task"],
                },
            },
        ])
        return result
    if method == "tools/call":
        params = msg.get("params") or {}
        name = str(params.get("name") or "")
        args = params.get("arguments") or {}
        if name == "mycomind_capabilities_recommend":
            started = time.monotonic()
            try:
                registry = capability_registry.build_registry(tool_manager.catalog())
                result = capability_router.recommend(
                    str(args.get("task") or ""), registry, args.get("limit", 15)
                )
                tool_manager.record_run(
                    name, "success", int((time.monotonic() - started) * 1000)
                )
                return {
                    "content": [{"type": "text", "text": json.dumps(result, ensure_ascii=False)}],
                    "isError": False,
                }
            except Exception as exc:
                tool_manager.record_run(
                    name, "error", int((time.monotonic() - started) * 1000), str(exc)
                )
                raise
        if name.startswith("custom_"):
            started = time.monotonic()
            try:
                result = custom_tool_builder.execute(name, args)
                tool_manager.record_run(name, "success", int((time.monotonic() - started) * 1000))
                return {
                    "content": [{"type": "text", "text": json.dumps(result, ensure_ascii=False)}],
                    "isError": False,
                }
            except Exception as exc:
                tool_manager.record_run(name, "error", int((time.monotonic() - started) * 1000), str(exc))
                raise
        tools = {x["name"]: x for x in get_runtime().call("tools/list").get("tools", [])}
        if name in DISABLED or not tool_manager.is_enabled(name):
            raise PermissionError(
                f"{name} is disabled in the Manus compatibility layer; use MycoMind's isolated computer or Codex workflow instead."
            )
        spec = tools.get(name)
        if not spec:
            raise ValueError("Unknown Manus tool.")
        desc = spec.get("description", "")
        needs_gate = tool_requires_approval(name, desc)
        if needs_gate and not approval(name, args):
            tool_manager.record_run(name, "denied", 0, "Approval denied or expired")
            raise PermissionError(f"{name} was not executed because approval was denied or expired.")
        started = time.monotonic()
        try:
            result = get_runtime().call("tools/call", {"name": name, "arguments": args})
            tool_manager.record_run(name, "success", int((time.monotonic() - started) * 1000))
            return result
        except Exception as exc:
            tool_manager.record_run(name, "error", int((time.monotonic() - started) * 1000), str(exc))
            raise
    raise ValueError(f"Unsupported MCP method: {method}")


def main():
    for line in sys.stdin:
        try:
            msg = json.loads(line)
            try:
                result = handle(msg)
                response = {"jsonrpc": "2.0", "id": msg.get("id"), "result": result}
            except Exception as exc:
                response = {
                    "jsonrpc": "2.0",
                    "id": msg.get("id"),
                    "error": {"code": -32000, "message": f"{type(exc).__name__}: {exc}"},
                }
            if msg.get("id") is not None:
                sys.stdout.write(json.dumps(response, default=str) + chr(10))
                sys.stdout.flush()
        except Exception:
            continue


if __name__ == "__main__":
    try:
        main()
    finally:
        if runtime:
            runtime.close()
