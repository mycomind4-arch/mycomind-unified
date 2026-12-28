"""Adaptive, task-sized native subagent orchestration policy.

This module plans concurrency; the selected provider runtime performs delegation when it supports native specialists.
It does not pretend to spawn agents or grant permissions.
"""
from __future__ import annotations

import re
from typing import Any

DIMENSIONS = {
    "research": ("research", "competitor", "sources", "market", "investigate", "compare", "audit"),
    "implementation": ("build", "implement", "create", "develop", "refactor", "integrate", "feature"),
    "verification": ("test", "verify", "qa", "review", "validate", "benchmark", "security"),
    "content": ("write", "document", "report", "summarize", "presentation", "spreadsheet"),
    "data": ("dataset", "records", "documents", "files", "repositories", "repos", "websites", "pages", "competitors", "products"),
    "publishing": ("book", "books", "manuscript", "manuscripts", "publishing", "publish", "portfolio", "kdp", "epub", "isbn", "cover", "typeset"),
}
BULK = re.compile(r"\b(\d{2,}|many|multiple|all|every|across|batch|bulk)\b", re.I)


def plan_swarm(task: str) -> dict[str, Any]:
    """Recommend a conservative concurrency ceiling from independent work signals."""
    text = " ".join(str(task or "").lower().split())
    if not text:
        raise ValueError("A task description is required.")
    # Negative action lists describe safety constraints, not requested workstreams.
    intent_text = re.sub(
        r"\b(?:do not|don't|never|avoid)(?:\s+want\s+to)?\s+"
        r"(?:modify|create|delete|write|build|implement|refactor|fix|change|edit|update|generate|produce|develop|integrate|repair|design|make|code|debug|patch)\b"
        r"(?:\s*,?\s*(?:or|and)?\s*"
        r"(?:modify|create|delete|write|build|implement|refactor|fix|change|edit|update|generate|produce|develop|integrate|repair|design|make|code|debug|patch)\b)*",
        " ",
        text,
    )
    matched = [name for name, words in DIMENSIONS.items() if any(w in intent_text for w in words)]
    bulk = bool(BULK.search(intent_text))
    complexity = len(matched) + (2 if bulk else 0)
    specialist_map = {
        'research': ('mycomind_researcher', 'Researcher', 'Collect independent, source-grounded findings and counter-evidence.'),
        'implementation': ('mycomind_developer', 'Developer', 'Own one isolated implementation workstream and add focused tests.'),
        'verification': ('mycomind_qa_reviewer', 'QA Reviewer', 'Independently inspect acceptance criteria, behavior and regressions without editing.'),
        'content': ('mycomind_content_strategist', 'Content Strategist', 'Structure the requested written deliverable and verify claims against supplied evidence.'),
        'data': ('mycomind_library_curator', 'Library Curator', 'Find compatible reusable packages, datasets and source assets; report provenance and constraints.'),
        'publishing': ('mycomind_publishing_manager', 'Publishing Manager', 'Coordinate manuscript preparation, production validation and portfolio handoff.')
    }
    suggested_specialists = [
        {'agent': specialist_map[dimension][0], 'name': specialist_map[dimension][1], 'workstream': dimension, 'objective': specialist_map[dimension][2]}
        for dimension in matched if dimension in specialist_map
    ]
    if 'security' in intent_text or 'permission' in intent_text or 'credential' in intent_text:
        suggested_specialists.append({'agent': 'mycomind_security_reviewer', 'name': 'Security Reviewer', 'workstream': 'security', 'objective': 'Independently review trust boundaries, secrets, authorization and unsafe execution.'})
    if "publishing" in matched:
        cap, mode = 5, "publishing-swarm"
    elif complexity <= 1 and not bulk:
        cap, mode = 1, "single-agent"
    elif complexity <= 2:
        cap, mode = 2, "small-parallel"
    elif complexity <= 3:
        cap, mode = 3, "balanced-swarm"
    elif complexity <= 5:
        cap, mode = 4, "wide-swarm"
    else:
        cap, mode = 6, "large-swarm"
    return {
        "mode": mode,
        "max_concurrent_agents": cap,
        "suggested_workstreams": matched,
        "suggested_specialists": suggested_specialists[:6],
        "bulk_work_detected": bulk,
        "parallelism_reason": (
            "Parallelize only independent work that shortens the critical path; "
            "keep dependent steps ordered and avoid spawning agents for activity alone."
        ),
        "execution_performed": False,
        "runtime": "codex-native-subagents",
    }


def coordinator_instructions(plan: dict[str, Any]) -> str:
    """Give the coordinator an adaptive delegation contract for this task."""
    cap = int(plan["max_concurrent_agents"])
    workstreams = ", ".join(plan.get("suggested_workstreams") or []) or "none identified"
    return f"""ADAPTIVE SWARM POLICY
Task sizing recommendation: {plan['mode']}; maximum concurrent specialist threads for this run: {cap}.
Potential independent workstreams: {workstreams}.
Suggested specialist matches: {', '.join(item['name'] + ' (' + item['workstream'] + ')' for item in plan.get('suggested_specialists', [])) or 'none; remain coordinator-led'}.
These are recommendations, not mandatory spawns. Assign only specialists whose independent output shortens the critical path or materially improves quality. Give each a narrow objective, acceptance criteria and explicit read-only/writer boundary.
You are the accountable coordinator. Decide whether delegation is actually useful.
Create temporary, task-specific specialist assignments when the task needs expertise or independent parallel work; do not force the permanent roster onto every task. Give each specialist a narrow objective, relevant context only, expected artifact/answer, and a clear boundary. Keep independent investigations in parallel; sequence dependent implementation steps. Use separate specialist contexts and send concise findings/artifacts back to the coordinator, not entire transcripts.
For code changes, assign one writer per overlapping file area. Have independent reviewers inspect after implementation. Reconcile conflicting findings before reporting.
Do not spawn agents merely to increase headcount. Optimize the critical path and final quality, not the number of agents. Do not exceed {cap} concurrent specialist threads. A simple task should remain single-agent. This is a scheduling hint, not a permission grant; all specialists inherit the parent session's actual permissions and approval gates.
"""



def codex_item_updates(item: dict[str, Any], lifecycle: str) -> list[dict[str, Any]]:
    """Convert documented Codex JSONL items into privacy-safe swarm events."""
    item_type = str(item.get("type") or "")
    item_id = str(item.get("id") or "")[:160] or None
    updates: list[dict[str, Any]] = []

    if item_type == "sub_agent_activity":
        kind = str(item.get("kind") or "activity")
        agent_id = str(item.get("agent_thread_id") or item_id or "specialist")[:160]
        path = str(item.get("agent_path") or "")[:100]
        name = path.rsplit("/", 1)[-1] or ("Specialist " + agent_id[-5:])
        updates.append({
            "type": "agent_state",
            "agent_id": agent_id,
            "parent_agent": "coordinator",
            "item_id": item_id,
            "name": name[:100],
            "role": path,
            "status": {"started": "working", "interacted": "working", "interrupted": "interrupted", "completed": "completed"}.get(kind, kind),
            "operation": kind,
            "detail": f"{name}: {kind.replace('_', ' ')}",
        })
        return updates

    if item_type == "collab_tool_call":
        tool = str(item.get("tool") or "collaboration")
        sender = str(item.get("sender_thread_id") or "coordinator")[:160]
        receiver_ids = [str(value)[:160] for value in item.get("receiver_thread_ids", []) if value]
        receiver_agents = {
            str(agent.get("thread_id")): agent
            for agent in item.get("receiver_agents", [])
            if isinstance(agent, dict) and agent.get("thread_id")
        }
        states = item.get("agents_states") if isinstance(item.get("agents_states"), dict) else {}
        if not receiver_ids:
            if lifecycle == "started" and tool == "spawn_agent":
                updates.append({
                    "type": "coordination",
                    "action": "spawn_started",
                    "detail": "Coordinator is starting a specialist",
                    "parent_agent": sender,
                    "item_id": item_id,
                    "status": "running",
                })
            return updates
        for agent_id in receiver_ids:
            state = states.get(agent_id) or {}
            if not isinstance(state, dict):
                state = {}
            ref = receiver_agents.get(agent_id) or {}
            raw_status = str(state.get("status") or "")
            if raw_status:
                status = {
                    "pending_init": "starting",
                    "running": "working",
                    "completed": "completed",
                    "errored": "failed",
                    "interrupted": "interrupted",
                    "shutdown": "stopped",
                    "not_found": "unavailable",
                }.get(raw_status, raw_status)
            elif lifecycle == "completed" and item.get("status") == "failed":
                status = "failed"
            elif tool == "close_agent":
                status = "stopped"
            else:
                status = "working" if lifecycle == "started" else "unknown"
            name = str(ref.get("agent_nickname") or ref.get("agent_role") or ("Specialist " + agent_id[-5:]))[:100]
            updates.append({
                "type": "agent_state",
                "agent_id": agent_id,
                "parent_agent": sender,
                "item_id": item_id,
                "name": name,
                "role": str(ref.get("agent_role") or "")[:100],
                "status": status,
                "operation": tool,
                "detail": f"{name}: {status.replace('_', ' ')}",
            })
        return updates

    if item_type == "mcp_tool_call":
        updates.append({
            "type": "tool_activity",
            "actor": "Coordinator",
            "tool_name": str(item.get("tool") or "MCP tool")[:120],
            "server": str(item.get("server") or "")[:80],
            "status": str(item.get("status") or lifecycle)[:40],
            "item_id": item_id,
            "detail": "Coordinator used " + str(item.get("tool") or "an MCP tool")[:120],
        })
    elif item_type == "command_execution":
        command = str(item.get("command") or "").strip()
        executable = command.split(maxsplit=1)[0].rsplit("/", 1)[-1][:60] if command else "workspace command"
        updates.append({
            "type": "tool_activity",
            "actor": "Coordinator",
            "tool_name": executable,
            "status": str(item.get("status") or lifecycle)[:40],
            "item_id": item_id,
            "detail": "Workspace command · " + executable,
        })
    elif item_type == "web_search":
        updates.append({
            "type": "tool_activity",
            "actor": "Coordinator",
            "tool_name": "Web search",
            "status": lifecycle,
            "item_id": item_id,
            "detail": "Coordinator searched the web",
        })
    elif item_type == "file_change":
        changes = item.get("changes") if isinstance(item.get("changes"), list) else []
        paths = [str(change.get("path") or "")[:180] for change in changes if isinstance(change, dict) and change.get("path")]
        updates.append({
            "type": "artifact",
            "actor": "Coordinator",
            "count": len(paths),
            "paths": paths[:30],
            "status": str(item.get("status") or lifecycle),
            "item_id": item_id,
            "detail": f"Workspace files changed · {len(paths)} file(s)",
        })
    return updates



def safe_codex_item_label(item: dict[str, Any], lifecycle: str) -> str:
    """Return a short activity label without exposing prompts, arguments, or command lines."""
    item_type = str(item.get("type") or "agent action")
    if item_type == "command_execution":
        command = str(item.get("command") or "").strip()
        executable = command.split(maxsplit=1)[0].rsplit("/", 1)[-1][:60] if command else "workspace command"
        return "Workspace command · " + executable + " · " + lifecycle
    if item_type == "mcp_tool_call":
        return "MCP tool call · " + str(item.get("tool") or "tool")[:100] + " · " + lifecycle
    if item_type == "collab_tool_call":
        return "Agent coordination · " + str(item.get("tool") or "handoff")[:60]
    if item_type == "web_search":
        return "Web search · " + lifecycle
    if item_type in {"reasoning", "todo_list"}:
        return "Coordinator planning · " + lifecycle
    return item_type.replace("_", " ")[:120]
