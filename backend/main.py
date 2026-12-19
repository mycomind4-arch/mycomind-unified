from __future__ import annotations

import os
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, Field

PROJECT_ROOT = Path(__file__).resolve().parents[1]
MYCOMIND_HOME = Path(os.getenv("MYCOMIND_HOME", str(Path.home() / ".mycomind"))).expanduser().resolve()
os.environ.setdefault("MYCOMIND_HOME", str(MYCOMIND_HOME))
os.environ.setdefault("MYCOMIND_LIBRARY_ROOT", str(PROJECT_ROOT))
os.environ.setdefault("MYCOMIND_MANUS_ROOT", str(PROJECT_ROOT / "third_party" / "mycomind-manus-runtime"))
os.environ.setdefault("MYCOMIND_PROJECTS_ROOT", str(MYCOMIND_HOME / "workspace" / "projects"))
os.environ.setdefault("MYCOMIND_BACKEND_DATA_DIR", str(MYCOMIND_HOME / "backend"))
os.environ.setdefault("MYCOMIND_GHOSTDESK_DATA_DIR", str(MYCOMIND_HOME / "ghostdesk"))
os.environ.setdefault("MYCOMIND_DATA_DIR", str(MYCOMIND_HOME / "original-tools-data"))
os.environ.setdefault("MYCOMIND_PUBLIC_DIR", str(MYCOMIND_HOME / "original-tools-public"))
os.environ.setdefault("MYCOMIND_TANSTACK_STARTER", str(PROJECT_ROOT / "templates" / "tanstack-start"))

# Reuse the established MycoMind FastAPI service: Codex chat/SSE, projects,
# library staging, jobs, approvals, tool gates, agents and previews.
from backend.app.server import app  # noqa: E402

PANEL_REGISTRY = {
    "preview": {"title": "Preview", "modes": ["development", "image", "video"]},
    "activity": {"title": "Activity", "modes": ["writing", "image", "video", "development"]},
    "files": {"title": "Files", "modes": ["writing", "image", "video", "development"]},
    "library": {"title": "Library", "modes": ["writing", "image", "video", "development"]},
    "agents": {"title": "Agents", "modes": ["development"]},
    "jobs": {"title": "Jobs", "modes": ["development"]},
    "approvals": {"title": "Approvals", "modes": ["development"]},
    "tools": {"title": "Tools", "modes": ["development"]},
}
MODES = {"writing", "image", "video", "development"}


@app.get("/api/engines")
def get_engines():
    from backend.adapters.registry import list_engines
    return {"engines": list_engines()}


@app.get("/api/workspaces/templates")
def workspace_templates():
    return {
        "modes": sorted(MODES),
        "panels": PANEL_REGISTRY,
        "templates": {
            "writing": ["activity", "files", "library"],
            "image": ["preview", "activity", "files", "library"],
            "video": ["preview", "activity", "files", "library"],
            "development": ["preview", "activity", "files", "library", "agents", "jobs", "approvals", "tools"],
        },
    }


class WorkspaceSpec(BaseModel):
    version: Literal[1] = 1
    mode: str
    panels: list[str] = Field(min_length=1, max_length=12)


@app.post("/api/workspaces/validate")
def validate_workspace(spec: WorkspaceSpec):
    from fastapi import HTTPException
    if spec.mode not in MODES:
        raise HTTPException(status_code=422, detail="Unsupported workspace mode.")
    unknown = sorted(set(spec.panels) - set(PANEL_REGISTRY))
    if unknown:
        raise HTTPException(status_code=422, detail={"unknown_panels": unknown})
    incompatible = [panel for panel in spec.panels if spec.mode not in PANEL_REGISTRY[panel]["modes"]]
    if incompatible:
        raise HTTPException(status_code=422, detail={"incompatible_panels": incompatible})
    return {
        "valid": True,
        "mode": spec.mode,
        "panels": spec.panels,
        "rendered_from_allowlist": True,
        "arbitrary_code_executed": False,
    }
