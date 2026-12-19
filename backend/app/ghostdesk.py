from __future__ import annotations

import json
import os
import secrets
import shutil
import subprocess
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[2]
DATA_DIR = Path(os.getenv("MYCOMIND_GHOSTDESK_DATA_DIR", str(Path.home() / ".mycomind" / "ghostdesk"))).expanduser().resolve()
CONFIG_PATH = DATA_DIR / "ghostdesk.json"
CONTAINER = "mycomind-ghostdesk-experiment"
IMAGE = "ghcr.io/yv17labs/ghostdesk:latest"
MCP_PORT = 3101
DESKTOP_PORT = 6181
MCP_URL = f"http://127.0.0.1:{MCP_PORT}/mcp"
DESKTOP_URL = f"http://127.0.0.1:{DESKTOP_PORT}/"
MEMORY_LIMIT = "2g"


def _run(args: list[str], timeout: int = 20) -> subprocess.CompletedProcess[str]:
    docker = shutil.which("docker")
    if not docker:
        raise RuntimeError("Docker CLI is not installed. Install or open Docker Desktop first.")
    try:
        result = subprocess.run([docker, *args], capture_output=True, text=True, timeout=timeout, check=False)
    except subprocess.TimeoutExpired as exc:
        raise RuntimeError(f"Docker command timed out: {args[0]}") from exc
    if result.returncode:
        detail = (result.stderr or result.stdout).strip()
        raise RuntimeError(detail[-1200:] or f"Docker {args[0]} failed.")
    return result


def _config() -> dict[str, Any]:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    try:
        config = json.loads(CONFIG_PATH.read_text())
        if config.get("token"):
            return config
    except (OSError, ValueError):
        pass
    config = {"token": secrets.token_urlsafe(40)}
    CONFIG_PATH.write_text(json.dumps(config, indent=2) + "\n")
    try:
        CONFIG_PATH.chmod(0o600)
    except OSError:
        pass
    return config


def _container_state() -> str:
    result = _run(["inspect", "-f", "{{.State.Status}}", CONTAINER], timeout=8)
    return result.stdout.strip()


def status() -> dict[str, Any]:
    docker_available = bool(shutil.which("docker"))
    if not docker_available:
        return {
            "available": False,
            "installed": False,
            "running": False,
            "state": "docker-missing",
            "mcp_url": MCP_URL,
            "desktop_url": DESKTOP_URL,
        }
    try:
        _run(["info", "--format", "{{.ServerVersion}}"], timeout=8)
    except RuntimeError as exc:
        return {
            "available": False,
            "installed": True,
            "running": False,
            "state": "docker-offline",
            "message": str(exc),
            "mcp_url": MCP_URL,
            "desktop_url": DESKTOP_URL,
        }
    try:
        state = _container_state()
    except RuntimeError:
        state = "not-created"
    running = state == "running"
    health = False
    if running:
        try:
            request = urllib.request.Request(f"http://127.0.0.1:{MCP_PORT}/health/live")
            with urllib.request.urlopen(request, timeout=2) as response:
                health = response.status == 200
        except (OSError, urllib.error.URLError):
            pass
    return {
        "available": True,
        "installed": True,
        "running": running,
        "healthy": health,
        "state": state,
        "mcp_url": MCP_URL,
        "desktop_url": DESKTOP_URL,
        "container": CONTAINER,
        "image": IMAGE,
        "memory_limit": MEMORY_LIMIT,
    }


def start() -> dict[str, Any]:
    current = status()
    if not current["available"]:
        raise RuntimeError(current.get("message") or "Docker Desktop is not available.")
    if current["running"]:
        return status()
    token = _config()["token"]
    if current["state"] == "not-created":
        try:
            _run(["image", "inspect", IMAGE], timeout=8)
            image_present = True
        except RuntimeError:
            image_present = False
        if not image_present:
            free_bytes = shutil.disk_usage(ROOT).free
            if free_bytes < 3 * 1024**3:
                raise RuntimeError(
                    "Less than 3 GB of free disk space is available. Free space before pulling GhostDesk."
                )
            _run(["pull", IMAGE], timeout=180)
        _run(
            [
                "run",
                "-d",
                "--name",
                CONTAINER,
                "--restart",
                "unless-stopped",
                "--memory",
                MEMORY_LIMIT,
                "--memory-swap",
                MEMORY_LIMIT,
                "--cpus",
                "1.5",
                "--shm-size",
                "1g",
                "--pids-limit",
                "512",
                "--publish",
                f"127.0.0.1:{MCP_PORT}:3000",
                "--publish",
                f"127.0.0.1:{DESKTOP_PORT}:6080",
                "--volume",
                "mycomind-ghostdesk-home-experiment:/home/agent",
                "--env",
                f"GHOSTDESK_AUTH__TOKEN={token}",
                "--env",
                "GHOSTDESK_IDLE__TIMEOUT_SECS=0",
                IMAGE,
            ],
            timeout=45,
        )
    else:
        _run(["start", CONTAINER], timeout=20)
    return status()


def stop() -> dict[str, Any]:
    current = status()
    if current["state"] not in {"not-created", "docker-missing", "docker-offline"}:
        _run(["stop", "--time", "10", CONTAINER], timeout=20)
    return status()


def mcp_config() -> dict[str, Any]:
    token = _config()["token"]
    return {"url": MCP_URL, "token": token}


def logs() -> str:
    current = status()
    if current["state"] in {"not-created", "docker-missing", "docker-offline"}:
        return ""
    return _run(["logs", "--tail", "80", CONTAINER], timeout=8).stdout
