from __future__ import annotations

import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from backend.main import app


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as test_client:
        yield test_client


def test_health_and_existing_capability_catalog(client):
    assert client.get("/api/health").status_code == 200
    payload = client.get("/api/capabilities").json()
    assert payload["read_only"] is True
    assert len(payload["capabilities"]) >= 5


def test_workspace_allowlist_rejects_unknown_panel(client):
    response = client.post("/api/workspaces/validate", json={
        "version": 1, "mode": "development", "panels": ["preview", "arbitrary-code"]
    })
    assert response.status_code == 422


def test_workspace_allowlist_accepts_registered_panels(client):
    response = client.post("/api/workspaces/validate", json={
        "version": 1, "mode": "development", "panels": ["preview", "activity", "files"]
    })
    assert response.status_code == 200
    assert response.json()["arbitrary_code_executed"] is False


def test_engine_registry_distinguishes_integrated_from_candidates(client):
    response = client.get("/api/engines")
    assert response.status_code == 200
    engines = {item["id"]: item for item in response.json()["engines"]}
    assert engines["dockview"]["status"] == "integrated"
    assert engines["openhands"]["status"] == "candidate"


def test_agent_planner_is_recommendation_only(client):
    response = client.post("/api/agents/plan", json={"task": "Audit all GitHub repositories and verify tests"})
    assert response.status_code == 200
    payload = response.json()
    assert payload["execution_performed"] is False
    assert payload["max_concurrent_agents"] >= 1


def test_builder_creates_isolated_project_from_existing_starter(tmp_path, monkeypatch):
    from backend.app import mycomind_builder as builder

    starter = tmp_path / "starter"
    starter.mkdir()
    (starter / "package.json").write_text(json.dumps({"name": "starter", "version": "1.0.0"}))
    projects = tmp_path / "projects"
    data = tmp_path / "data"
    monkeypatch.setattr(builder, "STARTER_ROOT", starter)
    monkeypatch.setattr(builder, "PROJECTS_ROOT", projects)
    monkeypatch.setattr(builder, "DATA_DIR", data)
    monkeypatch.setattr(builder, "DB_PATH", data / "test.sqlite3")

    with builder.connect() as db:
        db.executescript("""
            CREATE TABLE projects (
                id TEXT PRIMARY KEY, name TEXT NOT NULL, slug TEXT NOT NULL,
                path TEXT NOT NULL UNIQUE, template TEXT NOT NULL DEFAULT 'tanstack-start',
                created_at TEXT NOT NULL, codex_thread_id TEXT, preview_port INTEGER,
                preview_pid INTEGER, last_status TEXT NOT NULL DEFAULT 'ready',
                last_error TEXT NOT NULL DEFAULT ''
            );
            CREATE TABLE messages (
                id TEXT PRIMARY KEY, project_id TEXT NOT NULL, role TEXT NOT NULL,
                content TEXT NOT NULL, created_at TEXT NOT NULL
            );
            CREATE TABLE activity (
                id INTEGER PRIMARY KEY AUTOINCREMENT, project_id TEXT NOT NULL,
                kind TEXT NOT NULL, detail TEXT NOT NULL, created_at TEXT NOT NULL
            );
        """)

    project = builder.create_project("Test Workspace")
    project_path = Path(project["path"])
    assert project_path.is_relative_to(projects)
    assert (project_path / "README.md").is_file()
    assert json.loads((project_path / "package.json").read_text())["name"] == "test-workspace"
