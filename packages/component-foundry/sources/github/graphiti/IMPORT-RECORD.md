# Graphiti — pinned source intake record

- Upstream: https://github.com/getzep/graphiti
- Release: `v1.0.1`
- Pinned commit: `946db6bd543ae45aa657bf855afd8d8a64ef1e16`
- Package: `graphiti-core==1.0.1`
- License: Apache-2.0 (upstream LICENSE preserved)
- Source location: `upstream/`
- Status: intake / architecture review; **not installed or executed**.

## Capability

Graphiti builds temporal knowledge graphs with entity nodes, time-bounded facts/relationships and episode provenance. It is a graph-construction library, not a complete memory product; MycoMind must continue to own identity, project scope, authorization, ingestion policy and operations.

## Compatibility findings

- Python requirement: `>=3.11,<4`; the host has Python 3.14.6.
- Relate is available as an optional embedded graph driver; it can persist to a file and does not require a separate graph server.
- Core dependencies include Neo4j, OpenAI, HTTPX, NumPy, PostHog and Pydantic. The optional `relate` extra adds `relate-db==1.0.1`.
- `OpenAIGenericClient` supports an OpenAI-compatible `base_url` and `json_object` structured-output mode, which could support a local model endpoint. Graphiti's own documentation warns that structured-output reliability is important; this has not been tested against a local model.
- The default embedder and reranker are OpenAI-backed. A local-compatible embedder and cross-encoder/no-op reranker must be supplied explicitly; otherwise the default path can require paid APIs.
- **Privacy blocker:** Graphiti telemetry is enabled by default and sends anonymous initialization usage events to PostHog. Any MycoMind wrapper must set `GRAPHITI_TELEMETRY_ENABLED=false` before importing Graphiti and verify that no outbound telemetry occurs.
- Ollama client is installed on the host, but no Ollama service is running and no local model endpoint is currently available.
- Host OS is macOS 13.7.8; Graphiti's embedded Relate route is preferred over Docker/Neo4j to preserve local-first operation.

## Proposed MycoMind boundary

Keep SQLite as the authoritative store for memory identity, confidence, source, project/conversation scope and owner permissions. Use Graphiti only as an optional derived temporal relationship index behind a narrow MycoMind-owned adapter:

- `add_episode`: only owner-approved, scope-checked memory/artifact facts with source provenance.
- `search`: require the same scope filters as native memory; graph results never override permissions or confidence.
- Persist Relate data under the MycoMind data directory, not inside the repository.
- Disable Graphiti/PostHog telemetry before import.
- Use only an explicitly configured local or owner-approved LLM/embedding provider.
- Never store credentials, raw private prompts or unredacted tool arguments in episodes.

## Gate before installation

1. Review and test the Relate dependency on Python 3.14.6 in a disposable virtual environment.
2. Identify a local structured-output LLM and embedding endpoint; do not assume Ollama is running.
3. Implement a custom local embedder/reranker adapter or prove a safe fallback.
4. Test telemetry disabled, filesystem isolation, scope isolation, temporal updates, provenance, restart persistence and rollback.
5. Compare retrieval quality and latency against MycoMind's existing SQLite/FTS memory. Promote only if the graph materially improves results.

No Graphiti dependencies were installed. No user memory was migrated or copied into the graph.
