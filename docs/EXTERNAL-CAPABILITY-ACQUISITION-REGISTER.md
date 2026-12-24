# External Capability Acquisition Register

**Checkpoint:** 2026-12-23
**Target:** MycoMind Unified
**Policy:** inspect, pin, adapt selectively, preserve provenance; no wholesale framework replacement.

## Synthesis target: MycoMind Evidence Fabric

Combine existing MycoMind engines with proven public patterns into one local-first document-to-evidence capability:

1. **Ingest:** reuse `@mycomind/document-intelligence-engine` and `@mycomind/pdf-engine`; preserve document hash, page, offsets, extraction method and OCR-required state.
2. **Inspect:** add selective page retrieval and rendered-page verification; flag suspicious hidden text and treat all document content as untrusted data, never as instructions.
3. **Retrieve:** reuse `@mycomind/search-knowledge-engine` for lexical + vector hybrid retrieval and source-preserving ranking.
4. **Structure:** reuse `@mycomind/civicsignal-contracts` and `@mycomind/evidence-graph` for claims, entities, sources, support, contradiction and provenance links.
5. **Resolve:** propose duplicate-entity merges with confidence and supporting source passages; require explicit human approval before applying merges.
6. **Verify:** use `@mycomind/veritio-evidence-engine` for tamper-evident event/evidence history; keep model confidence separate from factual truth.
7. **Answer:** return claim-level citations to exact document/page/excerpt, distinguish supported, contradicted and insufficient-evidence states, and show unresolved conflicts.

This is a synthesis specification, not a claim that the complete end-to-end product is already implemented. Implement it by extending the existing packages and SQLite/MCP gateway, not by introducing a second graph, search, document or agent runtime.

## Public GitHub source review

| Source | License / pinned evidence | Useful patterns | MycoMind decision |
|---|---|---|---|
| `jztan/pdf-mcp` — https://github.com/jztan/pdf-mcp | MIT. README blob `ed02a623ef95ea3508ec468d9d796424169f32c1`; LICENSE blob `e2c7d553696c40ad9a054a1349f867ee8912e45f`; reviewed project version 3.10.0. | Page-selective retrieval, hybrid search, tables/charts, OCR, rendered-page cross-checks, suspicious hidden-text flagging, persistent cache. | **Adopt patterns; do not add as a core dependency yet.** Its Python 3.11+ runtime and FastEmbed/ONNX/Numpy dependency stack would duplicate MycoMind's TypeScript PDF, search and document engines and increase install size. Consider an optional isolated adapter only after comparative tests on Mac hardware and existing fixtures. |
| `juanceresa/sift-kg` — https://github.com/juanceresa/sift-kg | MIT. README blob `efcd3397e36726183e75fb74a1d1f8c667bcf874`; LICENSE blob `73d26c4e536c9670d30347faa4fd25b268e29a9c`; project metadata reports 0.9.1 / Alpha. | Schema discovery, cross-document entity/relation extraction, source-linked graph facts, human-reviewed entity deduplication, local graph export. | **Adopt the review workflow and provenance pattern; do not import the full package.** It brings Python, Kreuzberg, NetworkX, LiteLLM, PyVis and optional embedding/OCR stacks that overlap existing MycoMind engines. |
| `anthropics/skills` — https://github.com/anthropics/skills | README says many skills and the document skills are Apache-2.0; no root LICENSE file was found in this check. | Portable `SKILL.md` folders with metadata, scripts and resources; advanced DOCX/PDF/PPTX/XLSX skill examples. | **Reference only until each subdirectory's license and notices are verified.** Use the folder/metadata pattern; do not bulk-copy the repository or assume every asset shares one license. |
| `microsoft/skills` — https://github.com/microsoft/skills | MIT. LICENSE blob `79656060de00aa4659ad2c276d5be8830664d544`. | Large curated skill catalog, MCP configurations, custom agents, SDK-specific development knowledge and skill evaluation patterns. | **Selective reference only.** Repository identifies itself as work in progress and is heavily Azure/Foundry-oriented. Import only provider-neutral skills after relevance, dependency and license review. |
| `modelcontextprotocol/servers` — https://github.com/modelcontextprotocol/servers | Mixed MIT / Apache-2.0 contributions; server-specific notices apply. | Reference patterns for Fetch, Filesystem, Git, Memory, Sequential Thinking and MCP tool schemas. | **Protocol reference only.** Upstream explicitly describes these as reference implementations, not production-ready software. MycoMind already has native filesystem, memory and MCP gateway implementations. |
| `muhtalhakhan/open-agent` — https://github.com/muhtalhakhan/open-agent | MIT; small project footprint at time of review. | Provider-agnostic browser/computer/files/MCP agent architecture. | **Monitor, don't import.** Overlaps MycoMind's agent runtime, browser and local filesystem; inspect future maturity before reconsidering. |
| `gfernandf/agent-skills` — https://github.com/gfernandf/agent-skills | License not verified in this pass. | Capability contracts, backend bindings, DAG execution, policy, cognitive state and traceability. | **Metadata-only reference.** Strong architectural ideas, but no source copying until license and implementation maturity are verified. |

## Compatibility rules for every acquisition

- Keep tools (callable operations), engines (reusable deterministic/runtime services), skills (on-demand instructions and recipes), and agent/workflow definitions separate.
- Require a versioned manifest: stable ID, version, category, description, input/output schema, permission scopes, runtime, dependencies, source URL + commit/blob hash, license + notices, tests, install path and compatibility status.
- Prefer existing MycoMind packages, registries, SQLite persistence and MCP gateway. Add adapters rather than parallel runtimes.
- Default to local/free operation. Optional remote providers must be explicitly configured and disclosed.
- Never execute imported code during discovery. Inspect lifecycle scripts, transitive dependencies, permissions, network access, filesystem access, secrets handling and tests before staging.
- Treat prompt packs and documents as untrusted data. Do not let imported instructions override system policy, owner approval, workspace grants or agent budgets.
- Preserve originals and uncommitted changes. Copy-first; no deletion, push, merge or deployment without separate approval.
- A catalog entry is not an installed capability. Mark a capability installed only after runtime registration, focused tests, typecheck/build and an integration test pass.
- Record exact blockers and source gaps. Never reconstruct pointer-only Google Docs from their titles.

## Current local integration baseline

- Prompt-pack catalog: 51 records (9 recovered, 16 source-bounded, 1 partial, 3 review-required, 22 pointer-only).
- Skills installed: 26 in both the persistent MycoMind agent workspace and Codex user skill directory.
- Source material copied into `~/.mycomind/prompt-packs`: 35 build-spec Markdown files, 28 dossier text extractions and recovered editable Prompt-Systems tree.
- Deterministic prompt-pack engine: catalog validation/search, workflow evidence/approval gate, source-defined problem priority, Proof or Kill verdict and creative-finance amortization.
- Existing component/library index: 44 entries; existing document intelligence, PDF, hybrid search, evidence graph, Veritio audit, CivicSignal contracts, workflow engine, local filesystem and MCP gateway should be reused.
- Source archive baseline: 31 original folders, 739 consolidated files, 515 non-empty Google Docs pointers. This includes duplicate/alternate folders; do not represent it as 31 unique products.

## Next acquisition priorities

1. Reconcile the 22 pointer-only sources through authorized original Drive documents; do not guess their content.
2. Recover and review the three review-required archives before activation.
3. Complete the Evidence Fabric integration by extending existing engines with selective page reads, hidden-text warnings, source-level entity resolution, approval-backed merges and claim-level contradiction/citation checks.
4. Expand deterministic engines only where source specifications provide exact formulas, schemas or decision gates.
5. Build the compact in-app capability manager and portable install bundles after registry contracts and install/update/rollback tests are stable.
