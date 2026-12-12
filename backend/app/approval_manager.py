from __future__ import annotations

import hashlib
import uuid
from datetime import UTC, datetime
from typing import Any

from . import execution_context
from . import mycomind_builder as builder


def _now() -> str:
    return datetime.now(UTC).isoformat()


def init() -> None:
    with builder.connect() as db:
        db.executescript("""
        CREATE TABLE IF NOT EXISTS approvals (
            id TEXT PRIMARY KEY,
            project_id TEXT NOT NULL,
            prompt TEXT NOT NULL,
            prompt_hash TEXT NOT NULL,
            category TEXT NOT NULL,
            reason TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'pending',
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            decided_at TEXT,
            trace_id TEXT,
            parent_agent TEXT,
            FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_approvals_status ON approvals(status, created_at DESC);
        """)
        columns = {row[1] for row in db.execute("PRAGMA table_info(approvals)").fetchall()}
        for name in ("trace_id", "parent_agent"):
            if name not in columns:
                db.execute(f"ALTER TABLE approvals ADD COLUMN {name} TEXT")


# Deliberately conservative: these are high-impact external actions, not ordinary
# local file edits, local previews, or research. A human must approve before Codex starts.
_RULES = (
    (
        "publishing",
        ("deploy", "publish", "go live", "release to production", "production rollout"),
        "This request may publish or deploy something outside the local workspace.",
    ),
    (
        "source_control",
        (
            "push to github",
            "push this repo",
            "merge pull request",
            "merge the pr",
            "create pull request",
            "open pull request",
            "delete github repository",
            "delete remote branch",
            "force push",
        ),
    ),
    (
        "communications",
        (
            "send email",
            "send an email",
            "send this letter",
            "mail this letter",
            "send message to",
            "post this on",
            "publish a post",
            "submit this form",
        ),
    ),
    (
        "financial",
        (
            "charge the customer",
            "issue a refund",
            "make a payment",
            "pay the invoice",
            "purchase this",
            "buy this",
            "place the order",
            "subscribe to",
        ),
    ),
    (
        "destructive",
        (
            "delete production",
            "drop database",
            "wipe the database",
            "delete all records",
            "delete the repository",
            "permanently delete",
            "destroy the server",
        ),
    ),
    (
        "infrastructure",
        (
            "change dns",
            "update production dns",
            "rotate production secrets",
            "change production environment",
            "modify production firewall",
        ),
    ),
)


def classify(prompt: str) -> tuple[str, str] | None:
    lowered = " ".join(prompt.casefold().split())
    default_reasons = {
        "source_control": "This request may change a remote Git repository or its history.",
        "communications": "This request may send or publish information to another person or service.",
        "financial": "This request may move money, place an order, or change a paid subscription.",
        "destructive": "This request may permanently delete data or infrastructure.",
        "infrastructure": "This request may change externally reachable infrastructure or production security.",
    }
    for rule in _RULES:
        category, phrases = rule[0], rule[1]
        reason = rule[2] if len(rule) > 2 else default_reasons.get(
            category, "This request may have an external or irreversible effect."
        )
        if any(phrase in lowered for phrase in phrases):
            return category, reason
    return None


def _hash(project_id: str, prompt: str) -> str:
    return hashlib.sha256((project_id + "\0" + prompt.strip()).encode("utf-8")).hexdigest()


def request(project_id: str, prompt: str, category: str, reason: str) -> dict[str, Any]:
    digest = _hash(project_id, prompt)
    with builder.connect() as db:
        existing = db.execute(
            "SELECT * FROM approvals WHERE project_id=? AND prompt_hash=? AND status='pending' ORDER BY created_at DESC LIMIT 1",
            (project_id, digest),
        ).fetchone()
        if existing:
            return dict(existing)
        approval_id = str(uuid.uuid4())
        stamp = _now()
        context = execution_context.from_environment()
        trace_id = context.get("trace_id") or str(uuid.uuid4())
        db.execute(
            """INSERT INTO approvals(
                id,project_id,prompt,prompt_hash,category,reason,status,created_at,updated_at,trace_id,parent_agent
            ) VALUES(?,?,?,?,?,?, 'pending', ?, ?, ?, ?)""",
            (approval_id, project_id, prompt, digest, category, reason, stamp, stamp,
             trace_id, context.get("parent_agent", "coordinator")),
        )
    return get(approval_id)


def get(approval_id: str) -> dict[str, Any]:
    with builder.connect() as db:
        row = db.execute("SELECT * FROM approvals WHERE id=?", (approval_id,)).fetchone()
        if not row:
            raise KeyError("Approval not found.")
        return dict(row)


def list_approvals(status: str | None = "pending", project_id: str | None = None) -> list[dict[str, Any]]:
    clauses: list[str] = []
    values: list[Any] = []
    if status:
        clauses.append("status=?")
        values.append(status)
    if project_id:
        clauses.append("project_id=?")
        values.append(project_id)
    where = " WHERE " + " AND ".join(clauses) if clauses else ""
    with builder.connect() as db:
        rows = db.execute(
            "SELECT * FROM approvals" + where + " ORDER BY created_at DESC LIMIT 100", values
        ).fetchall()
        return [dict(row) for row in rows]


def decide(approval_id: str, decision: str) -> dict[str, Any]:
    if decision not in {"approved", "denied"}:
        raise ValueError("Decision must be approved or denied.")
    with builder.connect() as db:
        row = db.execute("SELECT status FROM approvals WHERE id=?", (approval_id,)).fetchone()
        if not row:
            raise KeyError("Approval not found.")
        if row["status"] != "pending":
            raise ValueError("This approval has already been decided.")
        stamp = _now()
        db.execute(
            "UPDATE approvals SET status=?,updated_at=?,decided_at=? WHERE id=?",
            (decision, stamp, stamp, approval_id),
        )
    return get(approval_id)


def consume(approval_id: str, project_id: str, prompt: str) -> bool:
    digest = _hash(project_id, prompt)
    with builder.connect() as db:
        row = db.execute(
            "SELECT id FROM approvals WHERE id=? AND project_id=? AND prompt_hash=? AND status='approved'",
            (approval_id, project_id, digest),
        ).fetchone()
        if not row:
            return False
        db.execute(
            "UPDATE approvals SET status='consumed',updated_at=? WHERE id=?",
            (_now(), approval_id),
        )
        return True
