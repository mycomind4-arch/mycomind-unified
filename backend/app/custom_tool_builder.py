"""Safe declarative custom-tool builder. No user-supplied code or eval is executed."""

from __future__ import annotations

import json
import os
import re
import sqlite3
import time
from pathlib import Path
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parents[2]
DATA = Path(os.getenv("MYCOMIND_BACKEND_DATA_DIR", str(Path.home() / ".mycomind" / "backend"))).expanduser().resolve()
DB = DATA / "custom-tools.sqlite3"
OPERATIONS = {
    "text_stats": {
        "description": "Count characters, words, and lines in supplied text.",
        "fields": {"text": {"type": "string"}},
        "required": ["text"],
        "risk": "low",
    },
    "slugify": {
        "description": "Convert a supplied title into a URL-safe slug.",
        "fields": {"text": {"type": "string"}},
        "required": ["text"],
        "risk": "low",
    },
    "json_validate": {
        "description": "Validate JSON text and return its parsed top-level type and formatted JSON.",
        "fields": {"json_text": {"type": "string"}},
        "required": ["json_text"],
        "risk": "low",
    },
    "csv_preview": {
        "description": "Parse CSV text and return a bounded preview of rows and columns.",
        "fields": {"csv_text": {"type": "string"}, "limit": {"type": "integer"}},
        "required": ["csv_text"],
        "risk": "low",
    },
}


def connect():
    DATA.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB)
    conn.row_factory = sqlite3.Row
    conn.execute("""
        CREATE TABLE IF NOT EXISTS custom_tools (
            name TEXT PRIMARY KEY,
            description TEXT NOT NULL,
            operation TEXT NOT NULL,
            input_schema TEXT NOT NULL,
            risk TEXT NOT NULL,
            enabled INTEGER NOT NULL DEFAULT 1,
            created_at REAL NOT NULL
        )
    """)
    conn.commit()
    return conn


def _normalize_name(value: str) -> str:
    name = re.sub(r"[^a-z0-9_]+", "_", value.strip().lower()).strip("_")
    if not re.fullmatch(r"[a-z][a-z0-9_]{2,47}", name):
        raise ValueError(
            "Tool names must be 3–48 characters, start with a letter, and contain only letters, numbers, and underscores."
        )
    return "custom_" + name


def _validate_schema(schema: Any, operation: str) -> dict:
    if operation not in OPERATIONS:
        raise ValueError("Unsupported operation. Custom tools can only use the built-in safe operations.")
    expected = OPERATIONS[operation]
    if not isinstance(schema, dict) or set(schema) != set(expected["fields"]):
        raise ValueError("Input fields must exactly match the selected operation's supported fields.")
    for field, spec in schema.items():
        if not isinstance(spec, dict) or spec.get("type") != expected["fields"][field]["type"]:
            raise ValueError(f"Invalid type for field {field}.")
    return {
        "type": "object",
        "properties": schema,
        "required": expected["required"],
        "additionalProperties": False,
    }


def create_tool(name: str, description: str, operation: str, input_schema: dict) -> dict:
    normalized = _normalize_name(name)
    description = description.strip()
    if not description or len(description) > 240:
        raise ValueError("Description must contain 1–240 characters.")
    schema = _validate_schema(input_schema, operation)
    with connect() as conn:
        if conn.execute("SELECT 1 FROM custom_tools WHERE name=?", (normalized,)).fetchone():
            raise ValueError("A tool with that name already exists.")
        conn.execute(
            "INSERT INTO custom_tools(name,description,operation,input_schema,risk,enabled,created_at) VALUES(?,?,?,?,?,1,?)",
            (
                normalized,
                description,
                operation,
                json.dumps(schema),
                OPERATIONS[operation]["risk"],
                time.time(),
            ),
        )
    return get_tool(normalized)


def get_tool(name: str) -> dict:
    with connect() as conn:
        row = conn.execute("SELECT * FROM custom_tools WHERE name=?", (name,)).fetchone()
    if not row:
        raise KeyError(name)
    item = dict(row)
    item["input_schema"] = json.loads(item["input_schema"])
    item["enabled"] = bool(item["enabled"])
    return item


def list_tools() -> list[dict]:
    with connect() as conn:
        rows = conn.execute("SELECT * FROM custom_tools ORDER BY created_at DESC").fetchall()
    result = []
    for row in rows:
        item = dict(row)
        item["input_schema"] = json.loads(item["input_schema"])
        item["enabled"] = bool(item["enabled"])
        result.append(item)
    return result


def update_tool(name: str, enabled: bool) -> dict:
    with connect() as conn:
        cur = conn.execute("UPDATE custom_tools SET enabled=? WHERE name=?", (int(enabled), name))
        if not cur.rowcount:
            raise KeyError(name)
    return get_tool(name)


def delete_tool(name: str) -> None:
    with connect() as conn:
        cur = conn.execute("DELETE FROM custom_tools WHERE name=?", (name,))
        if not cur.rowcount:
            raise KeyError(name)


def execute(name: str, arguments: dict) -> dict:
    import csv
    import io

    tool = get_tool(name)
    if not tool["enabled"]:
        raise PermissionError("Custom tool is disabled.")
    schema = tool["input_schema"]
    if not isinstance(arguments, dict) or set(arguments) - set(schema["properties"]):
        raise ValueError("Unexpected or invalid arguments.")
    for field in schema["required"]:
        if field not in arguments:
            raise ValueError(f"Missing required field: {field}")
    for field, value in arguments.items():
        expected = schema["properties"][field]["type"]
        if expected == "string" and not isinstance(value, str):
            raise ValueError(f"{field} must be text.")
        if expected == "integer" and (not isinstance(value, int) or isinstance(value, bool)):
            raise ValueError(f"{field} must be an integer.")
        if isinstance(value, str) and len(value) > 100_000:
            raise ValueError(f"{field} exceeds the 100,000 character limit.")
    operation = tool["operation"]
    if operation == "text_stats":
        text = arguments["text"]
        return {
            "characters": len(text),
            "words": len(text.split()),
            "lines": len(text.splitlines()) or (1 if text else 0),
        }
    if operation == "slugify":
        text = arguments["text"].strip().lower()
        return {"slug": re.sub(r"[^a-z0-9]+", "-", text).strip("-")[:160]}
    if operation == "json_validate":
        parsed = json.loads(arguments["json_text"])
        return {
            "valid": True,
            "top_level_type": type(parsed).__name__,
            "formatted": json.dumps(parsed, indent=2, ensure_ascii=False)[:20_000],
        }
    if operation == "csv_preview":
        rows = list(csv.reader(io.StringIO(arguments["csv_text"])))
        limit = max(1, min(arguments.get("limit", 10), 50))
        return {
            "row_count": max(0, len(rows) - 1),
            "column_count": len(rows[0]) if rows else 0,
            "preview": rows[:limit],
        }
    raise ValueError("Operation is not supported.")


def mcp_specs() -> list[dict]:
    return [
        {
            "name": tool["name"],
            "description": f"[category=custom risk={tool['risk']}] {tool['description']}",
            "inputSchema": tool["input_schema"],
        }
        for tool in list_tools()
        if tool["enabled"]
    ]
