from __future__ import annotations

import json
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
        CREATE TABLE IF NOT EXISTS jobs (
            id TEXT PRIMARY KEY,
            project_id TEXT NOT NULL,
            title TEXT NOT NULL,
            prompt TEXT NOT NULL,
            status TEXT NOT NULL,
            progress INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            started_at TEXT,
            finished_at TEXT,
            error TEXT NOT NULL DEFAULT '',
            pause_requested INTEGER NOT NULL DEFAULT 0,
            cancel_requested INTEGER NOT NULL DEFAULT 0,
            checkpoint TEXT NOT NULL DEFAULT '',
            phase TEXT NOT NULL DEFAULT 'queued',
            context_json TEXT NOT NULL DEFAULT '{}',
            FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_jobs_project_created ON jobs(project_id, created_at DESC);
        CREATE TABLE IF NOT EXISTS job_events (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            job_id TEXT NOT NULL,
            kind TEXT NOT NULL,
            detail TEXT NOT NULL,
            created_at TEXT NOT NULL,
            event_type TEXT NOT NULL DEFAULT 'job',
            agent_id TEXT,
            parent_agent TEXT,
            item_id TEXT,
            metadata_json TEXT NOT NULL DEFAULT '{}',
            FOREIGN KEY(job_id) REFERENCES jobs(id) ON DELETE CASCADE
        );
        """)
        columns = {row[1] for row in db.execute("PRAGMA table_info(jobs)").fetchall()}
        if "phase" not in columns:
            db.execute("ALTER TABLE jobs ADD COLUMN phase TEXT NOT NULL DEFAULT 'queued'")
        if "context_json" not in columns:
            db.execute("ALTER TABLE jobs ADD COLUMN context_json TEXT NOT NULL DEFAULT '{}'")
        event_columns = {row[1] for row in db.execute("PRAGMA table_info(job_events)").fetchall()}
        for name, declaration in (
            ("event_type", "TEXT NOT NULL DEFAULT 'job'"),
            ("agent_id", "TEXT"),
            ("parent_agent", "TEXT"),
            ("item_id", "TEXT"),
            ("metadata_json", "TEXT NOT NULL DEFAULT '{}'"),
        ):
            if name not in event_columns:
                db.execute(f"ALTER TABLE job_events ADD COLUMN {name} {declaration}")
        interrupted = db.execute(
            "SELECT id FROM jobs WHERE status IN ('queued','running','pausing','cancelling')"
        ).fetchall()
        for row in interrupted:
            db.execute(
                "UPDATE jobs SET status='interrupted',updated_at=?,finished_at=? WHERE id=?",
                (_now(), _now(), row["id"]),
            )
            _event(
                db,
                row["id"],
                "interrupted",
                "MycoMind restarted before this job finished. Review the checkpoint before retrying.",
            )


def _event(db, job_id: str, kind: str, detail: str) -> None:
    db.execute(
        "INSERT INTO job_events(job_id,kind,detail,created_at) VALUES(?,?,?,?)",
        (job_id, kind, detail[:3000], _now()),
    )


def create(
    project_id: str,
    prompt: str,
    approval_id: str | None = None,
    trace_id: str | None = None,
) -> dict[str, Any]:
    job_id = str(uuid.uuid4())
    title = " ".join(prompt.split())[:100] or "Build task"
    stamp = _now()
    project = builder.get_project(project_id)
    context = execution_context.build_context(
        job_id=job_id,
        project_id=project_id,
        workspace_path=project["path"],
        conversation_id=builder.get_thread(project_id),
        approval_id=approval_id,
        trace_id=trace_id,
    )
    from . import swarm_orchestrator
    context["swarm_plan"] = swarm_orchestrator.plan_swarm(prompt)
    with builder.connect() as db:
        db.execute(
            """INSERT INTO jobs(id,project_id,title,prompt,status,created_at,updated_at,context_json)
                      VALUES(?,?,?,?,?,?,?,?)""",
            (job_id, project_id, title, prompt, "queued", stamp, stamp, execution_context.serialize(context)),
        )
        _event(db, job_id, "queued", "Task added to the MycoMind job history.")
    return get(job_id)


def get(job_id: str) -> dict[str, Any]:
    with builder.connect() as db:
        row = db.execute("SELECT * FROM jobs WHERE id=?", (job_id,)).fetchone()
        if not row:
            raise KeyError("Job not found.")
        result = dict(row)
        result["execution_context"] = execution_context.deserialize(result.pop("context_json", "{}"))
        result["events"] = []
        for x in db.execute(
            "SELECT kind,detail,created_at,event_type,agent_id,parent_agent,item_id,metadata_json "
            "FROM job_events WHERE job_id=? ORDER BY id", (job_id,)
        ):
            event = dict(x)
            try:
                event["metadata"] = json.loads(event.pop("metadata_json") or "{}")
            except (TypeError, ValueError):
                event["metadata"] = {}
            result["events"].append(event)
        return result


def list_jobs(project_id: str | None = None, limit: int = 100) -> list[dict[str, Any]]:
    with builder.connect() as db:
        if project_id:
            rows = db.execute(
                "SELECT * FROM jobs WHERE project_id=? ORDER BY created_at DESC LIMIT ?", (project_id, limit)
            ).fetchall()
        else:
            rows = db.execute("SELECT * FROM jobs ORDER BY created_at DESC LIMIT ?", (limit,)).fetchall()
        results = []
        for row in rows:
            item = dict(row)
            item["execution_context"] = execution_context.deserialize(item.pop("context_json", "{}"))
            results.append(item)
        return results


def update(
    job_id: str,
    status: str | None = None,
    progress: int | None = None,
    kind: str | None = None,
    detail: str = "",
    checkpoint: str | None = None,
    error: str | None = None,
    phase: str | None = None,
) -> None:
    stamp = _now()
    with builder.connect() as db:
        fields = ["updated_at=?"]
        values: list[Any] = [stamp]
        if status is not None:
            fields.append("status=?")
            values.append(status)
            if status == "running":
                fields.append("started_at=COALESCE(started_at,?)")
                values.append(stamp)
            if status in {"completed", "failed", "cancelled"}:
                fields.append("finished_at=?")
                values.append(stamp)
        if progress is not None:
            fields.append("progress=?")
            values.append(max(0, min(100, progress)))
        if checkpoint is not None:
            fields.append("checkpoint=?")
            values.append(checkpoint[:3000])
        if phase is not None:
            fields.append("phase=?")
            values.append(phase[:64])
        if error is not None:
            fields.append("error=?")
            values.append(error[:3000])
        values.append(job_id)
        db.execute(f"UPDATE jobs SET {','.join(fields)} WHERE id=?", values)
        if kind:
            _event(db, job_id, kind, detail)


def control(job_id: str, action: str) -> dict[str, Any]:
    if action not in {"pause", "resume", "cancel"}:
        raise ValueError("Unsupported job action.")
    with builder.connect() as db:
        row = db.execute("SELECT status FROM jobs WHERE id=?", (job_id,)).fetchone()
        if not row:
            raise KeyError("Job not found.")
        if row["status"] in {"completed", "failed", "cancelled"}:
            raise ValueError("This job has already finished.")
        if action == "pause":
            db.execute(
                "UPDATE jobs SET pause_requested=1,status='pausing',updated_at=? WHERE id=?", (_now(), job_id)
            )
        elif action == "resume":
            db.execute(
                "UPDATE jobs SET pause_requested=0,status='running',updated_at=? WHERE id=?", (_now(), job_id)
            )
        else:
            db.execute(
                "UPDATE jobs SET cancel_requested=1,pause_requested=0,status='cancelling',updated_at=? WHERE id=?",
                (_now(), job_id),
            )
        _event(db, job_id, action, f"User requested {action}.")
    return get(job_id)


def flags(job_id: str) -> tuple[bool, bool]:
    with builder.connect() as db:
        row = db.execute("SELECT pause_requested,cancel_requested FROM jobs WHERE id=?", (job_id,)).fetchone()
        return (bool(row["pause_requested"]), bool(row["cancel_requested"])) if row else (False, True)


def record_runtime_event(
    job_id: str,
    *,
    kind: str,
    detail: str,
    event_type: str = "runtime",
    agent_id: str | None = None,
    parent_agent: str | None = None,
    item_id: str | None = None,
    metadata: dict[str, Any] | None = None,
) -> None:
    """Persist a sanitized execution timeline event; never store raw prompts/output."""
    safe_metadata = metadata or {}
    allowed = {"item_type", "tool_name", "agent_name", "agent_role", "server", "operation", "status", "phase", "count"}
    safe_metadata = {k: str(v)[:160] for k, v in safe_metadata.items() if k in allowed and v is not None}
    with builder.connect() as db:
        db.execute(
            """INSERT INTO job_events(
                job_id,kind,detail,created_at,event_type,agent_id,parent_agent,item_id,metadata_json
            ) VALUES(?,?,?,?,?,?,?,?,?)""",
            (
                job_id, str(kind)[:80], str(detail)[:1000], _now(), str(event_type)[:40],
                str(agent_id)[:160] if agent_id else None,
                str(parent_agent)[:160] if parent_agent else None,
                str(item_id)[:160] if item_id else None,
                json.dumps(safe_metadata, ensure_ascii=False),
            ),
        )
        db.execute("UPDATE jobs SET updated_at=? WHERE id=?", (_now(), job_id))
