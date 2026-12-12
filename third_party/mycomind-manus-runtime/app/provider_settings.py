"""Local provider credential and model settings.

Secrets are stored only in the local, gitignored .env file with owner-only
permissions. API responses expose configuration status, never credential values.
"""
import os
import re
import tempfile

from .config import ROOT, cfg

PROVIDERS = {
    "gemini": ("GEMINI_API_KEY", "gemini_key"),
    "openai": ("OPENAI_API_KEY", "api_key"),
    "anthropic": ("ANTHROPIC_API_KEY", "anthropic_key"),
}
MODEL_PATTERN = re.compile(r"^[A-Za-z0-9._:/-]{1,120}$")


def status() -> dict:
    return {
        "provider": cfg.provider if cfg.provider in PROVIDERS else "openai",
        "model": cfg.model,
        "mock": cfg.mock,
        "configured": {
            "gemini": bool(cfg.gemini_key),
            "openai": bool(cfg.api_key),
            "anthropic": bool(cfg.anthropic_key),
        },
    }


def _write_env(updates: dict[str, str]) -> None:
    path = ROOT / ".env"
    original = path.read_text() if path.exists() else ""
    lines = original.splitlines()
    seen = set()
    output = []
    for line in lines:
        stripped = line.strip()
        if stripped and not stripped.startswith("#") and "=" in stripped:
            key = stripped.partition("=")[0].strip()
            if key in updates:
                if key not in seen:
                    output.append(f"{key}={updates[key]}")
                    seen.add(key)
                continue
        output.append(line)
    for key, value in updates.items():
        if key not in seen:
            output.append(f"{key}={value}")
    text = "\n".join(output).rstrip() + "\n"
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, temporary = tempfile.mkstemp(prefix=".env.", dir=str(path.parent), text=True)
    try:
        os.fchmod(fd, 0o600)
        with os.fdopen(fd, "w") as handle:
            handle.write(text)
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(temporary, path)
        os.chmod(path, 0o600)
    finally:
        if os.path.exists(temporary):
            os.unlink(temporary)


def save(payload: dict) -> dict:
    provider = str(payload.get("provider") or "").strip().lower()
    model = str(payload.get("model") or "").strip()
    if provider not in PROVIDERS:
        raise ValueError("Choose Gemini, OpenAI or Anthropic.")
    if not MODEL_PATTERN.fullmatch(model):
        raise ValueError("Enter a valid model ID (letters, numbers, dot, underscore, colon, slash or hyphen).")

    updates = {
        "PROVIDER": provider,
        "MODEL": model,
        "MODEL_OPTIONS": model,
        "MOCK_LLM": "false",
    }
    env_key, config_attr = PROVIDERS[provider]
    supplied = payload.get("api_key")
    clear_key = bool(payload.get("clear_key", False))
    if supplied is not None and str(supplied).strip():
        key = str(supplied).strip()
        if len(key) > 4096 or "\n" in key or "\r" in key:
            raise ValueError("The API key format is invalid.")
        updates[env_key] = key
    elif clear_key:
        updates[env_key] = ""

    _write_env(updates)
    for key, value in updates.items():
        os.environ[key] = value
    cfg.provider = provider
    cfg.model = model
    cfg.model_options = [model]
    if env_key in updates:
        setattr(cfg, config_attr, updates[env_key])
    cfg.mock = (
        bool(os.getenv("MOCK_LLM", "false").strip().lower() in ("1", "true", "yes", "on"))
        or not bool(getattr(cfg, config_attr))
    )
    return status()
