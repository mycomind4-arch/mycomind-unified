"""Conservative task-to-capability recommendation (never executes tools)."""
from __future__ import annotations

import re
from typing import Any

DOMAIN_TERMS = {
    "github": {"github", "repository", "repo", "commit", "branch", "pull", "issue", "release"},
    "browser": {"browser", "website", "webpage", "navigate", "scrape", "form", "online"},
    "computer": {"desktop", "screen", "mouse", "keyboard", "application", "app window"},
    "files": {"file", "folder", "directory", "read", "write", "document", "upload"},
    "research": {"research", "sources", "search", "investigate", "compare", "latest", "evidence"},
    "documents": {"pdf", "document", "extract", "ocr", "invoice", "letter", "form"},
    "memory": {"remember", "memory", "previous", "history", "context", "knowledge"},
    "workflows": {"workflow", "automate", "schedule", "recurring", "pipeline", "process"},
    "development": {"build", "code", "implement", "debug", "test", "deploy", "preview", "frontend", "backend"},
    "records": {"record", "case", "claim", "audit", "compliance", "evidence"},
    "messaging": {"email", "message", "send", "mail", "notify"},
    "lab": {"analyze", "dataset", "data", "calculate", "experiment"},
}
BASE_SURFACES = {
    "runtime.codex", "jobs.execution", "approvals.policy", "library.catalog",
    "projects.workspace",
}
MUTATING_MARKERS = {
    "create", "write", "update", "delete", "remove", "commit", "push", "merge",
    "comment", "submit", "send", "publish", "deploy", "purchase", "pay", "charge",
    "refund", "install", "enable", "disable", "start", "stop", "restart",
}
STOP_WORDS = {
    "the", "and", "for", "with", "from", "that", "this", "into", "make", "use",
    "help", "please", "want", "need", "our", "you", "your", "what", "how",
}


def _terms(value: str) -> set[str]:
    return {
        word for word in re.findall(r"[a-z0-9+]{2,}", value.casefold().replace("_", " ").replace("-", " "))
        if word not in STOP_WORDS
    }


def recommend(task: str, registry: dict[str, Any], limit: int = 15) -> dict[str, Any]:
    """Rank available tools and relevant platform surfaces for a task."""
    task = (task or "").strip()
    if not task:
        raise ValueError("A task description is required.")
    task_terms = _terms(task)
    domains = sorted(
        domain for domain, triggers in DOMAIN_TERMS.items()
        if any(trigger in task.casefold() for trigger in triggers)
    )
    if not domains:
        domains = ["development"]
    ranked: list[dict[str, Any]] = []
    for item in registry.get("capabilities", []):
        status = item.get("status")
        if status not in {"available", "conditional"}:
            continue
        item_id = str(item.get("id") or "")
        domain = str(item.get("domain") or "")
        if item_id in BASE_SURFACES:
            score = 2
        else:
            score = 1 if domain in domains else 0
        item_terms = _terms(
            " ".join((item_id, str(item.get("name") or ""),
                      str(item.get("description") or ""), domain))
        )
        overlap = task_terms & item_terms
        action_markers = item_terms & MUTATING_MARKERS
        if action_markers:
            # Do not suggest write/side-effect tools merely because their category
            # matches. Require an explicit action plus a matching target term.
            target_terms = item_terms - action_markers - {
                "github", "browser", "tool", "file", "project", "mycomind"
            }
            if not (action_markers & task_terms and target_terms & task_terms):
                continue
        score += min(len(overlap), 5)
        if score <= 1 and item_id not in BASE_SURFACES:
            continue
        ranked.append({
            "id": item_id,
            "name": item.get("name"),
            "domain": domain,
            "adapter": item.get("adapter"),
            "status": status,
            "risk": item.get("risk"),
            "score": score,
            "reason": (
                "Matches task language: " + ", ".join(sorted(overlap)[:5])
                if overlap else ("Core execution context" if item_id in BASE_SURFACES
                                 else "Relevant capability domain: " + domain)
            ),
        })
    ranked.sort(key=lambda item: (-item["score"], item["domain"], item["id"]))
    return {
        "mode": "recommendation-only",
        "task": task[:1000],
        "matched_domains": domains,
        "recommended": ranked[:max(1, min(int(limit), 30))],
        "blocked_tools_excluded": True,
        "execution_performed": False,
        "note": "Recommendations are discovery hints, not authorization. Check current availability and approval policy before every invocation.",
    }
