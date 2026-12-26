from __future__ import annotations

import json
import shutil
import tomllib
import uuid
from pathlib import Path

import pytest

from app import agent_team
from app import mycomind_builder as builder


def test_codex_command_uses_approval_sandbox_without_conflicting_flag(tmp_path):
    fresh = builder._codex_command(tmp_path, None)
    resumed = builder._codex_command(tmp_path, "thread-123")

    for command in (fresh, resumed):
        assert "--approve-for-me" not in command
        assert command[command.index("--sandbox") + 1] == "workspace-write"
        assert command[command.index("--ask-for-approval") + 1] == "on-request"
        assert command[command.index("--enable") + 1] == "multi_agent_v2"
        assert "agents.enabled=true" in command
        assert "agents.max_concurrent_threads_per_session=3" in command
        assert "manus_tools_mcp.py" in " ".join(command)
        assert "mcp_servers.manus.command=" in " ".join(command)
        assert "mcp_servers.manus.args=" in " ".join(command)
        assert command[command.index("exec") + 1] in {"resume", "--ignore-user-config"}

    assert "--json" in fresh
    assert fresh[-2:] == ["--skip-git-repo-check", "-"]
    assert resumed[-2:] == ["thread-123", "-"]


def test_slugify_is_stable_and_safe():
    assert builder.slugify("Appeal Mail — New UI!") == "appeal-mail-new-ui"
    assert builder.slugify("   ") == "new-app"




def test_recent_conversations_returns_latest_project_chats_first(tmp_path, monkeypatch):
    data_root = tmp_path / "data"
    monkeypatch.setattr(builder, "DATA_DIR", data_root)
    monkeypatch.setattr(builder, "DB_PATH", data_root / "mycomind.sqlite3")
    with builder.connect() as db:
        db.executescript(
            """
            CREATE TABLE projects (id TEXT PRIMARY KEY, name TEXT NOT NULL);
            CREATE TABLE messages (
                id TEXT PRIMARY KEY, project_id TEXT NOT NULL, role TEXT NOT NULL,
                content TEXT NOT NULL, created_at TEXT NOT NULL
            );
            """
        )
        db.executemany(
            "INSERT INTO projects(id,name) VALUES(?,?)",
            [("older", "Older app"), ("newer", "Newer app"), ("empty", "Empty app")],
        )
        db.executemany(
            "INSERT INTO messages(id,project_id,role,content,created_at) VALUES(?,?,?,?,?)",
            [
                ("m1", "older", "user", "Build a landing page", "2026-12-01T10:00:00+00:00"),
                ("m2", "older", "assistant", "Done", "2026-12-01T10:01:00+00:00"),
                ("m3", "newer", "user", "  Analyze my repository   and suggest fixes  ", "2026-12-02T11:00:00+00:00"),
            ],
        )

    recent = builder.list_recent_conversations()
    assert [item["project_id"] for item in recent] == ["newer", "older"]
    assert recent[0]["title"] == "Analyze my repository and suggest fixes"
    assert recent[0]["project_name"] == "Newer app"
    assert len(builder.list_recent_conversations(1)) == 1


def test_library_catalog_finds_shared_ui_and_foundations():
    items = builder.library_catalog()
    names = {item["name"] for item in items}
    assert "@mycomind/ui-components" in names
    assert "@mycomind/forms-engine" in names
    assert "@mycomind/backend-foundation" in names
    foundry = next(item for item in items if item["name"] == "@mycomind/component-foundry-sandbox")
    assert "ReUI" in foundry["description"] or "Data Grid" in foundry["description"]


def test_build_prompt_prioritizes_existing_library_and_frontend_scope(tmp_path):
    project = {
        "name": "Sample",
        "path": str(tmp_path),
    }
    (tmp_path / ".mycomind").mkdir()
    (tmp_path / ".mycomind" / "library-index.json").write_text(
        json.dumps({"library_catalog": [{"name": "@mycomind/ui-components", "kind": "package"}]})
    )
    (tmp_path / "package.json").write_text(json.dumps({"dependencies": {"@mycomind/ui-components": "0.4.0"}}))
    prompt = builder.build_prompt(project, "Build a frontend-only landing page.")
    assert "MYCOMIND BUILD SKILL" in prompt
    assert "Search the staged MycoMind library packages first." in prompt
    assert "LIBRARY DISCOVERY CHECKLIST" in prompt
    assert "actual exports and TypeScript declarations" in prompt
    assert "LIBRARY-FIRST REQUIREMENT" in prompt
    assert "@mycomind/ui-components" in prompt
    assert "do not invent or build a backend" in prompt
    assert "Do not deploy, publish, push to GitHub" in prompt


def test_register_project_rejects_paths_outside_projects():
    with pytest.raises(ValueError, match="Projects must live"):
        builder.register_project("Outside", Path("/tmp/not-a-project"))


def test_create_project_stages_tanstack_starter_and_library_snapshot(tmp_path, monkeypatch):
    project_root = tmp_path / "projects" / "builder-test-root"
    data_root = tmp_path / "data"
    monkeypatch.setattr(builder, "PROJECTS_ROOT", project_root)
    monkeypatch.setattr(builder, "DATA_DIR", data_root)
    monkeypatch.setattr(builder, "DB_PATH", data_root / "mycomind.sqlite3")
    monkeypatch.setattr(
        builder,
        "STARTER_ROOT",
        builder.PROJECT_ROOT / "templates" / "tanstack-start",
    )
    monkeypatch.setattr(builder, "LIBRARY_ROOT", builder.PROJECT_ROOT)
    try:
        builder.init_store()
        project = builder.create_project("Builder Test App")
        path = Path(project["path"])
        assert path.is_dir()
        assert (path / "src" / "routes" / "index.tsx").is_file()
        assert (path / "vendor" / "mycomind-ui-components-0.4.0.tgz").is_file()
        assert (path / "AGENTS.md").is_file()
        assert (path / ".codex" / "agents" / "developer.toml").is_file()
        assert len(json.loads((path / ".mycomind" / "agent-team.json").read_text())["agents"]) == 8
        manifest = json.loads((path / ".mycomind" / "library-index.json").read_text())
        assert any(item["name"] == "@mycomind/ui-components" for item in manifest["library_catalog"])
        package = json.loads((path / "package.json").read_text())
        assert package["name"] == "builder-test-app"
        staged = builder.stage_library_packages(project["id"], "Build a property rental management app")
        assert any(item["name"] == "@mycomind/marketplace-domain-engine" for item in staged)
        manifest_after = json.loads((path / ".mycomind" / "library-index.json").read_text())
        assert any(
            item["name"] == "@mycomind/marketplace-domain-engine"
            for item in manifest_after["staged_packages"]
        )
        builder._write_guidance(path, "Builder Test App")
        manifest_after_restart = json.loads((path / ".mycomind" / "library-index.json").read_text())
        assert any(
            item["name"] == "@mycomind/marketplace-domain-engine"
            for item in manifest_after_restart["staged_packages"]
        )
        staged_path = path / next(
            item["project_path"]
            for item in manifest_after_restart["staged_packages"]
            if item["name"] == "@mycomind/marketplace-domain-engine"
        )
        assert staged_path.stat().st_mode & 0o222 == 0
        ui_staged = builder.stage_library_packages(
            project["id"],
            "Build a polished frontend using my UI components and legal evidence UI from the library. Frontend only.",
        )
        ui_names = {item["name"] for item in ui_staged}
        assert "@mycomind/component-foundry-sandbox" in ui_names
        assert "@mycomind/component-integrations" not in ui_names
        assert "@mycomind/tanstack-starter" not in ui_names
        assert "@mycomind/marketplace-domain-engine" not in ui_names
        assert "@mycomind4/evidence-graph" not in ui_names
        assert "@mycomind4/veritio-evidence-engine" not in ui_names
        foundry_item = next(
            item for item in ui_staged if item["name"] == "@mycomind/component-foundry-sandbox"
        )
        foundry_path = path / foundry_item["project_path"]
        assert (foundry_path / "COMPONENT-CATALOG.md").is_file()
        assert (foundry_path / "PROMOTION-MAP.md").is_file()
    finally:
        shutil.rmtree(project_root, ignore_errors=True)


def test_github_import_rejects_non_github_urls(tmp_path, monkeypatch):
    monkeypatch.setattr(builder, "PROJECTS_ROOT", tmp_path / "projects")
    with pytest.raises(ValueError, match="GitHub repository URL"):
        builder.import_github_project("https://example.com/owner/repo")


def test_github_import_clones_into_separate_project_folder(tmp_path, monkeypatch):
    project_root = tmp_path / "projects" / "github-import"
    data_root = tmp_path / "data"
    monkeypatch.setattr(builder, "PROJECTS_ROOT", project_root)
    monkeypatch.setattr(builder, "DATA_DIR", data_root)
    monkeypatch.setattr(builder, "DB_PATH", data_root / "mycomind.sqlite3")
    builder.init_store()
    monkeypatch.setattr(builder.shutil, "which", lambda name: "/usr/local/bin/gh" if name == "gh" else None)

    def fake_run(command, **kwargs):
        target = Path(command[4])
        (target / ".git").mkdir(parents=True)
        (target / "README.md").write_text("# Imported repo")
        return type("Result", (), {"returncode": 0, "stdout": "", "stderr": ""})()

    monkeypatch.setattr(builder.subprocess, "run", fake_run)
    try:
        project = builder.import_github_project(
            "https://github.com/example/sample-repo.git",
            name="Imported Sample",
            branch="main",
        )
        path = Path(project["path"])
        assert path == project_root / "imported-sample"
        assert (path / ".git").is_dir()
        metadata = json.loads((path / ".mycomind" / "github-import.json").read_text())
        assert metadata["repository"] == "https://github.com/example/sample-repo"
        assert metadata["branch"] == "main"
        assert metadata["original_repository_preserved"] is True
        assert project["template"] == "github-import"
    finally:
        shutil.rmtree(project_root, ignore_errors=True)


def test_dependency_installer_handles_bun_and_npm_lockfiles_without_bun(tmp_path, monkeypatch):
    (tmp_path / "package.json").write_text('{"name":"dual-lock-project"}')
    (tmp_path / "bun.lock").write_text("{}")
    (tmp_path / "package-lock.json").write_text("{}")
    commands = []
    monkeypatch.setattr(builder.shutil, "which", lambda name: "/usr/bin/npm" if name == "npm" else None)

    def fake_run(command, **kwargs):
        commands.append(command)
        return type("Result", (), {"returncode": 0, "stdout": "installed", "stderr": ""})()

    monkeypatch.setattr(builder.subprocess, "run", fake_run)
    ok, detail = builder.ensure_dependencies(tmp_path)
    assert ok is True
    assert detail == "installed"
    assert commands == [["npm", "install", "--no-audit", "--no-fund"]]


def test_local_project_import_copies_without_changing_source_and_preserves_git(tmp_path, monkeypatch):
    project_root = tmp_path / "projects" / "local-import"
    source = tmp_path / "source-app"
    (source / ".git").mkdir(parents=True)
    (source / "src").mkdir()
    (source / "src" / "main.py").write_text("print('hello')")
    (source / "requirements.txt").write_text("fastapi\n")
    (source / "node_modules").mkdir()
    (source / "node_modules" / "ignored.js").write_text("ignored")
    (source / ".env").write_text("SECRET=do-not-copy")
    data_root = tmp_path / "data"
    monkeypatch.setattr(builder, "PROJECTS_ROOT", project_root)
    monkeypatch.setattr(builder, "DATA_DIR", data_root)
    monkeypatch.setattr(builder, "DB_PATH", data_root / "mycomind.sqlite3")
    builder.init_store()
    try:
        project = builder.import_local_project(str(source), name="Imported Local App")
        target = Path(project["path"])
        assert target == project_root / "imported-local-app"
        assert (target / "src" / "main.py").read_text() == "print('hello')"
        assert (target / ".git").is_dir()
        assert not (target / "node_modules").exists()
        assert not (target / ".env").exists()
        assert (source / ".env").is_file()
        meta = json.loads((target / ".mycomind" / "local-import.json").read_text())
        assert meta["original_source_preserved"] is True
        assert meta["git_history_preserved"] is True
        assert project["template"] == "local-import"
    finally:
        shutil.rmtree(project_root, ignore_errors=True)


def test_local_project_import_rejects_builder_and_workspace_paths(tmp_path, monkeypatch):
    project_root = tmp_path / "projects" / "local-import"
    monkeypatch.setattr(builder, "PROJECTS_ROOT", project_root)
    project_root.mkdir(parents=True)
    with pytest.raises(ValueError, match="already inside"):
        builder.import_local_project(str(project_root))
    with pytest.raises(ValueError, match="builder or central component library"):
        builder.import_local_project(str(builder.ROOT))


def test_browser_folder_upload_creates_separate_project_and_filters_secrets(tmp_path, monkeypatch):
    from fastapi.testclient import TestClient

    from app.server import app

    project_root = tmp_path / "projects" / "browser-import"
    data_root = tmp_path / "data"
    monkeypatch.setattr(builder, "PROJECTS_ROOT", project_root)
    monkeypatch.setattr(builder, "DATA_DIR", data_root)
    monkeypatch.setattr(builder, "DB_PATH", data_root / "mycomind.sqlite3")
    builder.init_store()
    try:
        with TestClient(app) as client:
            response = client.post(
                "/api/projects/import-local-folder",
                data={"name": "Browser Imported Sample"},
                files=[
                    ("files", ("sample/README.md", b"# Sample project", "text/markdown")),
                    ("files", ("sample/src/main.py", b"print('ok')", "text/plain")),
                    ("files", ("sample/.env", b"SECRET=not-copied", "text/plain")),
                    ("files", ("sample/node_modules/ignored.js", b"ignored", "text/javascript")),
                ],
            )
        assert response.status_code == 200, response.text
        payload = response.json()
        target = Path(payload["path"])
        assert target == project_root / "browser-imported-sample"
        assert (target / "README.md").read_text() == "# Sample project"
        assert (target / "src" / "main.py").is_file()
        assert not (target / ".env").exists()
        assert not (target / "node_modules").exists()
        metadata = json.loads((target / ".mycomind" / "local-import.json").read_text())
        assert metadata["provider"] == "browser-folder-picker"
        assert metadata["original_source_preserved"] is True
        assert metadata["git_history_preserved"] is False
    finally:
        shutil.rmtree(project_root, ignore_errors=True)


def test_preview_detection_finds_nested_web_app_package(tmp_path):
    project = tmp_path / "monorepo"
    web = project / "frontend" / "web"
    web.mkdir(parents=True)
    (project / ".mycomind").mkdir()
    (project / ".mycomind" / "package.json").write_text('{"name":"library-metadata"}')
    (web / "package.json").write_text('{"name":"actual-web-app"}')
    cwd, command, kind = builder._preview_command(project, 4555)
    assert cwd == web
    assert command[:3] == ["npm", "run", "dev"]
    assert kind == "node"


def test_preview_detection_supports_python_control_panel_and_static_site(tmp_path):
    python_project = tmp_path / "python-ui"
    python_project.mkdir()
    (python_project / "sbxui").write_text("#!/usr/bin/env python3\n")
    cwd, command, kind = builder._preview_command(python_project, 4556)
    assert cwd == python_project
    assert command[1].endswith("/sbxui")
    assert "--no-browser" in command
    assert kind == "sbxui"

    static_project = tmp_path / "static-site"
    (static_project / "public").mkdir(parents=True)
    (static_project / "public" / "index.html").write_text("<h1>hello</h1>")
    cwd, command, kind = builder._preview_command(static_project, 4557)
    assert cwd == static_project / "public"
    assert command[1:4] == ["-m", "http.server", "4557"]
    assert kind == "static"


def test_preview_uses_next_hostname_flags_and_repairs_missing_workspace_packages(tmp_path):
    project = tmp_path / "next-app"
    project.mkdir()
    (project / "package.json").write_text('{"scripts":{"dev":"next dev"}}')
    workspace = project / "pnpm-workspace.yaml"
    workspace.write_text("allowBuilds:\n  esbuild: true\n")

    builder._repair_pnpm_workspace(project)
    assert "packages:" in workspace.read_text()
    cwd, command, kind = builder._preview_command(project, 4558)
    assert cwd == project
    assert command[-4:] == ["-H", "127.0.0.1", "-p", "4558"]
    assert "--host" not in command
    assert kind == "node"


def test_agent_team_writes_native_codex_roles_and_preserves_other_config(tmp_path):
    codex_dir = tmp_path / ".codex"
    codex_dir.mkdir()
    config = codex_dir / "config.toml"
    original_config = (
        'model = "existing-model"' + chr(10) + "[projects]" + chr(10) + "trusted = true" + chr(10)
    )
    config.write_text(original_config)
    existing_role = codex_dir / "agents"
    existing_role.mkdir()
    (existing_role / "developer.toml").write_text('name = "my-custom-developer"')
    agent_team.configure_project(tmp_path)
    agent_team.configure_project(tmp_path)
    assert config.read_text() == original_config
    for agent in agent_team.AGENTS:
        role_path = existing_role / agent["file"]
        if agent["file"] == "developer.toml":
            role_path = existing_role / "mycomind-developer.toml"
        role = tomllib.loads(role_path.read_text())
        assert role["name"] == agent["name"]
        assert role["developer_instructions"]
    assert (tmp_path / ".mycomind" / "agent-team.json").is_file()


def test_workflow_phase_markers_are_parsed_and_hidden_from_chat():
    message = "MYCOMIND_PHASE: planning\nPlan first.\nMYCOMIND_PHASE: qa_review\nReview independently."
    phases, visible = agent_team.extract_phase_markers(message)
    assert phases == ["planning", "qa_review"]
    assert visible == "Plan first.\nReview independently."
    assert agent_team.extract_phase_markers("MYCOMIND_PHASE: unknown\nKeep this") == (
        [],
        "MYCOMIND_PHASE: unknown\nKeep this",
    )
    assert agent_team.extract_phase_markers("MYCOMIND_PHASE: complete") == ([], "MYCOMIND_PHASE: complete")
    assert agent_team.WORKFLOW_PHASES["final_verification"] == 96
    assert "MYCOMIND_PHASE: browser_qa" in agent_team.TEAM_INSTRUCTIONS
    assert "mycomind_qa_reviewer" in agent_team.TEAM_INSTRUCTIONS
    assert "mycomind_security_reviewer" in agent_team.TEAM_INSTRUCTIONS


def test_agent_team_roster_is_explicit_about_inherited_permissions():
    roster = agent_team.roster()
    assert roster["enabled"] is True
    assert roster["max_concurrent_specialists"] == 6
    assert roster["concurrency_policy"].startswith("adaptive-per-task")
    assert len(roster["agents"]) == 8
    assert "Content Strategist" in {agent["title"] for agent in roster["agents"]}
    assert "inherit" in roster["permissions_note"]


def test_agents_api_exposes_configured_specialists():
    from fastapi.testclient import TestClient

    from app.server import app

    with TestClient(app) as client:
        response = client.get("/api/agents")
    assert response.status_code == 200
    payload = response.json()
    assert payload["enabled"] is True
    assert payload["max_concurrent_specialists"] == 6
    assert payload["concurrency_policy"].startswith("adaptive-per-task")
    assert {agent["title"] for agent in payload["agents"]} == {
        "Planner",
        "Researcher",
        "Developer",
        "QA Reviewer",
        "Security Reviewer",
        "Library Curator",
        "Computer Operator",
        "Content Strategist",
    }


def test_job_manager_persists_events_checkpoints_and_controls(tmp_path, monkeypatch):
    from app import job_manager

    data_root = tmp_path / "data"
    monkeypatch.setattr(builder, "DATA_DIR", data_root)
    monkeypatch.setattr(builder, "DB_PATH", data_root / "mycomind.sqlite3")
    builder.init_store()
    project_id = "job-test-project"
    with builder.connect() as db:
        db.execute(
            "INSERT INTO projects(id,name,slug,path,template,created_at) VALUES(?,?,?,?,?,?)",
            (project_id, "Job Test", "job-test", str(tmp_path), "test", builder.now()),
        )
    job = job_manager.create(project_id, "Build the app and verify it")
    job_manager.update(
        job["id"], status="running", progress=20, phase="planning", kind="started", detail="Started"
    )
    job_manager.update(
        job["id"],
        progress=55,
        phase="qa_review",
        kind="checkpoint",
        detail="Tests passed",
        checkpoint="Tests passed",
    )
    current = job_manager.get(job["id"])
    assert current["status"] == "running"
    assert current["progress"] == 55
    assert current["checkpoint"] == "Tests passed"
    assert current["phase"] == "qa_review"
    assert [event["kind"] for event in current["events"]] == ["queued", "started", "checkpoint"]

    job_manager.control(job["id"], "pause")
    assert job_manager.flags(job["id"]) == (True, False)
    job_manager.control(job["id"], "resume")
    assert job_manager.flags(job["id"]) == (False, False)
    job_manager.control(job["id"], "cancel")
    assert job_manager.flags(job["id"]) == (False, True)
    assert job_manager.list_jobs(project_id)[0]["id"] == job["id"]


def test_jobs_api_lists_saved_jobs():
    from fastapi.testclient import TestClient

    from app.server import app

    with TestClient(app) as client:
        response = client.get("/api/jobs")
    assert response.status_code == 200
    assert isinstance(response.json(), list)


def test_approval_manager_requires_exact_one_time_approval(tmp_path, monkeypatch):
    from app import approval_manager

    data_root = tmp_path / "data"
    monkeypatch.setattr(builder, "DATA_DIR", data_root)
    monkeypatch.setattr(builder, "DB_PATH", data_root / "mycomind.sqlite3")
    builder.init_store()
    with builder.connect() as db:
        db.execute(
            "INSERT INTO projects(id,name,slug,path,template,created_at) VALUES(?,?,?,?,?,?)",
            ("approval-project", "Approval Test", "approval-test", str(tmp_path), "test", builder.now()),
        )
    approval_manager.init()
    prompt = "Deploy the Appeal Mail site to production"
    risk = approval_manager.classify(prompt)
    assert risk and risk[0] == "publishing"
    approval = approval_manager.request("approval-project", prompt, *risk)
    assert approval["status"] == "pending"
    assert approval["trace_id"]
    assert approval["parent_agent"] == "coordinator"
    assert not approval_manager.consume(approval["id"], "approval-project", prompt)
    approved = approval_manager.decide(approval["id"], "approved")
    assert approved["status"] == "approved"
    assert approval_manager.consume(approval["id"], "approval-project", prompt)
    assert not approval_manager.consume(approval["id"], "approval-project", prompt)
    assert not approval_manager.consume(approval["id"], "approval-project", prompt + " now")


def test_approval_gate_blocks_high_impact_chat_before_creating_job(tmp_path, monkeypatch):
    from fastapi.testclient import TestClient

    from app import approval_manager
    from app.server import app

    data_root = tmp_path / "data"
    monkeypatch.setattr(builder, "DATA_DIR", data_root)
    monkeypatch.setattr(builder, "DB_PATH", data_root / "mycomind.sqlite3")
    builder.init_store()
    with builder.connect() as db:
        db.execute(
            "INSERT INTO projects(id,name,slug,path,template,created_at) VALUES(?,?,?,?,?,?)",
            ("gate-project", "Gate Test", "gate-test", str(tmp_path), "test", builder.now()),
        )
    approval_manager.init()
    with TestClient(app) as client:
        response = client.post(
            "/api/chat",
            json={"project_id": "gate-project", "message": "Deploy this site to production"},
        )
        assert response.status_code == 202
        payload = response.json()
        assert payload["approval_required"] is True
        assert payload["approval"]["status"] == "pending"
        assert client.get("/api/jobs?project_id=gate-project").json() == []
        assert client.post(f"/api/approvals/{payload['approval']['id']}/denied", json={}).status_code == 200
        assert client.get("/api/approvals?project_id=gate-project").json() == []
