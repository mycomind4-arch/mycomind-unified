"""Unified, descriptive inventory of MycoMind execution capabilities.

This registry is intentionally read-only in its first version. It does not execute
tools, alter permissions, or claim that optional services are currently healthy.
"""
from __future__ import annotations

from typing import Any

SURFACES: tuple[dict[str, Any], ...] = (
    {
        "id": "capabilities.router",
        "name": "Task-aware capability recommender",
        "domain": "orchestration",
        "adapter": "capability-router-mcp",
        "status": "available",
        "risk": "low",
        "description": "Ranks relevant enabled tools and platform surfaces for a task without executing them.",
        "operations": ["recommend_capabilities"],
        "requires_approval": "none",
        "context": ["task", "project", "job"],
        "verification": "unit-tested-and-api-smoke-tested",
    },
    {
        "id": "runtime.codex",
        "name": "Codex coordinator and specialists",
        "domain": "agents",
        "adapter": "codex-native",
        "status": "available",
        "risk": "medium",
        "description": "Primary reasoning, coding, and native specialist delegation runtime.",
        "operations": ["plan", "delegate", "edit_workspace", "run_tests", "review"],
        "requires_approval": "codex-policy",
        "context": ["project", "workspace", "conversation", "job"],
        "verification": "app-tested",
    },
    {
        "id": "computer.playwright",
        "name": "Isolated Playwright browser",
        "domain": "computer",
        "adapter": "mcp",
        "status": "conditional",
        "risk": "medium",
        "description": "Isolated Chromium browser automation; consequential interactions use approval gates.",
        "operations": ["navigate", "inspect", "screenshot", "click", "fill", "select", "press"],
        "requires_approval": "action-dependent",
        "context": ["job", "browser-session", "approval"],
        "verification": "unit-tested",
    },
    {
        "id": "computer.ghostdesk",
        "name": "GhostDesk virtual computer",
        "domain": "computer",
        "adapter": "mcp-proxy",
        "status": "conditional",
        "risk": "high",
        "description": "Isolated desktop interaction with a separate host-side approval proxy.",
        "operations": ["inspect_screen", "list_apps", "mouse", "keyboard", "desktop_control"],
        "requires_approval": "action-dependent",
        "context": ["job", "desktop-session", "approval"],
        "verification": "unit-tested",
    },
    {
        "id": "projects.workspace",
        "name": "Project and workspace management",
        "domain": "projects",
        "adapter": "mycomind-api",
        "status": "available",
        "risk": "medium",
        "description": "Create, import, inspect, and manage project workspaces and files.",
        "operations": ["list_projects", "create_project", "import_repository", "inspect_files"],
        "requires_approval": "operation-dependent",
        "context": ["project", "workspace"],
        "verification": "app-tested",
    },
    {
        "id": "jobs.execution",
        "name": "Persistent job manager",
        "domain": "orchestration",
        "adapter": "sqlite-job-manager",
        "status": "available",
        "risk": "low",
        "description": "Track jobs, progress, events, checkpoints, and cooperative pause/cancel requests.",
        "operations": ["create_job", "read_job", "list_jobs", "pause", "resume", "cancel", "checkpoint"],
        "requires_approval": "none",
        "context": ["project", "job"],
        "verification": "app-tested",
    },
    {
        "id": "approvals.policy",
        "name": "Approval and tool-gate services",
        "domain": "governance",
        "adapter": "sqlite-approval-ledgers",
        "status": "available",
        "risk": "high",
        "description": "Request, decide, and consume request-level and tool-level approvals.",
        "operations": ["request_approval", "approve", "deny", "expire", "consume"],
        "requires_approval": "user-decision",
        "context": ["project", "job", "capability", "arguments"],
        "verification": "unit-tested",
    },
    {
        "id": "library.catalog",
        "name": "Reusable library and package catalog",
        "domain": "knowledge",
        "adapter": "library-index",
        "status": "available",
        "risk": "low",
        "description": "Discover reusable engines, components, adapters, and staged project packages.",
        "operations": ["search_library", "inspect_package", "stage_package", "refresh_catalog"],
        "requires_approval": "operation-dependent",
        "context": ["project", "workspace"],
        "verification": "app-tested",
    },
    {
        "id": "preview.local",
        "name": "Local preview bridge",
        "domain": "development",
        "adapter": "preview-bridge",
        "status": "conditional",
        "risk": "low",
        "description": "Open and inspect registered local project previews.",
        "operations": ["start_preview", "inspect_preview", "stop_preview"],
        "requires_approval": "none",
        "context": ["project", "workspace", "preview-session"],
        "verification": "unit-tested",
    },
    {
        "id": "voice.transcription",
        "name": "Local voice transcription",
        "domain": "input",
        "adapter": "local-transcription",
        "status": "conditional",
        "risk": "low",
        "description": "Transcribe user-provided audio using the configured local transcription path.",
        "operations": ["transcribe_audio"],
        "requires_approval": "none",
        "context": ["conversation"],
        "verification": "unit-tested",
    },
)


def build_registry(tool_catalog: dict[str, Any] | None = None) -> dict[str, Any]:
    """Return normalized capability metadata without invoking any capability."""
    entries: list[dict[str, Any]] = [dict(item) for item in SURFACES]
    tool_catalog = tool_catalog or {}
    for tool in tool_catalog.get("tools", []):
        name = str(tool.get("name") or "")
        if not name:
            continue
        custom = bool(tool.get("custom"))
        entries.append({
            "id": ("custom." if custom else "manus.") + name,
            "name": name,
            "domain": str(tool.get("category") or "general").lower().replace(" ", "-"),
            "adapter": "custom-safe-operation" if custom else "manus-mcp",
            "status": "blocked" if tool.get("blocked") else ("available" if tool.get("enabled") else "disabled"),
            "risk": str(tool.get("risk") or "unknown").lower(),
            "description": str(tool.get("description") or ""),
            "operations": [str(tool.get("operation"))] if tool.get("operation") else [],
            "requires_approval": "metadata-driven" if str(tool.get("risk", "")).lower() in {"medium", "high"} else "none",
            "context": ["project", "job"],
            "verification": "catalogued-not-end-to-end-certified",
            "run_count": int(tool.get("run_count") or 0),
            "last_used": tool.get("last_used"),
            "source": "custom" if custom else "manus",
        })
    entries.sort(key=lambda item: (item["domain"], item["id"]))
    counts = {
        "total": len(entries),
        "available": sum(item["status"] == "available" for item in entries),
        "conditional": sum(item["status"] == "conditional" for item in entries),
        "disabled": sum(item["status"] == "disabled" for item in entries),
        "blocked": sum(item["status"] == "blocked" for item in entries),
    }
    return {
        "version": 1,
        "read_only": True,
        "capabilities": entries,
        "domains": sorted({item["domain"] for item in entries}),
        "summary": counts,
    }
