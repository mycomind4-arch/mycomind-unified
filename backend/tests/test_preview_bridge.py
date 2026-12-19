from app import preview_bridge


def test_preview_bridge_token_is_persistent_and_private(tmp_path, monkeypatch):
    path = tmp_path / "preview-bridge.token"
    monkeypatch.setattr(preview_bridge, "TOKEN_PATH", path)
    first = preview_bridge.token()
    assert len(first) >= 40
    assert preview_bridge.token() == first
    assert path.stat().st_mode & 0o077 == 0


def test_preview_bridge_only_routes_registered_project_preview(monkeypatch):
    def lookup(project_id):
        if project_id != "project-a":
            raise KeyError(project_id)
        return {"id": project_id, "preview_port": 4317}

    monkeypatch.setattr(preview_bridge.builder, "get_project", lookup)
    assert preview_bridge._target("project-a", "4317", "/") == (4317, "/")
    assert preview_bridge._target("project-a", "4318", "/") is None
    assert preview_bridge._target("project-a", "80", "/") is None
    assert preview_bridge._target("project-a", "4317", "/../../etc/passwd") is None
    assert preview_bridge._target("project-a", "4317", "/%252e%252e/etc/passwd") is None
    assert preview_bridge._target("unknown", "4317", "/") is None


def test_browser_local_preview_rewrite_is_project_scoped(monkeypatch):
    from app import playwright_mcp

    monkeypatch.setenv("MYCOMIND_PROJECT_ID", "project-a")
    monkeypatch.setattr(
        playwright_mcp.mycomind_builder, "get_project", lambda _project_id: {"preview_port": 4317}
    )
    assert playwright_mcp._browser_url("http://127.0.0.1:4317/nested?q=1") == (
        "http://host.docker.internal:4324/p/project-a/4317/nested?q=1"
    )
    try:
        playwright_mcp._browser_url("http://127.0.0.1:4318/")
    except ValueError as exc:
        assert "registered local preview port" in str(exc)
    else:
        raise AssertionError("Another project's local port must be rejected.")
    monkeypatch.delenv("MYCOMIND_PROJECT_ID")
    try:
        playwright_mcp._browser_url("http://localhost:4317/")
    except ValueError as exc:
        assert "project-scoped" in str(exc)
    else:
        raise AssertionError("Local preview must require a project-scoped agent session.")
