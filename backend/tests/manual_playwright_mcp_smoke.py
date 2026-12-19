from __future__ import annotations

import json
import os
import subprocess
import sys
import time
from pathlib import Path

from app import mycomind_builder, tool_gate


def main() -> None:
    proc = subprocess.Popen(
        [sys.executable, "app/playwright_mcp.py"],
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        bufsize=1,
        cwd=str(Path(__file__).resolve().parents[1]),
    )
    sequence = 0

    def send(method: str, params: dict | None = None) -> dict:
        nonlocal sequence
        sequence += 1
        assert proc.stdin and proc.stdout
        proc.stdin.write(
            json.dumps(
                {
                    "jsonrpc": "2.0",
                    "id": sequence,
                    "method": method,
                    "params": params or {},
                }
            )
            + "\n"
        )
        proc.stdin.flush()
        line = proc.stdout.readline()
        if not line:
            raise RuntimeError("Browser MCP exited: " + (proc.stderr.read()[-1000:] if proc.stderr else ""))
        result = json.loads(line)
        if result.get("error"):
            raise RuntimeError(result["error"])
        return result

    def call_tool(name: str, args: dict | None = None) -> dict:
        return send("tools/call", {"name": name, "arguments": args or {}})["result"]

    def wait_for_approval(tool_name: str) -> dict:
        for _ in range(100):
            pending = next(
                (item for item in tool_gate.list_requests("pending") if item["tool_name"] == tool_name),
                None,
            )
            if pending:
                return pending
            time.sleep(0.1)
        raise RuntimeError(f"No pending approval was created for {tool_name}")

    try:
        initialized = send(
            "initialize",
            {
                "protocolVersion": "2025-03-26",
                "capabilities": {},
                "clientInfo": {"name": "mycomind-playwright-smoke", "version": "0.1"},
            },
        )
        print("initialize:", initialized["result"]["serverInfo"]["name"], flush=True)
        assert proc.stdin
        proc.stdin.write(json.dumps({"jsonrpc": "2.0", "method": "notifications/initialized"}) + "\n")
        proc.stdin.flush()
        tools = send("tools/list")["result"]["tools"]
        print("tool_count:", len(tools), flush=True)

        project_id = os.getenv("MYCOMIND_PROJECT_ID", "")
        if project_id:
            project = mycomind_builder.get_project(project_id)
            preview_url = f"http://127.0.0.1:{project['preview_port']}"
            preview = call_tool("browser_navigate", {"url": preview_url})
            preview_data = json.loads(preview["content"][0]["text"])
            print("project_preview:", preview_data["status"], preview_data["title"], flush=True)
            other_project = call_tool(
                "browser_navigate",
                {
                    "url": "http://host.docker.internal:4324/p/appeal-mail/4310/",
                },
            )
            print("other_project_bridge_blocked:", other_project.get("isError", False), flush=True)
            if not other_project.get("isError", False):
                raise RuntimeError("The browser unexpectedly opened another project's preview.")

        nav = call_tool("browser_navigate", {"url": "https://example.com"})
        print("navigate:", nav["content"][0]["text"][:180], flush=True)
        snap = json.loads(call_tool("browser_snapshot")["content"][0]["text"])
        print("snapshot:", snap["title"], "interactive elements:", len(snap["elements"]), flush=True)
        anchor = next((item for item in snap["elements"] if item["tag"] == "a"), None)
        if anchor:
            click = call_tool("browser_click", {"selector": anchor["selector"]})
            print("ordinary_link_click:", click["content"][0]["text"][:160], flush=True)

        call_tool("browser_navigate", {"url": "https://httpbin.org/forms/post"})
        form = json.loads(call_tool("browser_snapshot")["content"][0]["text"])
        field = next((item for item in form["elements"] if item.get("name") == "custname"), None)
        submit = next((item for item in form["elements"] if item["tag"] == "button"), None)
        if not field:
            raise RuntimeError("The public sample form did not expose its custname field.")
        fill_id = sequence + 1
        assert proc.stdin and proc.stdout
        proc.stdin.write(
            json.dumps(
                {
                    "jsonrpc": "2.0",
                    "id": fill_id,
                    "method": "tools/call",
                    "params": {
                        "name": "browser_fill",
                        "arguments": {
                            "selector": field["selector"],
                            "value": "MycoMind approval test",
                        },
                    },
                }
            )
            + "\n"
        )
        proc.stdin.flush()
        sequence = fill_id
        fill_request = wait_for_approval("browser_fill")
        print(
            "fill_approval:",
            fill_request["status"],
            "value redacted:",
            "MycoMind approval test" not in fill_request["preview"],
            flush=True,
        )
        tool_gate.decide(fill_request["id"], "approved")
        fill_result = json.loads(proc.stdout.readline())
        print(
            "fill_executed:",
            fill_result.get("id") == fill_id,
            "isError:",
            fill_result.get("result", {}).get("isError", False),
            flush=True,
        )

        if submit:
            click_id = fill_id + 1
            proc.stdin.write(
                json.dumps(
                    {
                        "jsonrpc": "2.0",
                        "id": click_id,
                        "method": "tools/call",
                        "params": {"name": "browser_click", "arguments": {"selector": submit["selector"]}},
                    }
                )
                + "\n"
            )
            proc.stdin.flush()
            sequence = click_id
            click_request = wait_for_approval("browser_click")
            print("submit_approval:", click_request["status"], flush=True)
            tool_gate.decide(click_request["id"], "denied")
            denied = json.loads(proc.stdout.readline())
            print("submit_denied:", denied.get("result", {}).get("isError", False), flush=True)

        screenshot = call_tool("browser_screenshot")
        image = screenshot["content"][0]
        print(
            "screenshot:", image["type"], image["mimeType"], "base64 chars:", len(image["data"]), flush=True
        )
        blocked = call_tool("browser_navigate", {"url": "http://127.0.0.1:4321"})
        blocked_text = blocked.get("content", [{}])[0].get("text", "")
        print(
            "unregistered_local_port_blocked:",
            blocked.get("isError", False) and "registered local preview port" in blocked_text,
            flush=True,
        )
        if not blocked.get("isError", False):
            raise RuntimeError("An unregistered local port was unexpectedly allowed.")
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=8)
        except subprocess.TimeoutExpired:
            proc.kill()


if __name__ == "__main__":
    main()
