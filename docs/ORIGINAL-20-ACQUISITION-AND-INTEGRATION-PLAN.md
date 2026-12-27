# MyCoMind Unified — Original 20 Repository Acquisition Audit

**Date:** 2026-12-26
**Scope:** The exact 20-repository priority shortlist supplied in the user's pasted source.
**Objective:** Stage only the most useful source components, avoid duplicating native MyCoMind engines, and define a single integration architecture.
**Canonical rule:** MyCoMind Unified remains the source of truth. Upstream projects are optional providers or isolated services—not competing platform cores.

## 1. Executive decision

The original shortlist is not a mandate to adopt 20 frameworks. Unified already contains substantial native foundations: agent orchestration and provider routing, a 50-entry component/library index, MCP gateway and capability exchange, SQLite/FTS5 persistent memory, document/PDF/search/evidence engines, Playwright browser control, media download/editing, workflow execution, and an observability engine. FFmpeg and Ollama are already installed locally.

The best additions are the components that fill verified gaps:

1. **Stagehand** — higher-level, resilient browser actions on top of the existing Playwright browser.
2. **Whisper** — a local speech-to-text provider for the voice workflow.
3. **GROBID** — specialist scholarly-paper structure and citation extraction alongside general document parsing.
4. **LiteLLM** — optional API-model provider adapter and routing reference, not a replacement for the native provider router.
5. **Langfuse** — optional trace/evaluation sink, with sensitive payload capture disabled by default.
6. **OpenHands** — coding-agent/runtime patterns and a possible isolated provider, not a replacement for the current Codex/Antigravity/Gemini/Ollama paths.
7. **Onyx** — connector and permission-aware indexing patterns; do not adopt its full knowledge platform.
8. **ComfyUI** — optional external node-graph media-generation service, isolated from the core and subject to GPL-3.0 review.
9. **Docling** — already represented by a native, bounded Docling Serve HTTP provider in `packages/document-intelligence-engine`; stage source for compatibility research, not duplicate implementation.
10. **n8n** — already staged under `third_party/integration-candidates/n8n`; optional workflow interoperability only, subject to its Sustainable Use License.

**Already available without another source checkout:** FFmpeg is installed and used by Media Studio; Ollama is installed and supported by the native provider router.
**Reference-only / defer:** OpenCode, SWE-agent, Browser Use, Playwright MCP, Letta, Microsoft Agent Framework, llama.cpp, and Qdrant. Their functions overlap existing runtime/browser/memory/local-inference/search foundations or would add a second core before benchmarks justify it.

## 2. Exact original 20 — disposition

| # | Repository | Original priority | Decision | Reason / useful boundary |
|---:|---|---|---|---|
| 1 | OpenHands | Very high | **Stage selected source** | Study sandboxed coding execution, task lifecycle, recovery and agent backends. Existing native coding providers remain primary. |
| 2 | OpenCode | Very high | Reference only | Another full coding-agent runtime would overlap current provider adapters and agent execution. Revisit only for a specific missing capability. |
| 3 | SWE-agent | High | Reference only | Issue-to-patch and repair patterns are useful, but overlap OpenHands and the existing coding-agent workflow. Do not add a third coding runtime. |
| 4 | Stagehand | Very high | **Stage selected source** | Add resilient, semantic browser actions through the existing Playwright browser and its security policy. |
| 5 | Browser Use | Not separately ranked | Reference only | Python browser-agent approach overlaps Stagehand and the native Playwright provider. Compare later only if Stagehand fails a benchmark. |
| 6 | Playwright MCP | Not separately ranked | Reference only | Unified already embeds Playwright and exposes browser tools through its MCP gateway; a second browser server is unnecessary. |
| 7 | Docling | Very high | **Stage selected source; adapter already exists** | Existing `DoclingHttpProvider` already targets Docling Serve v1 with bounded payloads, response limits and page/table provenance. Do not build a second parser. |
| 8 | Onyx | Very high | **Stage selected source** | Harvest connector contracts, permission-aware indexing, synchronization and retrieval patterns. Keep native search/knowledge and SQLite memory canonical. |
| 9 | GROBID | Not separately ranked | **Stage selected source** | Add specialist scholarly metadata, bibliography and citation parsing; expose as a document provider, not a separate user-facing platform. |
| 10 | Qdrant | Not separately ranked | Defer pending benchmark | Current memory/search is SQLite FTS5 and native retrieval. Add a vector database only if a representative benchmark proves a measurable retrieval gap. |
| 11 | Langfuse | Very high | **Stage selected source** | Study trace schemas, evaluation and experiment workflows. Optional telemetry destination; redact prompts, files, secrets and personal data by default. |
| 12 | Letta | High | Reference only | Its persistent-memory concepts may inform future improvements, but Unified already has native scoped durable memory. Do not introduce a competing memory source of truth. |
| 13 | LiteLLM | Very high | **Stage selected source** | Study provider adapters, normalized model interfaces, retry/fallback and cost metadata. Native provider router remains authoritative; no account-limit evasion. |
| 14 | Microsoft Agent Framework | Not separately ranked | Reference only | Avoid introducing a second multi-agent orchestrator. Borrow interoperability patterns only where needed. |
| 15 | llama.cpp | Very high | Defer / existing runtime path | Ollama is already installed and uses local inference infrastructure. Do not duplicate the local model runtime; inspect direct llama.cpp only if hardware-specific tuning is needed. |
| 16 | Ollama | Not separately ranked | Already installed | Native provider router has an Ollama adapter and health detection. No new checkout required. |
| 17 | Whisper | Not separately ranked | **Stage selected source** | Fill the missing local speech-to-text integration behind a provider interface. Model weights are separate and must not auto-download. |
| 18 | n8n | High | Already staged | Existing shallow checkout is in `third_party/integration-candidates/n8n`. Use only as optional external workflow interoperability; legal review is required for commercial embedding/hosting. |
| 19 | ComfyUI | High | **Stage selected source** | Optional node-graph image/video generation service for Media Studio. Keep it isolated; GPL-3.0 requires a deliberate distribution/derivative-work review. |
| 20 | FFmpeg | Very high | Already installed | Media Studio already invokes FFmpeg for conversion, trimming, thumbnails and audio/video processing. Add health/version checks rather than copying FFmpeg source. |

The source also named OpenTelemetry Collector, Grafana, Netdata, Trivy, Wazuh, Zeek and osquery as additional infrastructure options. Those are **not part of the numbered original 20** and are not included in this acquisition batch.

## 3. Source staging layout

Selected upstream source checkouts are isolated under:

`third_party/original-20/`

The intended source subsets are:

- `openhands/`: `src/`, `config/`, `docs/`
- `stagehand/`: `packages/`, `rules/`
- `docling/`: `docling/`, `tests/`, `docs/`
- `onyx/`: `backend/`, `integrations/`, `documentation/`
- `langfuse/`: `packages/`, `web/`, `worker/` (enterprise directories remain separately licensed and must not be copied)
- `litellm/`: `litellm/` (enterprise subdirectory remains separately licensed)
- `grobid/`: `grobid-core/`, `grobid-service/`, `grobid-home/`
- `whisper/`: `whisper/`
- `comfyui/`: `comfy/`, `comfy_api/`, `comfy_execution/`, `comfy_extras/`, `docs/`

The checkouts are research/staging references only. They are not installed dependencies, imported into production bundles, running services, or deployment approvals. Repository sources are ignored by Git; this audit document and a small provenance manifest are the tracked records.

## 4. License and provenance guardrails

Initial root-license screening from the checked-out upstream sources:

| Repository | Initial license finding | Boundary |
|---|---|---|
| OpenHands | MIT | Preserve notices; inspect dependencies and assets. |
| Stagehand | MIT | Preserve notices; inspect package/dependency licenses. |
| Docling | Verify from completed checkout before extraction | Existing adapter use does not grant rights to copy upstream source. |
| Onyx | MIT outside `ee` directories; Onyx Enterprise License applies inside `ee` | Exclude enterprise code unless separately authorized. |
| Langfuse | MIT outside designated `ee` paths; `ee/LICENSE` applies to enterprise paths | Exclude `ee/`, `web/src/ee/`, `worker/src/ee/` and `packages/shared/src/server/ee/` from any extraction unless separately cleared. |
| LiteLLM | MIT outside `litellm/enterprise/`; separate enterprise license inside | Exclude enterprise directory unless separately authorized. |
| GROBID | Apache-2.0 | Preserve notices; inspect bundled models and third-party assets. |
| Whisper | MIT | Model weights and datasets have separate provenance/licensing considerations. |
| ComfyUI | GPL-3.0 | Prefer a separately operated service boundary; legal review before modifying, bundling or redistributing. |
| n8n | Sustainable Use License / fair-code; not OSI-approved open source | Keep external and optional; no embedded/hosted commercial offering without legal clearance. |

This is a screening register, not legal advice or final approval. Before extracting or shipping code, inspect the exact file's license, nested notices, dependencies, bundled assets/models and current upstream terms. Record source URL, commit SHA, retrieval date and modifications.

## 5. One integration architecture

Do not connect these projects directly to one another. Connect each useful capability to a stable MyCoMind-owned contract, then let the native capability registry and runtime compose them.

```text
                 MyCoMind Chat / Adaptive Workspace
                               |
                      Agent Runtime / Planner
                               |
                   Capability Registry + Exchange
                               |
                 Native MCP Gateway / Approval Gate
                               |
       +-----------------------+-----------------------+
       |                       |                       |
  Native engines         Provider adapters       Optional services
       |                       |                       |
  Memory (SQLite)         Stagehand              ComfyUI
  Search / Evidence       LiteLLM                GROBID
  Document / PDF          Whisper                Docling Serve
  Workflow                Langfuse exporter      Onyx connectors
  Media / FFmpeg          OpenHands adapter      n8n (external)
       |                       |                       |
       +-----------------------+-----------------------+
                               |
              Unified audit, permissions, secrets,
              provenance, budgets, health and tests
```

### Required design rules

1. **One source of truth:** capability IDs, manifests, permissions and execution history belong to MyCoMind.
2. **Typed contracts first:** each adapter declares input/output schema, capabilities, permissions, timeouts, resource limits, health check and failure behavior.
3. **MCP is the tool boundary, not the internal architecture:** use MCP for tool exposure/interoperability; keep stable typed internal interfaces underneath.
4. **No direct project-to-project coupling:** Stagehand does not call Onyx; ComfyUI does not call LiteLLM directly; all orchestration goes through MyCoMind.
5. **Least privilege:** browser, filesystem, network, terminal, document and media access remain scoped and approval-gated. External tool schemas and retrieved content remain untrusted.
6. **Secret references only:** provider credentials stay in MyCoMind's secret/config store; never embed them in workflow exports, logs or source checkouts.
7. **Privacy by default:** telemetry exports metadata and timings only. Prompt bodies, document contents, screenshots, audio and personal data require explicit opt-in and redaction.
8. **Local-first and optional:** no new paid services, model weights, containers or background services are enabled automatically. Keep remote providers optional.
9. **Failure isolation:** an unavailable upstream service must not prevent chat, native memory, native search or unrelated studios from working.
10. **Evidence before promotion:** a component is not marked integrated until contract, security, failure-mode and end-to-end acceptance tests pass.

## 6. Recommended integration sequence

### Phase A — high-value, low-duplication adapters

1. **Whisper speech-to-text adapter:** define a transcription provider contract; support local model selection, language/task options, timeouts and bounded file sizes; preserve original audio; add transcript provenance and tests. No model-weight download without approval.
2. **Stagehand browser-action adapter:** reuse the existing Playwright browser/context and network safety checks; add semantic actions and extraction with deterministic fallbacks. Never launch an unguarded second browser or bypass the existing private-network protections.
3. **GROBID scholarly-document adapter:** call a separately managed GROBID service; normalize TEI, bibliography and citation references into the native document/evidence schema; preserve page/source provenance and mark uncertain parses.
4. **Docling provider verification:** test the existing Docling Serve v1 adapter against current upstream schemas and representative PDF/DOCX/PPTX/XLSX/image files. Improve the existing adapter; do not replace it.

#### Phase A implementation progress — 2026-12-26

- **GROBID:** implemented a bounded TEI HTTP provider and a dedicated mycomind_document_scholarly_extract capability. It extracts title/authors/year, bibliography entries and DOI values, preserves page markers where GROBID supplies them, and retains unlocated provenance rather than inventing page numbers. The tool fingerprints the endpoint and exact file, records a one-time high-risk operation under the existing owner approval policy, and only accepts loopback HTTP endpoints; remote document transfer is blocked. The service itself is not installed or launched; configure MYCOMIND_GROBID_URL to a local service when ready.
- **Whisper:** implemented a local CPU provider and Media Studio transcription tool. It checks official model SHA-256 values, rejects missing/corrupt/symlinked checkpoints, blocks the Python download function, bounds file size/duration/runtime, and saves transcript text as a new linked Media Library asset. The openai-whisper package and model weights are not installed on this machine, so the provider is intentionally not yet operational. No package or model was downloaded.
- **Docling:** the existing Docling Serve v1 provider was verified by its focused compatibility tests; no duplicate parser was added.
- **Stagehand:** installed the pinned upstream SDK (4.5.0) and integrated its local-browser factory with MyCoMind's embedded browser. Stagehand launches Chromium with its CDP endpoint bound to loopback; Playwright attaches to that same browser context, installs MyCoMind's existing request/DNS guard, and remains the UI/download controller. No second browser session is created. A native MyCoMind LLM callback prefers the already-connected Cloudflare Workers AI model, with OpenRouter as an optional fallback/override (`MYCOMIND_STAGEHAND_PROVIDER`; OpenRouter model override: `MYCOMIND_STAGEHAND_MODEL`). The current Cloudflare model is text-only, so screenshot images are omitted and accessible DOM context is used; OpenRouter can receive supported image context. Added read-only observe/extract tools and an act tool that creates a high-risk, one-time owner approval bound to a SHA-256 fingerprint of the exact current page; stale pages fail closed. The Stagehand system prompt treats page content as untrusted and blocks credential handling, downloads and unrelated/consequential actions. The actual embedded-browser download tests passed against the Stagehand-launched/Playwright-attached session. Live model inference was not sent during verification.

Phase A is **implemented at the adapter level, with external prerequisites outstanding**. Whisper still needs its Python package and verified model checkpoint; GROBID needs a locally managed service; Stagehand needs a connected Cloudflare Workers AI or OpenRouter model for semantic actions. Docling's existing provider remains in place. No Whisper weights or GROBID service were installed or launched.

### Phase B implementation progress — 2026-12-26

- **LiteLLM gateway adapter:** added a native OpenAI-compatible `/v1/chat/completions` adapter for an owner-managed LiteLLM gateway. The Plugins page can connect/disconnect a gateway, validates the configured model against `/v1/models`, and stores the gateway key, URL and model in macOS Keychain. Remote gateways require HTTPS; plain HTTP is accepted only for loopback on this Mac. Stagehand can explicitly select `MYCOMIND_STAGEHAND_PROVIDER=litellm`; when no provider is explicitly selected, Stagehand keeps Cloudflare Workers AI first, then OpenRouter, then LiteLLM. `MYCOMIND_STAGEHAND_MODEL` can override the selected model. This is an API-model provider for semantic browser reasoning, not a replacement coding-agent runtime; it does not rotate accounts or bypass upstream budgets.
- **Langfuse-compatible telemetry:** added a Langfuse v4 OTLP/HTTP exporter to the native Observability Engine. Completed agent-run records can be exported when `LANGFUSE_PUBLIC_KEY` and `LANGFUSE_SECRET_KEY` are configured; `LANGFUSE_BASE_URL` is optional and defaults to the EU Langfuse host. The exporter sends only a strict allowlist of scalar operational metadata (provider, model, task class, run ID, outcome, duration and counters). It never sends prompts, conversation content, document contents, screenshots, arbitrary event payloads or error messages. Local SQLite remains authoritative; export failures do not change run outcomes. Remote endpoints require HTTPS; loopback HTTP is allowed for local self-hosting. No Langfuse credentials were configured and no telemetry was sent during implementation. To enable later, configure `LANGFUSE_PUBLIC_KEY`, `LANGFUSE_SECRET_KEY`, and optionally `LANGFUSE_BASE_URL` in the server environment, then restart the server. The default Langfuse host is `https://cloud.langfuse.com`; use the region that matches the project keys. For LiteLLM, connect it from Plugins; Stagehand uses Cloudflare first, then OpenRouter, then LiteLLM when no provider override is set. Set `MYCOMIND_STAGEHAND_PROVIDER=litellm` to force the gateway, and optionally `MYCOMIND_STAGEHAND_MODEL` to override its saved model.
- **Verification boundary:** unit tests cover OTLP mapping, privacy filtering, endpoint validation and LiteLLM request construction. No LiteLLM service was installed/launched, no gateway credentials were entered, no live model inference was sent and no Langfuse request was made.

### OpenHands resilience assessment — 2026-12-26

- MycoMind already has durable project/chat task handoffs, approval-aware restart recovery, bounded resume depth, Git checkpoints and a native local-process supervisor with host-boot identity and verified process ownership. OpenHands adds a strong WebSocket reconnect pattern and paused-cloud-sandbox resume logic, but its runtime/sandbox stack would duplicate MycoMind's native execution and approval systems.
- Reused the relevant transport pattern without adopting the OpenHands runtime: MycoMind's conversation and project-run SSE endpoints now honor the browser's `Last-Event-ID` header and optional `after` cursor. This prevents full event replay after an EventSource reconnect. See `docs/OPENHANDS-RESILIENCE-ADAPTER-ASSESSMENT.md`.
- Decision: OpenHands backend, Python agent server and cloud sandbox remain reference-only. The SSE cursor fix is the only code integration from this assessment.

### Phase B — platform-wide quality and provider routing

5. **LiteLLM adapter:** add optional API-model providers behind the existing provider router. Keep provider health, explicit user preference, task suitability, per-run budget and compliant cooldown/failover rules in MyCoMind. Do not use multiple accounts to evade quotas or usage limits.
6. **Langfuse-compatible telemetry exporter:** map sanitized MyCoMind traces/evaluations to a provider-neutral telemetry interface. Keep the local observability/audit store authoritative and export only approved fields.
7. **OpenHands research adapter — assessed:** the staged frontend exposes useful reconnect/resume patterns, but MycoMind already has native task recovery and a stronger local process supervisor. Reused SSE `Last-Event-ID` cursor handling; no second runtime or provider adapter is justified. Backend sandbox performance benchmarking remains unverified because the staged checkout does not include the backend implementation.

### Phase C — optional specialist services

8. **Onyx connector interoperability:** start with read-only connector sync and permission mapping. Do not replace native search, FTS5 memory, document store or evidence graph. Prove incremental sync, deletion propagation and access-control fidelity before indexing user data.
9. **ComfyUI media backend:** define a job/asset contract for graph submission, progress, cancellation, output manifests and model provenance. Keep service and models optional; preserve originals and isolate GPL-covered service code.
10. **n8n interoperability:** after legal review, implement narrow import/export or webhook invocation for approved workflows. MyCoMind's native workflow engine remains the default.

## 7. Components intentionally not adopted yet

- **OpenCode / SWE-agent:** duplicate coding-agent runtimes; use as benchmarks for OpenHands and current native providers.
- **Browser Use / Playwright MCP:** duplicate browser automation; compare only if Stagehand fails measurable browser reliability tests.
- **Letta:** do not replace or fork the native durable-memory source of truth.
- **Microsoft Agent Framework:** no second orchestration engine; retain provider-independent MyCoMind planning and provider-specific execution adapters.
- **Qdrant:** no database addition until lexical/hybrid retrieval benchmark shows a real gap; if needed, use it as an optional index, never the canonical memory store.
- **llama.cpp:** defer direct runtime until Ollama's existing adapter is benchmarked on the target Mac hardware.
- **Ollama:** already installed and wired; no new installation.
- **FFmpeg:** already installed and used by Media Studio; add binary/version health checks and deterministic output tests, not another source dependency.

## 8. Acceptance criteria for every integration

- Source provenance and per-file license review completed.
- Threat model and data-flow diagram documented.
- Typed adapter contract and provider health check implemented.
- No direct upstream imports into the main app bundle.
- Permission scopes, approvals, secret references and tenant boundaries tested.
- Timeouts, cancellation, retries, idempotency and partial failure tested.
- Untrusted outputs validated before entering agent context or being executed.
- Sensitive payloads excluded from telemetry by default.
- Resource use measured on the Intel Mac; no background daemon or model download without approval.
- Feature-level end-to-end test passes; only then may the capability be marked verified.
- Rollback/removal procedure documented; production enablement remains a separate explicit decision.

## 9. Current status and limits

- Original 20 list recovered from the user's supplied source and used verbatim.
- Existing Unified capabilities inspected before selecting components.
- Selected source repositories are being staged as shallow, blob-filtered checkouts with sparse source paths.
- Existing n8n checkout retained at its prior location; FFmpeg and Ollama verified present.
- No third-party dependencies installed, no upstream service launched, no user data sent to an external service, and no deployment performed.
- Existing uncommitted MyCoMind work is preserved. Only this acquisition documentation and staging ignore rules should be committed in this phase; do not stage unrelated files.

---
This is an engineering acquisition and integration plan, not legal advice or production approval.


## 10. Staging completion update — 2026-12-26

The selected source subsets are now staged. Exact commit hashes, upstream URLs, sparse paths, measured sizes, already-installed tools and excluded enterprise directories are recorded in `docs/ORIGINAL-20-STAGING-MANIFEST.md`.

Nine repositories from the numbered original 20 are staged as source references: OpenHands, Stagehand, Docling, Onyx, Langfuse, LiteLLM, GROBID, Whisper and ComfyUI. n8n was already staged in the earlier location. FFmpeg and Ollama were already installed and wired into relevant native capabilities. The other original candidates remain reference-only or deferred for the duplication/benchmark reasons in this plan.

No repositories outside the numbered original 20 were retained in this staging batch.
