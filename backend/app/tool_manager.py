"""Persistent catalog, enable/disable preferences, and execution history for Manus tools."""

from __future__ import annotations

import json
import os
import sqlite3
import time
from pathlib import Path
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parents[2]
DATA = Path(os.getenv("MYCOMIND_BACKEND_DATA_DIR", str(Path.home() / ".mycomind" / "backend"))).expanduser().resolve()
CONFIG = DATA / "tool-manager.json"
DB = DATA / "tool-manager.sqlite3"


def _connect():
    DATA.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB)
    conn.row_factory = sqlite3.Row
    conn.execute("""
        CREATE TABLE IF NOT EXISTS tool_runs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            tool_name TEXT NOT NULL,
            status TEXT NOT NULL,
            duration_ms INTEGER NOT NULL DEFAULT 0,
            error TEXT,
            created_at REAL NOT NULL,
            project_id TEXT,
            job_id TEXT,
            trace_id TEXT
        )
    """)
    columns = {row[1] for row in conn.execute("PRAGMA table_info(tool_runs)").fetchall()}
    for name in ("project_id", "job_id", "trace_id"):
        if name not in columns:
            conn.execute(f"ALTER TABLE tool_runs ADD COLUMN {name} TEXT")
    conn.commit()
    return conn


def settings() -> dict[str, Any]:
    try:
        data = json.loads(CONFIG.read_text())
        return data if isinstance(data, dict) else {}
    except (OSError, json.JSONDecodeError):
        return {}


def is_enabled(name: str, default: bool = True) -> bool:
    return settings().get("overrides", {}).get(name, default) is not False


def set_enabled(name: str, enabled: bool) -> dict:
    data = settings()
    overrides = data.setdefault("overrides", {})
    overrides[name] = bool(enabled)
    DATA.mkdir(parents=True, exist_ok=True)
    temp = CONFIG.with_suffix(".tmp")
    temp.write_text(json.dumps(data, indent=2) + "\n")
    temp.replace(CONFIG)
    return {"name": name, "enabled": bool(enabled)}


def record_run(name: str, status: str, duration_ms: int, error: str | None = None) -> None:
    from . import execution_context

    context = execution_context.from_environment()
    with _connect() as conn:
        conn.execute(
            """INSERT INTO tool_runs(
                tool_name,status,duration_ms,error,created_at,project_id,job_id,trace_id
            ) VALUES(?,?,?,?,?,?,?,?)""",
            (
                name, status, max(0, int(duration_ms)), (error or "")[:300] or None, time.time(),
                context.get("project_id"), context.get("job_id"), context.get("trace_id"),
            ),
        )


def catalog() -> dict:
    from . import manus_tools_mcp

    result = manus_tools_mcp.get_runtime().call("tools/list")
    from . import custom_tool_builder

    rows = []
    with _connect() as conn:
        counts = {
            row["tool_name"]: dict(row)
            for row in conn.execute(
                "SELECT tool_name, COUNT(*) AS total, MAX(created_at) AS last_used "
                "FROM tool_runs GROUP BY tool_name"
            )
        }
    overrides = settings().get("overrides", {})
    for item in result.get("tools", []):
        name = item["name"]
        desc = item.get("description", "")
        category = "general"
        risk = "high"
        for key in ("category", "risk"):
            import re

            match = re.search(rf"{key}=([a-zA-Z0-9_-]+)", desc)
            if match:
                if key == "category":
                    category = match.group(1).replace("_", " ").title()
                else:
                    risk = match.group(1)
        blocked = name in manus_tools_mcp.DISABLED
        enabled = not blocked and overrides.get(name, True) is not False
        stat = counts.get(name, {})
        rows.append(
            {
                "name": name,
                "description": desc.split("] ", 1)[-1],
                "category": category,
                "risk": risk,
                "enabled": enabled,
                "blocked": blocked,
                "run_count": stat.get("total", 0),
                "last_used": stat.get("last_used"),
            }
        )
    for item in custom_tool_builder.list_tools():
        stat = counts.get(item["name"], {})
        rows.append(
            {
                "name": item["name"],
                "description": item["description"],
                "category": "Custom",
                "risk": item["risk"],
                "enabled": item["enabled"],
                "blocked": False,
                "run_count": stat.get("total", 0),
                "last_used": stat.get("last_used"),
                "custom": True,
                "operation": item["operation"],
            }
        )
    rows.sort(key=lambda row: (row["category"].lower(), row["name"]))
    with _connect() as conn:
        total_runs = conn.execute("SELECT COUNT(*) FROM tool_runs").fetchone()[0]
        history = [
            dict(row)
            for row in conn.execute(
                "SELECT tool_name,status,duration_ms,error,created_at,project_id,job_id,trace_id FROM tool_runs "
                "ORDER BY id DESC LIMIT 30"
            )
        ]
    categories = sorted({row["category"] for row in rows})
    return {
        "tools": rows,
        "categories": categories,
        "summary": {
            "total": len(rows),
            "available": sum(row["enabled"] for row in rows),
            "disabled": sum(not row["enabled"] and not row["blocked"] for row in rows),
            "blocked": sum(row["blocked"] for row in rows),
            "runs": total_runs,
        },
        "history": history,
    }


def update_tool(name: str, enabled: bool) -> dict:
    from . import custom_tool_builder, manus_tools_mcp

    if name.startswith("custom_"):
        return custom_tool_builder.update_tool(name, enabled)
    available = manus_tools_mcp.get_runtime().call("tools/list").get("tools", [])
    if name in manus_tools_mcp.DISABLED or name not in {item["name"] for item in available}:
        raise ValueError("This legacy tool is restricted and cannot be enabled from the catalog.")
    return set_enabled(name, enabled)


def close_runtime() -> None:
    from . import manus_tools_mcp

    if manus_tools_mcp.runtime is not None:
        manus_tools_mcp.runtime.close()
        manus_tools_mcp.runtime = None
