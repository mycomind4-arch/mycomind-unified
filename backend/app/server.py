from __future__ import annotations

import asyncio
import json
import shutil
import subprocess
import tempfile
import uuid
from pathlib import Path, PurePosixPath

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles

from . import (
    agent_team,
    approval_manager,
    capability_registry,
    capability_router,
    custom_tool_builder,
    ghostdesk,
    job_manager,
    preview_bridge,
    swarm_orchestrator,
    tool_gate,
    tool_manager,
)
from . import mycomind_builder as builder
from .voice_transcription import VoiceTranscriptionError, transcribe_audio

ROOT = Path(__file__).resolve().parents[1]
STATIC = ROOT / "static"
app = FastAPI(title="MycoMind", docs_url="/api/docs", redoc_url=None)


def sse(event: str, data: dict) -> str:
    return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False, default=str)}\n\n"


@app.middleware("http")
async def local_only(request: Request, call_next):
    host = (request.headers.get("host") or "").split(":")[0].strip("[]").lower()
    if host not in {"127.0.0.1", "localhost", "::1", "testserver"}:
        from fastapi.responses import JSONResponse

        return JSONResponse({"detail": "MycoMind is available only on this computer."}, status_code=400)
    return await call_next(request)


@app.on_event("startup")
def startup() -> None:
    builder.init_store()
    approval_manager.init()
    tool_gate.init()
    preview_bridge.start()


@app.on_event("shutdown")
def shutdown() -> None:
    tool_manager.close_runtime()


@app.get("/api/health")
def health() -> dict:
    result = builder.health()
    result["computer"] = ghostdesk.status()
    result["preview_bridge"] = preview_bridge.status()
    return result


@app.get("/api/computer/status")
def computer_status() -> dict:
    return ghostdesk.status()


@app.get("/api/agents")
def agents_status() -> dict:
    return agent_team.roster()


@app.post("/api/agents/plan")
def agent_swarm_plan(payload: dict) -> dict:
    try:
        return swarm_orchestrator.plan_swarm(str(payload.get("task") or ""))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/agents/demo")
async def agent_swarm_demo(payload: dict | None = None):
    """Replay synthetic Codex collaboration events through MycoMind's real mapper and event store."""
    payload = payload or {}
    project_id = str(payload.get("project_id") or "").strip()
    job = None
    if project_id:
        try:
            builder.get_project(project_id)
            job = job_manager.create(project_id, "SIMULATION · Adaptive agent swarm pipeline test")
            context = job.get("execution_context") or {}
            context["simulated"] = True
            with builder.connect() as db:
                db.execute(
                    "UPDATE jobs SET title=?,context_json=? WHERE id=?",
                    ("SIMULATION · Adaptive agent swarm pipeline test", json.dumps(context), job["id"]),
                )
            job_manager.update(
                job["id"], status="running", progress=1, phase="planning",
                kind="simulation_started", detail="Synthetic Codex events are being replayed; no tools will execute.",
            )
        except (KeyError, ValueError) as exc:
            raise HTTPException(status_code=404, detail="Choose a valid project for a persisted simulation.") from exc

    demo_id = job["id"] if job else "simulation-" + str(uuid.uuid4())
    plan = {
        "mode": "demo", "max_concurrent_agents": 3,
        "suggested_workstreams": ["research", "implementation", "verification"],
        "simulated": True, "execution_performed": False,
    }
    if job:
        context = job.get("execution_context") or {}
        context["simulated"] = True
        context["swarm_plan"] = plan
        with builder.connect() as db:
            db.execute("UPDATE jobs SET context_json=? WHERE id=?", (json.dumps(context), job["id"]))
    agent_refs = [
        {"thread_id": "demo-researcher", "agent_nickname": "Research analyst", "agent_role": "researcher"},
        {"thread_id": "demo-developer", "agent_nickname": "Full-stack developer", "agent_role": "developer"},
        {"thread_id": "demo-qa", "agent_nickname": "QA reviewer", "agent_role": "qa_reviewer"},
    ]
    recipients = [agent["thread_id"] for agent in agent_refs]
    pending_states = {agent_id: {"status": "pending_init"} for agent_id in recipients}
    running_states = {agent_id: {"status": "running"} for agent_id in recipients}
    completed_states = {agent_id: {"status": "completed"} for agent_id in recipients}

    # These fixtures mirror Codex JSONL item shapes and pass through the same mapper
    # called by run_codex. They deliberately contain no real credentials or private user data.
    fixtures = [
        ("started", {
            "id": "demo-spawn-1", "type": "collab_tool_call", "tool": "spawn_agent",
            "sender_thread_id": "demo-coordinator", "receiver_thread_ids": recipients,
            "receiver_agents": agent_refs, "agents_states": pending_states, "status": "in_progress",
        }),
        ("completed", {
            "id": "demo-spawn-1", "type": "collab_tool_call", "tool": "spawn_agent",
            "sender_thread_id": "demo-coordinator", "receiver_thread_ids": recipients,
            "receiver_agents": agent_refs, "agents_states": running_states, "status": "completed",
        }),
        ("completed", {
            "id": "demo-search", "type": "mcp_tool_call", "server": "mock-research",
            "tool": "sample_dataset_lookup", "status": "completed",
            "arguments": {"fixture": "competitor-sample"}, "result": {"count": 3},
        }),
        ("completed", {
            "id": "demo-file-change", "type": "file_change", "status": "completed",
            "changes": [{"path": "src/components/ComparisonCard.tsx"},
                        {"path": "src/components/FilterBar.tsx"},
                        {"path": "src/routes/competitors.tsx"}],
        }),
        ("completed", {
            "id": "demo-wait", "type": "collab_tool_call", "tool": "wait",
            "sender_thread_id": "demo-coordinator", "receiver_thread_ids": recipients,
            "receiver_agents": agent_refs, "agents_states": completed_states, "status": "completed",
        }),
    ]
    responses = [
        {"type": "agent_response", "agent_id": "demo-researcher", "name": "Research analyst",
         "response": "Mock response: three illustrative competitor patterns and two possible feature gaps. No websites were contacted."},
        {"type": "agent_response", "agent_id": "demo-developer", "name": "Full-stack developer",
         "response": "Mock response: proposed a comparison card, category filters, and a responsive results route. No project files were written."},
        {"type": "agent_response", "agent_id": "demo-qa", "name": "QA reviewer",
         "response": "Mock response: walked through five illustrative acceptance scenarios. No tests were actually executed."},
    ]

    async def stream():
        yield sse("job", {"job_id": demo_id, "status": "running", "swarm_plan": plan,
                          "simulated": True, "persisted": bool(job)})
        await asyncio.sleep(0.15)
        yield sse("swarm", {"type": "coordination", "detail": "SIMULATION · coordinator decomposed the sample task", "status": "simulated"})
        for lifecycle, item in fixtures:
            await asyncio.sleep(0.35)
            for update in swarm_orchestrator.codex_item_updates(item, lifecycle):
                update["simulated"] = True
                if job:
                    meta = {key: update[key] for key in ("tool_name", "server", "name", "role", "status", "operation", "count") if update.get(key) is not None}
                    if update.get("name"):
                        meta["agent_name"] = update["name"]
                    if update.get("role"):
                        meta["agent_role"] = update["role"]
                    job_manager.record_runtime_event(
                        job["id"], kind=update.get("type", "simulation"),
                        detail="SIMULATION · " + str(update.get("detail", update.get("type", "event"))),
                        event_type="simulation_" + str(update.get("type", "event")),
                        agent_id=update.get("agent_id"), parent_agent=update.get("parent_agent"),
                        item_id=update.get("item_id"), metadata=meta,
                    )
                yield sse("swarm", update)
        for response in responses:
            await asyncio.sleep(0.25)
            yield sse("swarm", {**response, "simulated": True})
        yield sse("swarm", {"type": "coordination", "detail": "SIMULATION · coordinator collected specialist summaries and prepared a handoff", "status": "simulated"})
        if job:
            job_manager.update(
                job["id"], status="completed", progress=100, phase="complete",
                kind="simulation_completed", detail="Simulation finished; no external or project actions were performed.",
            )
        yield sse("done", {"ok": True, "simulated": True, "job_id": demo_id, "persisted": bool(job)})

    return StreamingResponse(
        stream(), media_type="text/event-stream",
        headers={"Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no"},
    )


@app.get("/api/approvals")
def approvals(status: str | None = "pending", project_id: str | None = None) -> list[dict]:
    return approval_manager.list_approvals(status, project_id)


@app.post("/api/approvals/{approval_id}/{decision}")
def approval_decision(approval_id: str, decision: str) -> dict:
    try:
        return approval_manager.decide(approval_id, decision)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/api/tools")
def tools_catalog() -> dict:
    try:
        return tool_manager.catalog()
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Tool catalog unavailable: {exc}") from exc


@app.get("/api/capabilities")
def capabilities_catalog() -> dict:
    """Describe registered execution surfaces; degrade honestly if optional tool runtime is offline."""
    tool_catalog = {}
    tool_catalog_status = "available"
    try:
        tool_catalog = tool_manager.catalog()
    except Exception:
        tool_catalog_status = "unavailable"
    result = capability_registry.build_registry(tool_catalog)
    result["tool_catalog_status"] = tool_catalog_status
    return result


@app.post("/api/capabilities/recommend")
def recommend_capabilities(payload: dict) -> dict:
    try:
        try:
            tool_catalog = tool_manager.catalog()
            tool_catalog_status = "available"
        except Exception:
            tool_catalog = {}
            tool_catalog_status = "unavailable"
        registry = capability_registry.build_registry(tool_catalog)
        result = capability_router.recommend(
            str(payload.get("task") or ""), registry, payload.get("limit", 15)
        )
        result["tool_catalog_status"] = tool_catalog_status
        return result
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/api/custom-tools/operations")
def custom_tool_operations() -> dict:
    return {"operations": custom_tool_builder.OPERATIONS}


@app.post("/api/custom-tools")
async def create_custom_tool(request: Request) -> dict:
    payload = await request.json()
    try:
        return custom_tool_builder.create_tool(
            str(payload.get("name") or ""),
            str(payload.get("description") or ""),
            str(payload.get("operation") or ""),
            payload.get("input_schema"),
        )
    except (ValueError, TypeError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/custom-tools/{tool_name}/test")
async def test_custom_tool(tool_name: str, request: Request) -> dict:
    payload = await request.json()
    try:
        result = custom_tool_builder.execute(tool_name, payload.get("arguments") or {})
        return {"ok": True, "result": result}
    except (KeyError, ValueError, TypeError, PermissionError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.delete("/api/custom-tools/{tool_name}")
def delete_custom_tool(tool_name: str) -> dict:
    try:
        custom_tool_builder.delete_tool(tool_name)
        return {"deleted": tool_name}
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Custom tool not found.") from exc


@app.post("/api/tools/{tool_name}/enabled")
async def update_tool_enabled(tool_name: str, request: Request) -> dict:
    payload = await request.json()
    if not isinstance(payload.get("enabled"), bool):
        raise HTTPException(status_code=400, detail="enabled must be a boolean.")
    try:
        return tool_manager.update_tool(tool_name, payload["enabled"])
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Custom tool not found.") from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/api/tool-gate/requests")
def tool_gate_requests(status: str | None = "pending") -> list[dict]:
    return tool_gate.list_requests(status)


def _authorize_tool_gateway(request: Request) -> None:
    import hmac

    expected = ghostdesk.mcp_config()["token"]
    supplied = (request.headers.get("authorization") or "").removeprefix("Bearer ").strip()
    if not supplied or not hmac.compare_digest(supplied, expected):
        raise HTTPException(status_code=401, detail="Tool gateway authentication failed.")


@app.post("/api/tool-gate/requests")
async def create_tool_gate_request(request: Request) -> dict:
    _authorize_tool_gateway(request)
    payload = await request.json()
    tool_name = str(payload.get("tool_name") or "").strip()
    preview = str(payload.get("preview") or "")
    if not tool_name:
        raise HTTPException(status_code=400, detail="A tool name is required.")
    return tool_gate.create(tool_name, preview)


@app.get("/api/tool-gate/requests/{request_id}")
def get_tool_gate_request(request_id: str, request: Request) -> dict:
    _authorize_tool_gateway(request)
    try:
        return tool_gate.get(request_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.post("/api/tool-gate/requests/{request_id}/{decision}")
def decide_tool_gate_request(request_id: str, decision: str) -> dict:
    try:
        return tool_gate.decide(request_id, decision)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/api/jobs")
def jobs(project_id: str | None = None) -> list[dict]:
    return job_manager.list_jobs(project_id)


@app.get("/api/jobs/{job_id}")
def job_detail(job_id: str) -> dict:
    try:
        return job_manager.get(job_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.post("/api/jobs/{job_id}/{action}")
def job_control(job_id: str, action: str) -> dict:
    try:
        return job_manager.control(job_id, action)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/computer/start")
async def computer_start() -> dict:
    try:
        return await asyncio.to_thread(ghostdesk.start)
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@app.post("/api/computer/stop")
async def computer_stop() -> dict:
    try:
        return await asyncio.to_thread(ghostdesk.stop)
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@app.get("/api/computer/logs")
def computer_logs() -> dict:
    try:
        return {"logs": ghostdesk.logs()}
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@app.post("/api/projects/import-github")
async def import_github(payload: dict) -> dict:
    repo_url = (payload.get("repo_url") or "").strip()
    name = (payload.get("name") or "").strip()
    branch = (payload.get("branch") or "").strip()
    if not repo_url:
        raise HTTPException(status_code=400, detail="Enter a GitHub repository URL.")
    try:
        project = await asyncio.to_thread(builder.import_github_project, repo_url, name, branch)
        return builder.project_dict(project)
    except (ValueError, FileNotFoundError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/projects/import-local")
async def import_local(payload: dict) -> dict:
    source_path = (payload.get("source_path") or "").strip()
    name = (payload.get("name") or "").strip()
    try:
        project = await asyncio.to_thread(builder.import_local_project, source_path, name)
        return builder.project_dict(project)
    except (ValueError, FileNotFoundError, OSError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/projects/import-local-folder")
async def import_local_folder(request: Request) -> dict:
    """Import a browser-selected folder without modifying the source files."""
    staging_root = Path(tempfile.mkdtemp(prefix="mycomind-folder-import-"))
    total_bytes = 0
    file_count = 0
    excluded = {
        ".DS_Store",
        ".env",
        ".env.local",
        ".env.development",
        ".env.production",
        ".env.test",
        "credentials.json",
        "secrets.json",
    }
    excluded_dirs = {
        "node_modules",
        ".venv",
        "venv",
        "__pycache__",
        ".pytest_cache",
        ".next",
        ".tanstack",
        ".wrangler",
        ".output",
        "coverage",
        "dist",
        "build",
    }
    try:
        form = await request.form()
        name = str(form.get("name") or "").strip()
        uploads = form.getlist("files")
        if not uploads:
            raise HTTPException(
                status_code=400, detail="Choose a project folder containing at least one file."
            )
        first_filename = ""
        for upload in uploads:
            if not hasattr(upload, "read") or not hasattr(upload, "filename"):
                continue
            raw_name = (upload.filename or "").replace("\\", "/")
            relative = PurePosixPath(raw_name)
            if (
                relative.is_absolute()
                or not relative.parts
                or any(part in {"", ".", ".."} for part in relative.parts)
            ):
                raise HTTPException(
                    status_code=400, detail="The selected folder contains an invalid file path."
                )
            if not first_filename:
                first_filename = relative.parts[0]
            relative_parts = relative.parts[1:] if len(relative.parts) > 1 else relative.parts
            if not relative_parts:
                await upload.close()
                continue
            relative = PurePosixPath(*relative_parts)
            if any(part in excluded_dirs for part in relative.parts[:-1]) or relative.name in excluded:
                await upload.close()
                continue
            if relative.name.endswith((".pem", ".key")) or (
                relative.name.startswith(".env.") and relative.name != ".env.example"
            ):
                await upload.close()
                continue
            destination = staging_root.joinpath(*relative.parts)
            destination.parent.mkdir(parents=True, exist_ok=True)
            with destination.open("wb") as output:
                while chunk := await upload.read(1024 * 1024):
                    total_bytes += len(chunk)
                    if total_bytes > 250 * 1024 * 1024:
                        raise HTTPException(
                            status_code=413,
                            detail="Folder upload exceeds the 250 MB limit. Use Import by folder path for large projects.",
                        )
                    output.write(chunk)
            file_count += 1
            if file_count > 10000:
                raise HTTPException(
                    status_code=413,
                    detail="Folder contains more than 10,000 files. Use Import by folder path instead.",
                )
            await upload.close()
        if file_count == 0:
            raise HTTPException(status_code=400, detail="No importable files were found in that folder.")
        project_name = name or first_filename.replace("-", " ").replace("_", " ").title()
        project = await asyncio.to_thread(builder.import_local_project, str(staging_root), project_name)
        project_path = Path(project["path"])
        metadata_path = project_path / ".mycomind" / "local-import.json"
        metadata = json.loads(metadata_path.read_text())
        metadata["provider"] = "browser-folder-picker"
        metadata["source_path"] = "Browser-selected local folder"
        metadata["git_history_preserved"] = (project_path / ".git").is_dir()
        metadata["upload_file_count"] = file_count
        metadata["upload_size_bytes"] = total_bytes
        metadata_path.write_text(json.dumps(metadata, indent=2) + "\n")
        return builder.project_dict(project)
    except HTTPException:
        raise
    except (ValueError, FileNotFoundError, OSError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    finally:
        shutil.rmtree(staging_root, ignore_errors=True)


@app.get("/api/projects")
def projects() -> list[dict]:
    return builder.list_projects()


@app.get("/api/recent-conversations")
def recent_conversations(limit: int = 20) -> list[dict]:
    return builder.list_recent_conversations(limit)


@app.post("/api/projects")
def create_project(payload: dict) -> dict:
    name = (payload.get("name") or "").strip()
    if not name:
        raise HTTPException(status_code=400, detail="Give the new app a name.")
    if len(name) > 80:
        raise HTTPException(status_code=400, detail="Project names must be 80 characters or fewer.")
    try:
        project = builder.create_project(name, payload.get("template") or "tanstack-start")
        return builder.project_dict(project)
    except (ValueError, FileNotFoundError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/api/projects/{project_id}/messages")
def messages(project_id: str) -> list[dict]:
    try:
        builder.get_project(project_id)
        return builder.list_messages(project_id)
    except (KeyError, ValueError) as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.get("/api/projects/{project_id}/files")
def files(project_id: str) -> dict:
    try:
        project = builder.get_project(project_id)
        return {"project": project["name"], "entries": builder.project_files(project_id)}
    except (KeyError, ValueError) as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.get("/api/projects/{project_id}/library")
def project_library(project_id: str) -> dict:
    try:
        project = builder.get_project(project_id)
        return {
            "project": project["name"],
            "staged_packages": builder.staged_packages_for_project(project_id),
        }
    except (KeyError, ValueError) as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.get("/api/projects/{project_id}/activity")
def activity(project_id: str) -> list[dict]:
    try:
        builder.get_project(project_id)
        return builder.list_activity(project_id)
    except (KeyError, ValueError) as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.post("/api/projects/{project_id}/new-thread")
def new_thread(project_id: str) -> dict:
    try:
        builder.get_project(project_id)
        builder.reset_thread(project_id)
        builder.record_activity(
            project_id, "conversation", "Started a fresh Codex conversation for this project."
        )
        return {"ok": True, "project_id": project_id}
    except (KeyError, ValueError) as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.post("/api/projects/{project_id}/preview")
async def start_preview(project_id: str) -> dict:
    try:
        return await asyncio.to_thread(builder.start_preview, project_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except (ValueError, RuntimeError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/api/library")
def library() -> dict:
    items = builder.library_catalog()
    return {"count": len(items), "root": str(builder.LIBRARY_ROOT), "items": items}


@app.post("/api/library/refresh")
def library_refresh() -> dict:
    items = builder.refresh_library_index()
    return {"count": len(items), "items": items}


@app.post("/api/voice/transcribe")
async def voice_transcribe(request: Request) -> dict:
    """Transcribe a short browser recording using the Mac's Speech framework."""
    form = await request.form()
    audio = form.get("audio")
    if audio is None or not hasattr(audio, "read"):
        raise HTTPException(status_code=400, detail="A voice recording is required.")
    data = await audio.read(15 * 1024 * 1024 + 1)
    filename = str(getattr(audio, "filename", "") or "voice.webm")
    await audio.close()
    try:
        return await asyncio.to_thread(transcribe_audio, data, filename)
    except VoiceTranscriptionError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except (OSError, subprocess.SubprocessError) as exc:
        raise HTTPException(status_code=503, detail="The local speech service could not process this recording.") from exc


@app.post("/api/chat", response_model=None)
async def chat(payload: dict):
    message = (payload.get("message") or "").strip()
    project_id = (payload.get("project_id") or "").strip()
    if not message:
        raise HTTPException(status_code=400, detail="Write a request first.")
    if not project_id:
        raise HTTPException(status_code=400, detail="Choose a project or create a new one.")
    if len(message) > 24000:
        raise HTTPException(status_code=413, detail="Requests must be 24,000 characters or fewer.")
    try:
        project = builder.get_project(project_id)
    except (KeyError, ValueError) as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc

    risk = approval_manager.classify(message)
    approval_id = (payload.get("approval_id") or "").strip()
    approved = bool(approval_id and approval_manager.consume(approval_id, project_id, message))
    if risk and not approved:
        category, reason = risk
        approval = approval_manager.request(project_id, message, category, reason)
        return JSONResponse(
            {"approval_required": True, "approval": approval},
            status_code=202,
        )

    async def stream():
        yield sse("conversation", {"project_id": project_id, "project_name": project["name"]})
        builder.add_message(project_id, "user", message)
        approved_record = approval_manager.get(approval_id) if approved else {}
        job = job_manager.create(
            project_id,
            message,
            approval_id=approval_id if approved else None,
            trace_id=approved_record.get("trace_id"),
        )
        job_id = job["id"]
        job_manager.update(
            job_id,
            status="running",
            progress=5,
            phase="planning",
            kind="started",
            detail="Coordinator started the task.",
        )
        yield sse("job", {
            "job_id": job_id,
            "status": "running",
            "swarm_plan": job.get("execution_context", {}).get("swarm_plan") or {},
        })

        project_path = Path(project["path"])
        if (project_path / "package.json").is_file() and not (project_path / "node_modules").is_dir():
            yield sse(
                "status", {"message": "Installing this project's locked dependencies before the build."}
            )
            ok, detail = await asyncio.to_thread(builder.ensure_dependencies, project_path)
            if not ok:
                builder.set_project_status(project_id, "blocked", detail)
                builder.record_activity(project_id, "dependency error", detail)
                builder.add_message(project_id, "assistant", "Dependency installation failed: " + detail)
                job_manager.update(
                    job_id, status="failed", progress=100, kind="failed", detail=detail, error=detail
                )
                yield sse("error", {"message": "Dependency installation failed: " + detail})
                yield sse("done", {"project_id": project_id, "ok": False})
                return
            yield sse("activity", {"kind": "dependencies", "detail": "Project dependencies are ready."})

        assistant_text = ""
        saw_error = False
        codex_message = message
        if approved:
            codex_message = (
                "The user explicitly approved this exact external action through MycoMind's approval gate. "
                "Approval applies only to the action described in this request; do not expand its scope. "
                "If the actual target, amount, recipient, or consequence differs materially, stop and ask again.\n\n"
                + message
            )
        async for kind, data in builder.run_codex(
            project_id,
            codex_message,
            job_id=job_id,
            execution_context=job.get("execution_context"),
        ):
            if kind == "swarm":
                event_type = str(data.get("type") or "swarm")
                metadata = {
                    key: data[key]
                    for key in ("tool_name", "server", "status", "operation", "count")
                    if data.get(key) is not None
                }
                if data.get("name"):
                    metadata["agent_name"] = data["name"]
                if data.get("role"):
                    metadata["agent_role"] = data["role"]
                job_manager.record_runtime_event(
                    job_id,
                    kind=event_type,
                    detail=data.get("detail", event_type),
                    event_type=event_type,
                    agent_id=data.get("agent_id"),
                    parent_agent=data.get("parent_agent"),
                    item_id=data.get("item_id"),
                    metadata=metadata,
                )
            elif kind == "token":
                assistant_text += data.get("text", "")
            elif kind == "error":
                saw_error = True
                builder.add_message(
                    project_id, "assistant", data.get("message", "Codex could not complete the request.")
                )
                job_manager.update(
                    job_id,
                    status="failed",
                    progress=100,
                    kind="failed",
                    detail=data.get("message", "Task failed."),
                    error=data.get("message", ""),
                )
            elif kind == "activity":
                builder.record_activity(project_id, data.get("kind", "activity"), data.get("detail", ""))
                job_manager.update(job_id, kind=data.get("kind", "activity"), detail=data.get("detail", ""))
                if data.get("event_type") in {"agent", "tool"}:
                    job_manager.record_runtime_event(
                        job_id,
                        kind=data.get("kind", "agent activity"),
                        detail=data.get("detail", ""),
                        event_type=data.get("event_type", "runtime"),
                        agent_id=data.get("agent_id"),
                        parent_agent=data.get("parent_agent"),
                        item_id=data.get("item_id"),
                        metadata=data.get("metadata") or {},
                    )
            elif kind == "phase":
                job_manager.update(
                    job_id,
                    progress=data.get("progress"),
                    phase=data.get("phase"),
                    kind="phase",
                    detail="Workflow stage: " + str(data.get("phase", "unknown")).replace("_", " "),
                    checkpoint="Workflow stage: " + str(data.get("phase", "unknown")).replace("_", " "),
                )
            elif kind == "status":
                job_manager.update(
                    job_id,
                    kind="checkpoint",
                    detail=data.get("message", "Work in progress"),
                    checkpoint=data.get("message", ""),
                )
            yield sse(kind, data)

        _, cancel_requested = job_manager.flags(job_id)
        if cancel_requested:
            job_manager.update(job_id, status="cancelled", kind="cancelled", detail="Task cancelled by user.")
        elif not saw_error:
            try:
                preview = await asyncio.to_thread(builder.start_preview, project_id)
                builder.record_activity(project_id, "preview", "Local preview running at " + preview["url"])
                yield sse("preview", preview)
                job_manager.update(
                    job_id,
                    status="completed",
                    progress=100,
                    phase="complete",
                    kind="completed",
                    detail="Build completed and preview started.",
                    checkpoint="Preview started",
                )
            except Exception as exc:  # noqa: BLE001 - build can succeed even if preview cannot start
                builder.record_activity(project_id, "preview unavailable", str(exc))
                yield sse(
                    "status",
                    {
                        "message": "The code work completed, but the preview could not start: "
                        + str(exc)[:500]
                    },
                )
                job_manager.update(
                    job_id,
                    status="completed",
                    progress=100,
                    phase="complete",
                    kind="completed",
                    detail="Code work completed; preview unavailable.",
                    checkpoint="Code changes completed",
                )
        yield sse("done", {"project_id": project_id, "ok": not saw_error})

    return StreamingResponse(
        stream(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no"},
    )


@app.get("/")
def index() -> FileResponse:
    return FileResponse(STATIC / "index.html")


library_ui_dist = builder.LIBRARY_ROOT / "packages" / "mycomind-ui-components" / "dist"
if library_ui_dist.is_dir():
    app.mount("/library-ui", StaticFiles(directory=str(library_ui_dist)), name="library-ui")

voice_components = builder.LIBRARY_ROOT / "packages" / "voice-agent-components"
if voice_components.is_dir():
    app.mount("/library-voice", StaticFiles(directory=str(voice_components)), name="library-voice")

app.mount("/static", StaticFiles(directory=str(STATIC)), name="static")
