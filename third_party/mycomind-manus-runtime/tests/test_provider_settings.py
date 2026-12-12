"""Tests for local provider credential settings and Gemini auth handling."""
import stat


def test_save_gemini_key_persists_locally_without_returning_secret(tmp_path, monkeypatch):
    from app import provider_settings
    from app.config import cfg

    monkeypatch.setattr(provider_settings, "ROOT", tmp_path)
    for name, value in {
        "PROVIDER": "auto", "MODEL": "gpt-4o-mini", "MODEL_OPTIONS": "gpt-4o-mini",
        "MOCK_LLM": "false", "GEMINI_API_KEY": "", "OPENAI_API_KEY": "",
        "ANTHROPIC_API_KEY": "",
    }.items():
        monkeypatch.setenv(name, value)
    for name, value in {
        "provider": "auto", "model": "gpt-4o-mini", "model_options": ["gpt-4o-mini"],
        "mock": True, "gemini_key": "", "api_key": "", "anthropic_key": "",
    }.items():
        monkeypatch.setattr(cfg, name, value)

    secret = "test-gemini-key-never-return-this"
    result = provider_settings.save({
        "provider": "gemini", "model": "gemini-2.5-flash", "api_key": secret,
    })
    env_file = tmp_path / ".env"
    assert env_file.exists()
    assert secret in env_file.read_text()
    assert stat.S_IMODE(env_file.stat().st_mode) == 0o600
    assert result["provider"] == "gemini"
    assert result["model"] == "gemini-2.5-flash"
    assert result["configured"]["gemini"] is True
    assert result["mock"] is False
    assert secret not in str(result)
    assert cfg.gemini_key == secret


def test_clear_provider_key_removes_secret_and_returns_mock_mode(tmp_path, monkeypatch):
    from app import provider_settings
    from app.config import cfg

    monkeypatch.setattr(provider_settings, "ROOT", tmp_path)
    (tmp_path / ".env").write_text("GEMINI_API_KEY=old-secret\nPROVIDER=gemini\n")
    monkeypatch.setenv("MOCK_LLM", "false")
    monkeypatch.setenv("GEMINI_API_KEY", "old-secret")
    monkeypatch.setattr(cfg, "provider", "gemini")
    monkeypatch.setattr(cfg, "model", "gemini-2.5-flash")
    monkeypatch.setattr(cfg, "model_options", ["gemini-2.5-flash"])
    monkeypatch.setattr(cfg, "gemini_key", "old-secret")
    monkeypatch.setattr(cfg, "mock", False)
    monkeypatch.setattr(cfg, "api_key", "")
    monkeypatch.setattr(cfg, "anthropic_key", "")

    result = provider_settings.save({
        "provider": "gemini", "model": "gemini-2.5-flash", "clear_key": True,
    })
    assert "GEMINI_API_KEY=" in (tmp_path / ".env").read_text()
    assert "old-secret" not in (tmp_path / ".env").read_text()
    assert result["configured"]["gemini"] is False
    assert result["mock"] is True


def test_provider_settings_reject_invalid_provider_or_model(tmp_path, monkeypatch):
    import pytest

    from app import provider_settings

    monkeypatch.setattr(provider_settings, "ROOT", tmp_path)
    with pytest.raises(ValueError):
        provider_settings.save({"provider": "unknown", "model": "test"})
    with pytest.raises(ValueError):
        provider_settings.save({"provider": "gemini", "model": "bad model name"})


def test_gemini_api_key_is_sent_in_header_not_url(monkeypatch):
    from app import llm
    from app.config import cfg

    class Response:
        status_code = 200
        text = ""

        @staticmethod
        def json():
            return {"candidates": [{"content": {"parts": [{"text": "ok"}]}}]}

    captured = {}

    def fake_post(url, headers, json, timeout, stream):
        captured.update(url=url, headers=headers, payload=json, stream=stream)
        return Response()

    monkeypatch.setattr(cfg, "gemini_key", "header-only-secret")
    monkeypatch.setattr(cfg, "stream", False)
    monkeypatch.setattr(llm.requests, "post", fake_post)
    text, calls, usage = llm._gemini([{"role": "user", "content": "hello"}], [], None, "gemini-2.5-flash")
    assert text == "ok"
    assert calls == []
    assert "header-only-secret" not in captured["url"]
    assert captured["headers"]["x-goog-api-key"] == "header-only-secret"
