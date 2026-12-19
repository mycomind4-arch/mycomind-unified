from __future__ import annotations

import json

from app import ghostdesk_proxy, manus_tools_mcp, playwright_mcp, tool_gate
from app import mycomind_builder as builder


def test_tool_gate_holds_mutations_until_one_time_decision(tmp_path, monkeypatch):
    monkeypatch.setattr(builder, "DATA_DIR", tmp_path)
    monkeypatch.setattr(builder, "DB_PATH", tmp_path / "gate.sqlite3")
    tool_gate.init()

    request = tool_gate.create("mouse_click", '{"x": 420, "y": 210}')
    assert request["status"] == "pending"
    assert tool_gate.list_requests("pending")[0]["id"] == request["id"]

    approved = tool_gate.decide(request["id"], "approved")
    assert approved["status"] == "approved"
    assert tool_gate.get(request["id"])["status"] == "approved"

    import pytest

    with pytest.raises(ValueError, match="already been decided"):
        tool_gate.decide(request["id"], "denied")


def test_tool_gate_denial_is_persisted(tmp_path, monkeypatch):
    monkeypatch.setattr(builder, "DATA_DIR", tmp_path)
    monkeypatch.setattr(builder, "DB_PATH", tmp_path / "gate.sqlite3")
    tool_gate.init()
    request = tool_gate.create("key_type", "[hidden text: 8 characters]")
    denied = tool_gate.decide(request["id"], "denied")
    assert denied["status"] == "denied"
    assert tool_gate.list_requests("pending") == []


def test_ghostdesk_proxy_redacts_typed_text_and_only_allows_read_only_tools():
    preview = json.loads(
        ghostdesk_proxy._preview(
            "key_type",
            {
                "text": "private-password",
                "x": 10,
                "region": {"x": 1, "y": 2},
            },
        )
    )
    assert preview["text"] == "[hidden text: 16 characters]"
    assert preview["x"] == 10
    assert preview["region"] == "[structured value]"
    assert "key_type" not in ghostdesk_proxy.READ_ONLY
    assert {"screen_shot", "app_list", "app_running", "app_status"} <= ghostdesk_proxy.READ_ONLY
    assert "clipboard_get" not in ghostdesk_proxy.READ_ONLY


def test_codex_uses_local_ghostdesk_and_playwright_gateways(tmp_path):
    command = builder._codex_command(
        tmp_path,
        None,
        {"url": "http://127.0.0.1:3101/mcp", "token": "not-on-command-line"},
    )
    joined = " ".join(command)
    assert "ghostdesk_proxy.py" in joined
    assert "playwright_mcp.py" in joined
    assert "mcp_servers.ghostdesk.command=" in joined
    assert "mcp_servers.ghostdesk.args=" in joined
    assert "mcp_servers.browser.command=" in joined
    assert "mcp_servers.browser.args=" in joined
    assert "manus_tools_mcp.py" in joined
    assert "mcp_servers.manus.command=" in joined
    assert "mcp_servers.ghostdesk.url=" not in joined
    assert "not-on-command-line" not in joined


def test_browser_click_policy_allows_navigation_and_safe_utilities():
    assert not playwright_mcp._needs_click_approval(
        {
            "tag": "a",
            "href": "https://example.com/docs",
            "text": "Documentation",
        }
    )
    assert not playwright_mcp._needs_click_approval(
        {
            "tag": "button",
            "text": "Search",
            "inForm": False,
        }
    )
    assert not playwright_mcp._needs_click_approval(
        {
            "tag": "button",
            "text": "Close",
            "inForm": False,
        }
    )


def test_browser_click_policy_gates_forms_and_consequential_controls():
    assert playwright_mcp._needs_click_approval(
        {
            "tag": "button",
            "text": "Next",
            "inForm": True,
        }
    )
    assert playwright_mcp._needs_click_approval(
        {
            "tag": "button",
            "text": "Submit",
            "inForm": False,
        }
    )
    assert playwright_mcp._needs_click_approval(
        {
            "tag": "button",
            "text": "Save settings",
            "inForm": False,
        }
    )
    assert playwright_mcp._needs_click_approval(
        {
            "tag": "a",
            "href": "https://example.com/delete-account",
            "text": "Account",
        }
    )


def test_browser_approval_preview_redacts_values():
    preview = json.loads(
        playwright_mcp._preview(
            "browser_fill",
            {"selector": "#email", "value": "private@example.com"},
            {"tag": "input", "type": "email", "text": "", "formAction": "https://example.com/submit"},
        )
    )
    assert preview["value"] == "[hidden text: 19 characters]"
    assert "private@example.com" not in json.dumps(preview)
    assert preview["target"]["formAction"] == "https://example.com/submit"
    assert (
        playwright_mcp._safe_url("https://example.com/path?token=secret#section")
        == "https://example.com/path"
    )
    assert playwright_mcp._safe_url("https://user:password@example.com/path") == "https://example.com/path"


def test_manus_tool_gateway_filters_unsafe_host_execution_tools():
    assert {
        "bash",
        "python",
        "run_shell",
        "fetch_url",
        "http_request",
        "dev_server",
        "run_tests",
    } <= manus_tools_mcp.DISABLED
    assert "read_file" not in manus_tools_mcp.DISABLED
    assert "github_list_repos" not in manus_tools_mcp.DISABLED


def test_manus_tool_gateway_requires_approval_by_declared_risk():
    assert not manus_tools_mcp.tool_requires_approval("read_file", "[risk=low]")
    assert manus_tools_mcp.tool_requires_approval("write_file", "[risk=medium]")
    assert manus_tools_mcp.tool_requires_approval("github_merge_pull", "[risk=high]")
    assert not manus_tools_mcp.tool_requires_approval("bash", "[risk=high]")


def test_manus_approval_preview_redacts_sensitive_and_content_fields():
    preview = json.loads(
        manus_tools_mcp.safe_preview(
            "write_file",
            {
                "path": "notes.txt",
                "content": "private document text",
                "api_token": "secret-value",
            },
        )
    )
    assert preview["arguments"]["path"] == "notes.txt"
    assert preview["arguments"]["content"] == "[hidden text: 21 characters]"
    assert preview["arguments"]["api_token"] == "[redacted]"
    assert "private document text" not in json.dumps(preview)


def test_tool_manager_persists_enable_disable_overrides(tmp_path, monkeypatch):
    from app import tool_manager

    monkeypatch.setattr(tool_manager, "DATA", tmp_path)
    monkeypatch.setattr(tool_manager, "CONFIG", tmp_path / "tool-manager.json")
    monkeypatch.setattr(tool_manager, "DB", tmp_path / "tool-manager.sqlite3")
    assert tool_manager.is_enabled("read_file") is True
    assert tool_manager.set_enabled("read_file", False) == {"name": "read_file", "enabled": False}
    assert tool_manager.is_enabled("read_file") is False
    assert tool_manager.set_enabled("read_file", True)["enabled"] is True
    assert tool_manager.is_enabled("read_file") is True


def test_tool_manager_records_execution_history(tmp_path, monkeypatch):
    from app import tool_manager

    monkeypatch.setattr(tool_manager, "DATA", tmp_path)
    monkeypatch.setattr(tool_manager, "DB", tmp_path / "tool-manager.sqlite3")
    tool_manager.record_run("current_time", "success", 17)
    with tool_manager._connect() as conn:
        row = conn.execute("SELECT tool_name,status,duration_ms FROM tool_runs").fetchone()
    assert tuple(row) == ("current_time", "success", 17)


def test_tool_manager_refuses_to_enable_restricted_tools(monkeypatch):
    from app import tool_manager

    class FakeRuntime:
        def call(self, method):
            return {"tools": [{"name": "read_file"}, {"name": "bash"}]}

    monkeypatch.setattr(manus_tools_mcp, "get_runtime", lambda: FakeRuntime())
    import pytest

    with pytest.raises(ValueError, match="restricted"):
        tool_manager.update_tool("bash", True)


def test_manus_mcp_tools_list_respects_catalog_enablement(tmp_path, monkeypatch):
    from app import tool_manager

    monkeypatch.setattr(tool_manager, "DATA", tmp_path)
    monkeypatch.setattr(tool_manager, "CONFIG", tmp_path / "tool-manager.json")

    class FakeRuntime:
        def call(self, method):
            assert method == "tools/list"
            return {"tools": [{"name": "read_file"}, {"name": "current_time"}, {"name": "bash"}]}

    monkeypatch.setattr(manus_tools_mcp, "get_runtime", lambda: FakeRuntime())
    tool_manager.set_enabled("current_time", False)
    listed = manus_tools_mcp.handle({"method": "tools/list"})["tools"]
    assert [item["name"] for item in listed] == ["read_file", "mycomind_capabilities_recommend"]
    assert "does not execute actions" in listed[-1]["description"]


def test_custom_tool_builder_creates_tests_and_persists_safe_tool(tmp_path, monkeypatch):
    from app import custom_tool_builder

    monkeypatch.setattr(custom_tool_builder, "DATA", tmp_path)
    monkeypatch.setattr(custom_tool_builder, "DB", tmp_path / "custom-tools.sqlite3")
    created = custom_tool_builder.create_tool(
        "word_counter", "Count words in text", "text_stats", {"text": {"type": "string"}}
    )
    assert created["name"] == "custom_word_counter"
    result = custom_tool_builder.execute("custom_word_counter", {"text": "one two\nthree"})
    assert result == {"characters": 13, "words": 3, "lines": 2}
    assert custom_tool_builder.mcp_specs()[0]["name"] == "custom_word_counter"
    assert custom_tool_builder.update_tool("custom_word_counter", False)["enabled"] is False
    import pytest

    with pytest.raises(PermissionError, match="disabled"):
        custom_tool_builder.execute("custom_word_counter", {"text": "test"})
    custom_tool_builder.delete_tool("custom_word_counter")
    assert custom_tool_builder.list_tools() == []


def test_custom_tool_builder_rejects_arbitrary_code_and_invalid_schemas(tmp_path, monkeypatch):
    import pytest

    from app import custom_tool_builder

    monkeypatch.setattr(custom_tool_builder, "DATA", tmp_path)
    monkeypatch.setattr(custom_tool_builder, "DB", tmp_path / "custom-tools.sqlite3")
    with pytest.raises(ValueError, match="Unsupported operation"):
        custom_tool_builder.create_tool("evil", "run code", "python", {"code": {"type": "string"}})
    with pytest.raises(ValueError, match="Invalid type"):
        custom_tool_builder.create_tool("bad", "bad schema", "text_stats", {"text": {"type": "integer"}})
    with pytest.raises(ValueError, match="Unexpected or invalid arguments"):
        custom_tool_builder.create_tool("valid", "count words", "text_stats", {"text": {"type": "string"}})
        custom_tool_builder.execute("custom_valid", {"text": "ok", "extra": "not allowed"})


def test_custom_tool_mcp_registration_and_execution(tmp_path, monkeypatch):
    from app import custom_tool_builder

    monkeypatch.setattr(custom_tool_builder, "DATA", tmp_path)
    monkeypatch.setattr(custom_tool_builder, "DB", tmp_path / "custom-tools.sqlite3")
    custom_tool_builder.create_tool("slug_maker", "Make a slug", "slugify", {"text": {"type": "string"}})
    listed = manus_tools_mcp.handle({"method": "tools/list"})["tools"]
    assert any(item["name"] == "custom_slug_maker" for item in listed)
    called = manus_tools_mcp.handle(
        {
            "method": "tools/call",
            "params": {"name": "custom_slug_maker", "arguments": {"text": "My Great App"}},
        }
    )
    assert '"slug": "my-great-app"' in called["content"][0]["text"]
