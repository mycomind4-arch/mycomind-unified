from __future__ import annotations

ENGINES = [
    {"id": "dockview", "name": "Dockview", "category": "workspace", "status": "integrated",
     "integration": "npm:dockview-react@8.11.1", "purpose": "Dockable panels, tabs and workspace layout."},
    {"id": "a2ui", "name": "A2UI", "category": "agent-ui", "status": "reference",
     "integration": "allowlisted workspace contract", "purpose": "Structured agent-to-UI descriptions; no arbitrary remote components."},
    {"id": "pane", "name": "Pane", "category": "agent-ui", "status": "reference",
     "integration": "local source review", "purpose": "Atomic primitives and task-specific workspace composition patterns."},
    {"id": "copilotkit", "name": "CopilotKit", "category": "agent-ui", "status": "evaluating",
     "integration": "local source review", "purpose": "Agent state synchronization and human-in-the-loop UI patterns."},
    {"id": "openhands", "name": "OpenHands", "category": "coding-agent", "status": "candidate",
     "integration": "future isolated runtime adapter", "purpose": "Repository-aware coding and software engineering agent."},
    {"id": "n8n", "name": "n8n", "category": "workflow", "status": "candidate",
     "integration": "future service adapter", "purpose": "Workflow automation and external integrations."},
    {"id": "dify", "name": "Dify", "category": "workflow", "status": "candidate",
     "integration": "future service adapter", "purpose": "LLM workflows, tools and knowledge applications."},
    {"id": "livekit-agents", "name": "LiveKit Agents", "category": "voice", "status": "candidate",
     "integration": "future voice adapter", "purpose": "Realtime voice and multimodal agent sessions."},
    {"id": "pipecat", "name": "Pipecat", "category": "voice", "status": "candidate",
     "integration": "future voice adapter", "purpose": "Composable realtime audio/video agent pipelines."},
    {"id": "dyad", "name": "Dyad", "category": "app-builder", "status": "product-reference",
     "integration": "workflow study only", "purpose": "Local-first AI app builder patterns."},
    {"id": "bolt-diy", "name": "bolt.diy", "category": "app-builder", "status": "product-reference",
     "integration": "workflow study only", "purpose": "Prompt-to-app workflow patterns."},
    {"id": "lobechat", "name": "LobeChat", "category": "chat-and-plugins", "status": "product-reference",
     "integration": "plugin UX study only", "purpose": "Provider and plugin marketplace patterns."},
]


def list_engines() -> list[dict[str, str]]:
    return [dict(item) for item in ENGINES]
