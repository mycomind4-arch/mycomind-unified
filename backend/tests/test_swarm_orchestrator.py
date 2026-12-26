from app.swarm_orchestrator import coordinator_instructions, plan_swarm


def test_simple_task_uses_single_agent():
    plan = plan_swarm("Fix the typo in the footer")
    assert plan["max_concurrent_agents"] == 1
    assert plan["mode"] == "single-agent"


def test_negated_file_actions_do_not_create_implementation_workstreams():
    plan = plan_swarm("Research the project and verify the evidence. Do not modify, create, delete, or execute any project files.")
    assert "research" in plan["suggested_workstreams"]
    assert "verification" in plan["suggested_workstreams"]
    assert "implementation" not in plan["suggested_workstreams"]


def test_independent_workstreams_scale_concurrency():
    plan = plan_swarm("Research competitors, build an application, test it, and write a report across 50 websites")
    assert plan["max_concurrent_agents"] >= 4
    assert plan["bulk_work_detected"] is True
    assert {item["agent"] for item in plan["suggested_specialists"]} >= {"mycomind_researcher", "mycomind_developer", "mycomind_qa_reviewer", "mycomind_library_curator"}
    instructions = coordinator_instructions(plan)
    assert "temporary, task-specific specialist" in instructions
    assert f"Do not exceed {plan['max_concurrent_agents']}" in instructions


def test_plan_rejects_empty_task():
    import pytest
    with pytest.raises(ValueError):
        plan_swarm(" ")


def test_codex_command_uses_adaptive_thread_ceiling(tmp_path):
    from app.mycomind_builder import _codex_command
    command = _codex_command(tmp_path, None, max_concurrent_threads=5)
    assert "agents.enabled=true" in command
    assert "agents.max_concurrent_threads_per_session=5" in command


def test_job_records_swarm_plan_in_execution_context(tmp_path, monkeypatch):
    from app import job_manager
    from app import mycomind_builder as builder

    data = tmp_path / "data"
    project_path = tmp_path / "project"
    project_path.mkdir()
    monkeypatch.setattr(builder, "DATA_DIR", data)
    monkeypatch.setattr(builder, "DB_PATH", data / "mycomind.sqlite3")
    with builder.connect() as db:
        db.execute("CREATE TABLE projects (id TEXT PRIMARY KEY, name TEXT, path TEXT, codex_thread_id TEXT)")
        db.execute("INSERT INTO projects(id,name,path,codex_thread_id) VALUES(?,?,?,?)",
                   ("p", "Fixture", str(project_path), None))
    job_manager.init()
    job = job_manager.create("p", "Research 40 competitors and compare their products")
    assert job["execution_context"]["swarm_plan"]["max_concurrent_agents"] >= 4


def test_runtime_event_metadata_is_structured_and_allowlisted(tmp_path, monkeypatch):
    from app import job_manager
    from app import mycomind_builder as builder

    monkeypatch.setattr(builder, "DATA_DIR", tmp_path)
    monkeypatch.setattr(builder, "DB_PATH", tmp_path / "events.sqlite3")
    with builder.connect() as db:
        db.execute("CREATE TABLE projects (id TEXT PRIMARY KEY, name TEXT, path TEXT, codex_thread_id TEXT)")
        db.execute("INSERT INTO projects VALUES(?,?,?,?)", ("p", "Fixture", str(tmp_path), None))
    job_manager.init()
    job = job_manager.create("p", "Simple task")
    job_manager.record_runtime_event(
        job["id"], kind="spawn_agent", detail="Researcher started",
        event_type="agent", agent_id="agent-1", parent_agent="coordinator",
        item_id="item-1", metadata={"agent_name": "researcher", "status": "running", "prompt": "private text"},
    )
    event = job_manager.get(job["id"])["events"][-1]
    assert event["agent_id"] == "agent-1"
    assert event["metadata"] == {"agent_name": "researcher", "status": "running"}
    assert "prompt" not in event["metadata"]


def test_agents_plan_api_exposes_task_sizing():
    from fastapi.testclient import TestClient

    from app.server import app

    with TestClient(app) as client:
        response = client.post("/api/agents/plan", json={"task": "Research 30 competitor websites and compare features"})
    assert response.status_code == 200
    payload = response.json()
    assert payload["execution_performed"] is False
    assert payload["max_concurrent_agents"] >= 4



def test_codex_spawn_agent_item_emits_real_agent_state_without_prompt():
    from app.swarm_orchestrator import codex_item_updates

    item = {
        "id": "item_spawn",
        "type": "collab_tool_call",
        "tool": "spawn_agent",
        "sender_thread_id": "coordinator-thread",
        "receiver_thread_ids": ["agent-thread-12345"],
        "receiver_agents": [{"thread_id": "agent-thread-12345", "agent_nickname": "Research", "agent_role": "researcher"}],
        "prompt": "private task instructions that must not be logged",
        "agents_states": {"agent-thread-12345": {"status": "running", "message": "private"}},
        "status": "completed",
    }
    updates = codex_item_updates(item, "completed")
    assert updates == [{
        "type": "agent_state",
        "agent_id": "agent-thread-12345",
        "parent_agent": "coordinator-thread",
        "item_id": "item_spawn",
        "name": "Research",
        "role": "researcher",
        "status": "working",
        "operation": "spawn_agent",
        "detail": "Research: working",
    }]
    assert "prompt" not in updates[0]


def test_codex_v2_sub_agent_activity_emits_privacy_safe_lifecycle_state():
    from app.swarm_orchestrator import codex_item_updates

    updates = codex_item_updates({
        "id": "activity-1",
        "type": "sub_agent_activity",
        "kind": "started",
        "agent_thread_id": "child-thread-12345",
        "agent_path": "/root/researcher",
        "model": "gpt-5.6-luna",
        "reasoning_effort": "low",
    }, "completed")
    assert updates == [{
        "type": "agent_state",
        "agent_id": "child-thread-12345",
        "parent_agent": "coordinator",
        "item_id": "activity-1",
        "name": "researcher",
        "role": "/root/researcher",
        "status": "working",
        "operation": "started",
        "detail": "researcher: started",
    }]
    assert "model" not in updates[0]
    assert "reasoning_effort" not in updates[0]


def test_codex_wait_updates_multiple_agent_states():
    from app.swarm_orchestrator import codex_item_updates

    updates = codex_item_updates({
        "id": "wait-1",
        "type": "collab_tool_call",
        "tool": "wait",
        "sender_thread_id": "coordinator",
        "receiver_thread_ids": ["a", "b"],
        "agents_states": {"a": {"status": "completed"}, "b": {"status": "running"}},
        "status": "completed",
    }, "completed")
    assert {item["agent_id"]: item["status"] for item in updates} == {"a": "completed", "b": "working"}


def test_codex_tool_updates_omit_arguments_and_results():
    from app.swarm_orchestrator import codex_item_updates

    updates = codex_item_updates({
        "id": "tool-1",
        "type": "mcp_tool_call",
        "server": "github",
        "tool": "search_repositories",
        "arguments": {"token": "secret", "query": "private repo"},
        "result": {"content": "private response"},
        "status": "completed",
    }, "completed")
    assert updates[0]["tool_name"] == "search_repositories"
    assert "arguments" not in updates[0]
    assert "result" not in updates[0]



def test_codex_spawn_start_without_receiver_ids_reports_only_coordination():
    from app.swarm_orchestrator import codex_item_updates

    updates = codex_item_updates({
        "id": "spawn-start",
        "type": "collab_tool_call",
        "tool": "spawn_agent",
        "sender_thread_id": "coordinator",
        "receiver_thread_ids": [],
        "status": "in_progress",
        "prompt": "sensitive prompt",
    }, "started")
    assert len(updates) == 1
    assert updates[0]["type"] == "coordination"
    assert "prompt" not in updates[0]



def test_collaboration_and_tool_events_never_return_raw_private_arguments():
    from app.swarm_orchestrator import codex_item_updates

    collab = codex_item_updates({
        "id": "private-collab", "type": "collab_tool_call", "tool": "spawn_agent",
        "sender_thread_id": "parent", "receiver_thread_ids": ["child"],
        "prompt": "do something private",
        "agents_states": {"child": {"status": "running", "message": "private result"}},
    }, "completed")
    tool = codex_item_updates({
        "id": "private-tool", "type": "mcp_tool_call", "tool": "send_message",
        "arguments": {"password": "secret"}, "result": {"content": "private response"},
    }, "completed")
    combined = str(collab + tool)
    assert "do something private" not in combined
    assert "private result" not in combined
    assert "secret" not in combined
    assert "private response" not in combined



def test_runtime_event_touches_parent_job_for_recent_activity_ordering(tmp_path, monkeypatch):
    from app import job_manager
    from app import mycomind_builder as builder

    data = tmp_path / "data"
    project_path = tmp_path / "project"
    project_path.mkdir()
    monkeypatch.setattr(builder, "DATA_DIR", data)
    monkeypatch.setattr(builder, "DB_PATH", data / "mycomind.sqlite3")
    with builder.connect() as db:
        db.execute("CREATE TABLE projects (id TEXT PRIMARY KEY, name TEXT, path TEXT, codex_thread_id TEXT)")
        db.execute("INSERT INTO projects VALUES(?,?,?,?)", ("p", "Fixture", str(project_path), None))
    job_manager.init()
    job = job_manager.create("p", "Simple task")
    before = job["updated_at"]
    job_manager.record_runtime_event(job["id"], kind="tool_activity", detail="Tool ran", event_type="tool_activity")
    after = job_manager.get(job["id"])["updated_at"]
    assert after >= before



def test_safe_codex_item_labels_hide_command_arguments_and_search_prompts():
    from app.swarm_orchestrator import safe_codex_item_label

    command = safe_codex_item_label({
        "type": "command_execution",
        "command": "python deploy.py --token super-secret-value",
    }, "started")
    search = safe_codex_item_label({
        "type": "web_search",
        "query": "private medical research query",
    }, "started")
    assert command == "Workspace command · python · started"
    assert "super-secret-value" not in command
    assert search == "Web search · started"
    assert "private medical research query" not in search



def test_swarm_demo_replays_codex_shaped_events_without_real_execution():
    from fastapi.testclient import TestClient

    from app.server import app

    with TestClient(app) as client:
        response = client.post("/api/agents/demo", json={})

    assert response.status_code == 200
    stream = response.text
    assert "event: job" in stream
    assert '"simulated": true' in stream
    assert "event: swarm" in stream
    assert "Research analyst" in stream
    assert "Full-stack developer" in stream
    assert "QA reviewer" in stream
    assert "event: done" in stream
    assert "No websites were contacted" in stream
    assert "No project files were written" in stream
    assert "No tests were actually executed" in stream



def test_swarm_demo_persists_simulation_events_in_selected_project_job(tmp_path, monkeypatch):
    import asyncio
    import json

    from app import job_manager
    from app import mycomind_builder as builder
    from app.server import agent_swarm_demo

    data_dir = tmp_path / "data"
    project_dir = tmp_path / "project"
    project_dir.mkdir()
    monkeypatch.setattr(builder, "DATA_DIR", data_dir)
    monkeypatch.setattr(builder, "DB_PATH", data_dir / "test.sqlite3")
    with builder.connect() as db:
        db.execute("CREATE TABLE projects (id TEXT PRIMARY KEY, name TEXT, path TEXT, codex_thread_id TEXT)")
        db.execute("INSERT INTO projects VALUES(?,?,?,?)", ("demo-project", "Fixture", str(project_dir), None))
    job_manager.init()

    async def collect_stream():
        response = await agent_swarm_demo({"project_id": "demo-project"})
        chunks = []
        async for chunk in response.body_iterator:
            chunks.append(chunk.decode() if isinstance(chunk, bytes) else str(chunk))
        return "".join(chunks)

    stream = asyncio.run(collect_stream())
    frames = [line[6:] for line in stream.splitlines() if line.startswith("data: ")]
    job_frame = next(json.loads(frame) for frame in frames if "job_id" in json.loads(frame))
    job = job_manager.get(job_frame["job_id"])
    assert job["status"] == "completed"
    assert job["title"].startswith("SIMULATION")
    assert job["execution_context"]["simulated"] is True
    assert job["execution_context"]["swarm_plan"]["mode"] == "demo"
    event_types = {event["event_type"] for event in job["events"]}
    assert "simulation_agent_state" in event_types
    assert "simulation_tool_activity" in event_types
    assert "simulation_artifact" in event_types
    assert "SIMULATION" in stream
