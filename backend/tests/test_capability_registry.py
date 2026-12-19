from app.capability_registry import build_registry


def test_registry_includes_core_execution_surfaces():
    result = build_registry()
    ids = {item["id"] for item in result["capabilities"]}
    assert {
        "runtime.codex",
        "capabilities.router",
        "computer.playwright",
        "computer.ghostdesk",
        "projects.workspace",
        "jobs.execution",
        "approvals.policy",
        "library.catalog",
        "preview.local",
        "voice.transcription",
    } <= ids
    assert result["read_only"] is True
    assert result["summary"]["conditional"] >= 1


def test_registry_normalizes_enabled_disabled_blocked_and_custom_tools():
    result = build_registry({
        "tools": [
            {"name": "repo_search", "category": "GitHub", "risk": "low", "enabled": True},
            {"name": "legacy_shell", "category": "Machine", "risk": "high", "enabled": False, "blocked": True},
            {"name": "custom_safe", "category": "Custom", "risk": "medium", "enabled": True,
             "custom": True, "operation": "list_projects", "run_count": 2},
            {"name": "disabled_read", "category": "Files", "risk": "low", "enabled": False},
        ]
    })
    by_id = {item["id"]: item for item in result["capabilities"]}
    assert by_id["manus.repo_search"]["status"] == "available"
    assert by_id["manus.legacy_shell"]["status"] == "blocked"
    assert by_id["custom.custom_safe"]["adapter"] == "custom-safe-operation"
    assert by_id["custom.custom_safe"]["operations"] == ["list_projects"]
    assert by_id["manus.disabled_read"]["status"] == "disabled"
    assert result["summary"]["blocked"] == 1
    assert result["summary"]["disabled"] == 1


def test_registry_does_not_expose_raw_tool_arguments_or_credentials():
    result = build_registry({
        "tools": [
            {"name": "send_message", "description": "Send a message", "risk": "high",
             "enabled": True, "last_used": 123.0, "run_count": 4}
        ]
    })
    item = next(x for x in result["capabilities"] if x["id"] == "manus.send_message")
    assert item["requires_approval"] == "metadata-driven"
    assert "arguments" not in item
    assert "token" not in item


def test_capability_api_combines_surfaces_with_tool_catalog(monkeypatch):
    from app import server, tool_manager

    monkeypatch.setattr(tool_manager, "catalog", lambda: {
        "tools": [{"name": "fixture_search", "category": "Research", "risk": "low", "enabled": True}]
    })
    result = server.capabilities_catalog()
    assert result["version"] == 1
    assert any(item["id"] == "manus.fixture_search" for item in result["capabilities"])


def test_job_persists_shared_execution_context(tmp_path, monkeypatch):
    from app import job_manager
    from app import mycomind_builder as builder

    data = tmp_path / "data"
    project_path = tmp_path / "project"
    project_path.mkdir()
    monkeypatch.setattr(builder, "DATA_DIR", data)
    monkeypatch.setattr(builder, "DB_PATH", data / "mycomind.sqlite3")
    with builder.connect() as db:
        db.execute(
            "CREATE TABLE projects (id TEXT PRIMARY KEY, name TEXT, path TEXT, codex_thread_id TEXT)"
        )
        db.execute(
            "INSERT INTO projects(id,name,path,codex_thread_id) VALUES(?,?,?,?)",
            ("project-1", "Fixture", str(project_path), "thread-abc"),
        )
    job_manager.init()
    job = job_manager.create("project-1", "Inspect this project")
    context = job["execution_context"]
    assert context["job_id"] == job["id"]
    assert context["task_id"] == job["id"]
    assert context["project_id"] == "project-1"
    assert context["conversation_id"] == "thread-abc"
    assert context["workspace_path"] == str(project_path.resolve())
    assert context["trace_id"]


def test_tool_gate_carries_execution_context_metadata(tmp_path, monkeypatch):
    from app import mycomind_builder as builder
    from app import tool_gate

    monkeypatch.setattr(builder, "DATA_DIR", tmp_path)
    monkeypatch.setattr(builder, "DB_PATH", tmp_path / "gate-context.sqlite3")
    monkeypatch.setenv("MYCOMIND_PROJECT_ID", "project-9")
    monkeypatch.setenv("MYCOMIND_JOB_ID", "job-9")
    monkeypatch.setenv("MYCOMIND_TRACE_ID", "trace-9")
    monkeypatch.setenv("MYCOMIND_PARENT_AGENT", "coordinator")
    tool_gate.init()
    request = tool_gate.create("browser.fill", "hidden input")
    assert request["project_id"] == "project-9"
    assert request["job_id"] == "job-9"
    assert request["trace_id"] == "trace-9"
    assert request["parent_agent"] == "coordinator"


def test_router_prioritizes_relevant_domains_and_excludes_blocked_tools():
    from app.capability_router import recommend

    registry = build_registry({
        "tools": [
            {"name": "github_repo_search", "category": "GitHub", "risk": "low", "enabled": True,
             "description": "Search repositories and inspect branches"},
            {"name": "browser_navigate", "category": "Browser", "risk": "low", "enabled": True,
             "description": "Navigate to a website"},
            {"name": "legacy_shell", "category": "Machine", "risk": "high", "enabled": False,
             "blocked": True, "description": "Run arbitrary shell commands"},
        ]
    })
    result = recommend("Inspect my GitHub repository and review its branches", registry)
    ids = [item["id"] for item in result["recommended"]]
    assert "manus.github_repo_search" in ids
    assert "manus.legacy_shell" not in ids
    assert result["execution_performed"] is False
    assert result["blocked_tools_excluded"] is True
    assert "github" in result["matched_domains"]


def test_router_rejects_empty_task():
    import pytest

    from app.capability_router import recommend

    with pytest.raises(ValueError, match="task description"):
        recommend(" ", build_registry())


def test_mcp_capability_recommendation_tool_returns_discovery_only(monkeypatch):
    from app import manus_tools_mcp, tool_manager

    monkeypatch.setattr(tool_manager, "catalog", lambda: {
        "tools": [{"name": "repo_search", "category": "GitHub", "risk": "low", "enabled": True,
                   "description": "Search GitHub repositories"}]
    })
    response = manus_tools_mcp.handle({
        "method": "tools/call",
        "params": {"name": "mycomind_capabilities_recommend",
                   "arguments": {"task": "Search GitHub repositories"}},
    })
    import json
    result = json.loads(response["content"][0]["text"])
    assert result["mode"] == "recommendation-only"
    assert result["execution_performed"] is False
    assert any(item["id"] == "manus.repo_search" for item in result["recommended"])


def test_router_does_not_suggest_side_effect_tools_without_explicit_intent():
    from app.capability_router import recommend

    registry = build_registry({
        "tools": [
            {"name": "github_search_code", "category": "GitHub", "risk": "low", "enabled": True,
             "description": "Search code in repositories"},
            {"name": "github_commit_file", "category": "GitHub", "risk": "high", "enabled": True,
             "description": "Commit a file to a repository"},
            {"name": "github_create_pull", "category": "GitHub", "risk": "high", "enabled": True,
             "description": "Create a pull request in a GitHub repository"},
        ]
    })
    result = recommend("Inspect this GitHub repository and search its code", registry)
    ids = {item["id"] for item in result["recommended"]}
    assert "manus.github_search_code" in ids
    assert "manus.github_commit_file" not in ids
    assert "manus.github_create_pull" not in ids
