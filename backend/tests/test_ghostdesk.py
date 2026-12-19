import json

from app import ghostdesk, mycomind_builder


def test_ghostdesk_config_is_local_and_persistent(tmp_path, monkeypatch):
    config_path = tmp_path / "ghostdesk.json"
    monkeypatch.setattr(ghostdesk, "DATA_DIR", tmp_path)
    monkeypatch.setattr(ghostdesk, "CONFIG_PATH", config_path)

    first = ghostdesk.mcp_config()
    second = ghostdesk.mcp_config()

    assert first == second
    assert first["url"] == "http://127.0.0.1:3101/mcp"
    assert len(first["token"]) >= 40
    assert config_path.stat().st_mode & 0o077 == 0
    assert json.loads(config_path.read_text())["token"] == first["token"]


def test_ghostdesk_status_handles_missing_docker(monkeypatch):
    monkeypatch.setattr(ghostdesk.shutil, "which", lambda _: None)
    result = ghostdesk.status()
    assert result["available"] is False
    assert result["state"] == "docker-missing"


def test_codex_command_attaches_ghostdesk_only_when_running(tmp_path, monkeypatch):
    monkeypatch.setattr(ghostdesk, "status", lambda: {"running": True})
    monkeypatch.setattr(
        ghostdesk,
        "mcp_config",
        lambda: {
            "url": "http://127.0.0.1:3101/mcp",
            "token": "test-token",
        },
    )
    command = mycomind_builder._codex_command(tmp_path, None, ghostdesk.mcp_config())
    assert "ghostdesk_proxy.py" in " ".join(command)
    assert "manus_tools_mcp.py" in " ".join(command)
    assert any("mcp_servers.ghostdesk.command=" in value for value in command)
    assert any("mcp_servers.ghostdesk.args=" in value for value in command)
    assert not any("mcp_servers.ghostdesk.url=" in value for value in command)
    assert not any("MYCOMIND_GHOSTDESK_TOKEN" in value for value in command)
    assert "test-token" not in " ".join(command)
    assert "--ignore-user-config" in command
    assert command[command.index("--sandbox") + 1] == "workspace-write"
    assert command[command.index("--ask-for-approval") + 1] == "on-request"
    assert "--approve-for-me" not in command


def test_ghostdesk_container_is_loopback_only_and_resource_bounded(monkeypatch):
    calls = []
    monkeypatch.setattr(
        ghostdesk,
        "status",
        lambda: {
            "available": True,
            "running": False,
            "state": "not-created",
        },
    )
    monkeypatch.setattr(ghostdesk, "_config", lambda: {"token": "local-test-token"})
    monkeypatch.setattr(
        ghostdesk.shutil, "disk_usage", lambda _: type("DiskUsage", (), {"free": 10 * 1024**3})()
    )

    def fake_run(args, timeout=20):
        calls.append(args)
        if args[:2] == ["image", "inspect"]:
            raise RuntimeError("image not cached")
        return type("Result", (), {"stdout": "", "stderr": "", "returncode": 0})()

    monkeypatch.setattr(ghostdesk, "_run", fake_run)
    ghostdesk.start()
    run_args = next(args for args in calls if args[0] == "run")
    assert "--memory" in run_args and run_args[run_args.index("--memory") + 1] == "2g"
    assert "--cpus" in run_args and run_args[run_args.index("--cpus") + 1] == "1.5"
    assert "127.0.0.1:3101:3000" in run_args
    assert "127.0.0.1:6181:6080" in run_args
    assert not any(value.startswith("0.0.0.0:") for value in run_args)
