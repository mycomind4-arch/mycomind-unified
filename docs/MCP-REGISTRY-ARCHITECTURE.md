# MycoMind MCP Registry — Audit and Architecture Specification

**Status:** audit/specification baseline; no runtime changes in this document-only milestone  
**Date:** 2026-12-17  
**Repository:** `mycomind4-arch/mycomind-unified`  
**Branch:** `docs/mcp-registry-foundation-20261217`

## 1. Objective

Provide one local-first MCP control plane for the MycoMind ecosystem:

> Connect an MCP server once, catalog its capabilities centrally, and expose only explicitly authorized capabilities to each selected project.

The registry is infrastructure inside MycoMind Unified, not a separately deployed product. It must not merge project repositories, share project data by default, or make every connected tool globally available.

## 2. Audit findings

### 2.1 MycoMind Unified already has a useful foundation

Inspected on the current `main` branch:

- `package.json` already depends on `@modelcontextprotocol/sdk`.
- `apps/server/src/plugin-manager.ts` implements a SQLite-backed plugin catalog, local `StdioClientTransport` connections, tool discovery through `client.listTools()`, connection restoration, and shutdown cleanup.
- `apps/server/src/db/schema.ts` has a `plugins` table, but no server-capability catalog or project-to-server grant tables.
- `apps/server/src/app.ts` already imports plugin management and approval functions.
- `apps/server/src/approval-manager.ts` provides a one-time approval lifecycle for the original-tools execution path.
- `apps/server/src/config/paths.ts` gives Unified a separate local data home at `~/.mycomind`, isolated from the legacy XX1 data home.

Built-in plugin registrations in `plugin-manager.ts`:

- `original-tools`
- `mycomind-library`
- `github`
- `google-drive`

The GitHub MCP provider currently exposes repository, code, issue and pull-request discovery operations. The Google Drive provider uses macOS Keychain-backed OAuth credentials and exposes file search, metadata and text reading.

### 2.2 Existing MCP providers and projects found in the targeted repository audit

| Server / integration | Source | Transport | Current status / boundary |
|---|---|---|---|
| MycoMind Component & Engine Library | `apps/server/src/providers/mycomind-library-mcp.ts` | Local STDIO | Built-in; search, list, inspect, read and selectively stage catalogued library items |
| Original MycoMind Tools | `apps/server/src/providers/original-tools-mcp.ts` | Local STDIO worker | Built-in; catalogs 149 tools; 60 low-risk tools available, 30 blocked, 59 medium/high-risk tools require the existing approval flow |
| GitHub | `apps/server/src/providers/github-mcp.ts` | Local STDIO | Built-in; read-oriented repository, code, issue and PR operations via authenticated GitHub CLI |
| Google Drive | `apps/server/src/providers/google-drive-mcp.ts` | Local STDIO | Built-in; OAuth credentials are stored in macOS Keychain |
| Book Editor MCP | `apps/book-editor-mcp/` on `feature/chatgpt-book-editor` | Local STDIO | Draft PR #3; PDF import and revisioned manuscript editing; no remote HTTPS endpoint |
| MycoCommander upstream bridge | `mycomind4-arch/mycocommander` | Local STDIO; upstream remote mode also documented | Separate repository; upstream Desktop Commander engine is reused. MycoMind-owned pairing/remote service and a native Unified connector are not implemented |
| MycoCommander safe filesystem server | `mycocommander/src/safe-filesystem-server.js` | Local STDIO | Separate read-only list/read server, requires explicit approved directories; README correctly warns it is not an OS sandbox |
| GhostDesk virtual desktop | Legacy `mycomind4-arch/Standalone` README and `docs/GHOSTDESK-INTEGRATION.md` | Streamable HTTP on loopback | Documented local MCP endpoint at `127.0.0.1:3100`; bearer token stored locally; not yet shown as a Unified registry entry |

### 2.3 Adjacent systems that are not yet registry implementations

- **MycoMind XX1** has the same general plugin architecture and documented MCP connections for the original library and original tools. Its README describes a 149-tool catalog and its own risk filtering. Unified should remain the integration target for this work; do not duplicate or merge XX1 runtime state.
- **MycoMind Studio** is an additive project/control-plane foundation with a built-in agent capability catalog and autonomy levels. The inspected README does not establish it as an MCP server registry. Reuse concepts only where useful; do not introduce a second control plane.
- **God's Eye Superagent** is a separate agent application with a substantial provider/catalog architecture. It is an integration candidate only after its actual MCP endpoints and authorization contracts are source-audited.
- Cloudflare and Supabase are desired future providers, not confirmed registrations in Unified's current plugin manager.

### 2.4 Book Editor MCP status

The existing work must be preserved:

- Repository: `mycomind4-arch/mycomind-unified`
- Branch: `feature/chatgpt-book-editor`
- Draft PR: [#3 — Add ChatGPT PDF Book Editor MCP](https://github.com/mycomind4-arch/mycomind-unified/pull/3)
- Head commit: `44b0327f716e39ba29c6cd156d5e1616ef71e139`
- PR state at audit: open, draft, not merged; 31 commits
- CI evidence: Book Editor MCP workflow run [50107509184](https://github.com/mycomind4-arch/mycomind-unified/actions/runs/50107509184) completed successfully.

The server imports selectable-text PDFs, preserves the original PDF, stores editable Tiptap sections locally, supports revisioned edits and restore, and exports native `.djbook` or Markdown. Scanned PDFs use the existing Book Studio OCR path. The PR explicitly says the server is local STDIO only and is not a hosted HTTPS MCP endpoint.

Do not rebase, rewrite, close, merge, or otherwise alter PR #3 as part of the registry work.

### 2.5 Current architectural gaps

1. **Transport:** the Unified plugin manager creates only `StdioClientTransport` connections. Remote HTTPS MCP is not implemented.
2. **Project isolation:** `codexMcpServers()` returns every enabled plugin. The inspected schema has no project-server grants or per-project capability allowlists.
3. **Invocation enforcement:** `callPluginTool()` calls a connected server tool directly. The separate approval manager is currently specialized around `original-tools`; it is not a universal policy gate for arbitrary plugins.
4. **Discovery:** the manager calls `listTools()`, but does not persist a normalized capability catalog or discover resources and prompts.
5. **Lifecycle/observability:** connection restoration exists, but the inspected manager does not provide a persistent health history, capability version/fingerprint history, or a structured per-project invocation audit.
6. **Registration trust:** the plugin row stores a command and argument list. A future registry must treat local process launch as privileged and constrain executable, working directory, environment and filesystem scope.
7. **Local inventory completeness:** GitHub sources and repository documentation were inspected. The Mac is connected, but the local filesystem was not exhaustively crawled in this audit. The local Standalone/GhostDesk integration is identified from its repository documentation and should be confirmed against the live local configuration before migration.

## 3. Architecture decision

### 3.1 Keep one control plane inside Unified

Extend the existing `plugin-manager.ts`, SQLite database, API and Plugins UI. Do not create a separate registry app, database service, hosted account system, public tunnel or paid infrastructure.

Introduce an internal **MCP Gateway** between agent runs and connected MCP servers:

```text
Selected MycoMind project
        |
        v
Project policy + capability grants
        |
        v
MCP Gateway (local, per-run context)
        |
        +---- local STDIO servers
        |
        +---- remote HTTPS MCP servers
        |
        v
Normalized tool/resource/prompt results
```

The agent receives only the capabilities granted to the selected project. The gateway rechecks authorization on every invocation; hiding a tool from discovery is not sufficient enforcement.

For Codex sessions, prefer one local gateway STDIO endpoint that proxies authorized tools. The gateway owns remote HTTPS connections internally. This avoids duplicating remote credentials and policy into every project configuration.

### 3.2 Transport adapters

Initial supported transports:

- **STDIO:** local process, explicit executable and argument array, explicit working directory, minimal environment allowlist, approved filesystem roots and controlled process lifecycle.
- **Streamable HTTP over HTTPS:** authenticated remote MCP endpoint, strict HTTPS requirement, endpoint/host allowlist, explicit auth reference, bounded timeouts and response sizes.

Do not expose local STDIO processes to the public internet. Do not support arbitrary shell command strings. Defer legacy HTTP+SSE compatibility until a real server requires it.

### 3.3 Registry records

Proposed logical records (adapt to existing Drizzle/SQLite conventions):

- `mcp_servers`: stable ID, display name, description, source repository, pinned version/ref, transport type, endpoint or executable, args, working directory, enabled state, declared trust level, created/updated timestamps.
- `mcp_credentials`: credential reference metadata only (provider, OS-keychain key, environment-variable reference, scope, expiry metadata). Never store credential values in SQLite or project files.
- `mcp_capabilities`: server ID, capability type (tool/resource/prompt), remote name, namespaced ID, description, input schema, annotations, schema fingerprint, discovered version/time, reviewed risk classification.
- `project_mcp_grants`: project ID, server ID, enabled flag, approved capability IDs, data/workspace scope, default approval policy, grant owner and timestamps.
- `mcp_invocations`: project ID, server ID, capability ID, result state, duration, timestamp, approval ID where applicable, redacted argument/result metadata and error classification.
- `mcp_approvals`: exact project/server/capability binding, argument hash, redacted argument preview, reason, requester, expiry, one-time state transition and execution result.

Use foreign keys and migrations. Preserve the existing `plugins` table and its data during migration; do not drop or rename it in the first release.

### 3.4 Capability discovery

On connect and refresh, discover and normalize:

- Tools via `listTools()`
- Resources via `listResources()`
- Prompts via `listPrompts()`

Store the server's reported version and a stable fingerprint of each capability schema. Names must be namespaced by server ID to prevent collisions. Capability metadata is descriptive, not trusted policy: server-provided annotations such as read-only or destructive hints are inputs to review, not the sole source of authorization.

### 3.5 Project authorization

Default deny. A project receives no server or capability merely because it exists in the global registry.

A grant must specify:
- the project;
- the server;
- the exact capability IDs or an explicitly reviewed capability group;
- permitted data/workspace scope;
- approval policy;
- whether the grant is active.

At runtime, bind the gateway to one selected project ID. Recheck that project ID and its active grants before every call. Never infer project authorization from a global enabled flag.

### 3.6 Approval policy

Initial policy defaults:

| Risk | Default |
|---|---|
| Read-only, bounded, local | May be pre-approved per project after review |
| Writes to project-owned files/data | One-time approval initially; later optional project policy |
| External communication, publication, account changes | Explicit per-action approval |
| Destructive, financial, deployment, credential, or broad system operations | Exact-arguments, one-time approval; no blanket allow |
| Unknown or unclassified capability | Deny until reviewed |

An approval is bound to the exact project, server, capability, argument hash and short expiry. It is single-use. A changed argument payload requires a new approval. The gateway must perform the approval check itself; the agent cannot call a hidden execution method directly.

### 3.7 Credential handling

- macOS local credentials: use Keychain references, following the existing Google Drive provider pattern.
- Process environment: allow only explicitly named variables; resolve values at connection time and never serialize values into project or registry records.
- Remote OAuth/bearer credentials: store only OS-keychain references and minimum required scope/expiry metadata.
- Never print credentials in logs, errors, UI, capability schemas or agent context.
- Do not inspect or copy existing secret values during migration.

### 3.8 Health, diagnostics and recovery

Track connection state, last successful handshake, server version, last error class, reconnect attempts, latency, capability refresh time and schema changes.

Use bounded exponential backoff. Keep one server's failure isolated from other servers and projects. Log lifecycle and invocation metadata with secrets and sensitive arguments redacted. Provide explicit reconnect, disconnect and diagnostic actions. Back up registry configuration without exporting secret values.

## 4. Control Center UI

Extend the existing Plugins surface rather than creating a new top-level application.

Sections:

1. **Servers:** catalog, source, version, transport, connection state, last health check.
2. **Connections:** add/connect/disconnect/reconnect, authentication reference status and diagnostics.
3. **Capabilities:** searchable tools/resources/prompts with schema, risk, source and usage.
4. **Project access:** choose a project and grant/revoke exact capabilities.
5. **Approvals:** pending requests showing project, server, capability, reason and exact redacted arguments.
6. **Activity:** connection events, invocations, failures and audit history.

The UI must distinguish registered, connected, healthy, authorized, and verified. These are separate states.

## 5. Implementation sequence

### Phase A — preserve and baseline

- Keep PR #3 and its branch untouched.
- Keep existing plugin rows and built-in provider IDs stable.
- Add the registry specification on a separate documentation branch.
- Capture a read-only baseline of existing plugin definitions and current capability schemas before migration.

### Phase B — registry model and local gateway

- Add additive SQLite/Drizzle migrations.
- Add server and capability catalog services.
- Add a local MCP gateway with project-bound tool discovery and invocation checks.
- Keep current STDIO providers working through a compatibility adapter.
- Add tests for default-deny grants, project isolation, capability name collisions, schema changes and approval bypass attempts.

### Phase C — first end-to-end registration: Book Editor MCP

Use the existing Book Editor branch/PR as the first pilot:

1. Register `mycomind-book-editor` from the existing package; do not copy its implementation.
2. Connect over local STDIO.
3. Discover and catalog its tools and UI resource.
4. Grant the server only to the MycoMind/Book Studio project that needs it.
5. Verify read-only outline/section inspection.
6. Verify an edit requires the selected project's policy, records a revision and can be restored.
7. Verify an unrelated project cannot discover or invoke Book Editor capabilities.
8. Run the existing Book Editor CI and the new gateway integration tests.

Do not merge PR #3 merely to register it. The registry pilot should be developed independently and remain compatible with the existing branch.

### Phase D — migrate existing integrations

Migrate the existing `original-tools`, `mycomind-library`, `github` and `google-drive` providers into registry records without changing their underlying implementations. Reconcile existing one-time approvals with the universal gateway. Keep the original tool denylist and blocked-tool behavior intact.

### Phase E — MycoCommander and local computer access

Register MycoCommander only with a narrow approved workspace and read-only capabilities first. Keep shell execution, writes, deletes, installs and deployment actions denied until exact approval and server-side boundaries are verified. Do not treat the upstream directory allowlist as an OS sandbox.

### Phase F — remote HTTPS and provider expansion

Add remote Streamable HTTP only after local gateway authorization and tests are complete. Then evaluate Cloudflare and Supabase providers, with minimal scopes and project-specific grants. No public tunnel or paid resource is part of this plan.

## 6. Acceptance criteria

The registry foundation is not complete until all are true:

- A server can be registered once and connected once.
- Tool, resource and prompt capabilities are discovered and searchable.
- A selected project sees only its granted capabilities.
- A different project cannot invoke an ungranted capability, even if it knows the server/tool name.
- Every invocation is checked against current grants.
- Approval cannot be bypassed by direct tool calls or a modified argument payload.
- A server disconnect or failure does not break unrelated servers/projects.
- Credentials are never persisted in SQLite, repository files, logs or project configuration.
- Existing plugin records and Book Editor PR #3 remain intact.
- Local STDIO works without any public network exposure.
- Tests verify the complete register → connect → discover → grant → invoke → audit → revoke lifecycle.

## 7. Explicit non-goals for the first release

- No standalone MCP marketplace.
- No public tunnel or public local-Mac endpoint.
- No paid hosting, hosted database or paid monitoring.
- No automatic trust of all tools from a connected server.
- No automatic migration of local project data or credentials.
- No merging of MycoMind Unified, XX1, Standalone or individual product repositories.
- No changes to Book Editor PR #3, MycoCommander source or production deployments as part of the specification milestone.
