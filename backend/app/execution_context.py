"""Shared identity and scope metadata for a MycoMind task execution.

The context is metadata, not an authorization token. Every adapter must still
enforce its own permissions and approval policy.
"""
from __future__ import annotations

import json
import os
import uuid
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

SCHEMA_VERSION = 1


def build_context(
    *,
    job_id: str,
    project_id: str,
    workspace_path: str | Path,
    conversation_id: str | None = None,
    parent_agent: str = "coordinator",
    current_agent: str = "coordinator",
    trace_id: str | None = None,
    approval_id: str | None = None,
) -> dict[str, Any]:
    return {
        "schema_version": SCHEMA_VERSION,
        "task_id": job_id,
        "job_id": job_id,
        "project_id": project_id,
        "workspace_path": str(Path(workspace_path).resolve()),
        "conversation_id": conversation_id,
        "parent_agent": parent_agent,
        "current_agent": current_agent,
        "trace_id": trace_id or str(uuid.uuid4()),
        "capability_scopes": [],
        "approval_id": approval_id,
        "created_at": datetime.now(UTC).isoformat(),
    }


def serialize(context: dict[str, Any]) -> str:
    return json.dumps(context, ensure_ascii=False, sort_keys=True)


def deserialize(raw: str | None) -> dict[str, Any]:
    if not raw:
        return {}
    try:
        value = json.loads(raw)
    except (TypeError, ValueError):
        return {}
    return value if isinstance(value, dict) else {}


def from_environment() -> dict[str, Any]:
    """Read non-secret task identity passed to child MCP adapter processes."""
    mapping = {
        "task_id": "MYCOMIND_TASK_ID",
        "job_id": "MYCOMIND_JOB_ID",
        "project_id": "MYCOMIND_PROJECT_ID",
        "workspace_path": "MYCOMIND_PROJECT_PATH",
        "conversation_id": "MYCOMIND_CONVERSATION_ID",
        "parent_agent": "MYCOMIND_PARENT_AGENT",
        "current_agent": "MYCOMIND_CURRENT_AGENT",
        "trace_id": "MYCOMIND_TRACE_ID",
    }
    return {key: os.environ[env_key] for key, env_key in mapping.items() if os.environ.get(env_key)}
