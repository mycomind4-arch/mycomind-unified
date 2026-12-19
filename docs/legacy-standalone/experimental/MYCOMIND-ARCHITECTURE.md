# MycoMind architecture

MycoMind is the personal builder, not a product vertical. It separates the builder control surface from the apps it creates.

## Request flow

1. The user chooses an existing app or creates a new app from the TanStack starter.
2. The chat request is sent to the local MycoMind FastAPI service.
3. MycoMind stages the library catalog, project-specific build instructions, and only request-relevant package sources in that app folder. UI/frontend requests additionally receive the read-only Component Foundry source/catalog; frontend-only requests exclude backend engines.
4. MycoMind adds project-local specialist definitions under `.codex/agents/` and runs Codex with native `multi_agent_v2` delegation enabled, uses an adaptive per-task concurrency ceiling of up to six specialist threads.
5. The coordinator delegates planning, research, library discovery, implementation, QA, security review, and browser/computer work to specialist roles when useful. Small tasks stay with the coordinator to conserve model usage.
6. Codex CLI runs using the user's ChatGPT sign-in, JSONL events, and the selected app as its working directory. GhostDesk MCP is attached through command-line overrides only while the local desktop is running.
7. MycoMind streams activity and the agent's response into the chat UI; the Agents panel displays the configured specialist roster.
8. The coordinator runs checks, collects independent review findings, and MycoMind can start the app's local dev server and show it in the preview panel.

## Boundaries

- MycoMind repository: builder code, Manus-derived interface, reusable library copy, starter and local metadata.
- Generated project: separate folder under the user's Projects directory; only this folder is writable by the coding agent.
- Source library: copied into MycoMind as the reusable catalog. Generated apps receive the starter's vendored packages plus selective read-only source snapshots; component copies and adaptations happen only inside the selected app. The central library is never modified by the coding agent.
- Model access: Codex CLI authenticated with ChatGPT. No OpenAI API key or provider API endpoint is configured. Native subagents inherit the coordinator's model, tools, MCP connections, and permissions; they are not separate security sandboxes.
- Agent roles: project-local custom definitions are stored under `.codex/agents/`. Existing `.codex/config.toml` files are left untouched. MycoMind passes the concurrency limit as a CLI override.
- Execution: Codex uses the selected project as its working directory and the existing approval policy. MycoMind does not deploy or publish.

## Library refresh

Use the Library panel's Refresh library index action after updating packages under `library/`. For a new package to become available to newly created apps, update the TanStack starter's vendor packages and dependency manifest as a separate, verified library-maintenance task.
