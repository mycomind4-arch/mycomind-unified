# Adaptive Workspace Research Library

A curated, source-preserving collection of open-source projects relevant to MycoMind's planned Adaptive Workspace Engine.

**Purpose:** research and selectively adapt proven patterns for task-aware UI composition, dockable layouts, agent-driven interface generation, and creative workspaces.

**Status:** research-only imports. Nothing in this folder is wired into the production MycoMind application. No upstream project has been installed as a runtime dependency.

## Included projects

| Project | What it contributes | Best MycoMind use |
|---|---|---|
| [A2UI](https://github.com/google/A2UI) | Agent-to-UI protocol, streaming UI descriptions, renderer SDKs | Safe structured format for an agent to request a workspace |
| [Dockview](https://github.com/dockview/dockview) | Dockable tabs, groups, split panes, layout serialization | Resizable/dockable panel engine |
| [Pane](https://github.com/Fortylaunch/pane) | Agent-composed workspace primitives, recipes, layout patterns and modalities | Reference architecture for dynamic task workspaces |
| [CopilotKit](https://github.com/CopilotKit/CopilotKit) | Agent/frontend state integration, generative UI and human-in-the-loop UI | Connect MycoMind agents to approved UI components |
| [OpenCreator](https://github.com/krillinai/OpenCreator) | Full creative workspace for video, image, voice, translation and editing workflows | Product/workflow reference for creative task environments |

## Folder structure

- `sources/` — shallow Git checkouts with sparse working trees; upstream Git remotes and commit history are retained.
- `COMPONENT-MAP.md` — recommended component responsibilities and integration approach.
- `SOURCE-CHECKOUTS.md` — exact paths checked out from each upstream repository.
- `THIRD-PARTY-NOTICES.md` — upstream origins and initial license notes.

These are research checkouts, not production-ready packages. Some selected source folders may depend on other packages or generated assets that are intentionally not included. Read each project's README and package-level license before adapting code.

## Integration guardrails

1. Do not import arbitrary agent-provided HTML, JavaScript, CSS, or executable code into MycoMind.
2. Agents should produce validated workspace specifications referencing a fixed, allowlisted component registry.
3. Keep layout state, project state, provider credentials, and agent execution state separate.
4. Store provider credentials in macOS Keychain or an equivalent secret store; never in prompts, workspace JSON, or source control.
5. Keep consequential actions behind MycoMind's approval system.
6. Check package-level licensing, dependencies, security posture, accessibility, and maintenance before promoting any component.
7. Prefer a small adapter around an upstream package over copying large portions of its source.

## Current extraction scope

The source repositories were cloned shallowly and checked out selectively to conserve disk space. This is intentional. The original upstream Git remote and commit are preserved in each checkout. Do not treat a sparse checkout as a complete buildable copy of the upstream project.

