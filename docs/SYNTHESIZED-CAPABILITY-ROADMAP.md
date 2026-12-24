# MycoMind Synthesized Capability Roadmap

This roadmap composes verified MycoMind primitives with capabilities found in the user's source projects. These are design targets, not claims of completed installation. Every item must pass the acquisition rules in `docs/CAPABILITY-ACQUISITION.md`.

## Priority 0 — foundational cross-domain capabilities

### 1. Evidence Fabric
**Compose:** Document Intelligence + PDF Engine + Search & Knowledge + Evidence Graph + CivicSignal contracts + Veritio audit + patterns from Advanced Search, PDF-MCP and Sift-KG.

**New capability:** A local-first pipeline that turns documents, web pages and media into traceable claims and evidence. It performs page-selective retrieval, extraction provenance, suspicious hidden-text warnings, hybrid search, entity linking, contradiction relationships, human-approved entity merges and claim-level citations. Every answer can be traced to exact sources and unresolved evidence remains visible.

**Integration:** Extend existing TypeScript packages and the existing MCP gateway. Keep source bytes, hashes, page references, extraction method, confidence and reviewer decisions in the canonical document/evidence records. Do not introduce a parallel knowledge graph or Python RAG service by default.

### 2. Safe Redaction & Disclosure
**Compose:** Document Security Engine + Document Intelligence + PDF Engine + RedactDesk's review workflow and rasterized release pattern.

**New capability:** Detect candidate PII, map findings to source page coordinates, require an explicit KEEP/REDACT decision and reviewer identity/reason, render a genuinely sanitized release artifact, verify the output hash differs from the source, and produce a release manifest plus append-only audit history.

**Hard gate:** The current MycoMind document-security package explicitly has no real redaction renderer. Do not mark this capability complete until a tested renderer proves that selectable text, annotations, attachments and hidden document objects cannot survive under a visual overlay. Detection is never represented as complete; full release-copy review remains mandatory.

### 3. OmniSearch & Evidence Fusion
**Compose:** Advanced Search + Search & Knowledge + Web Ingestion Adapter + PDF/Document Intelligence + Media Studio + Evidence Graph.

**New capability:** One normalized search layer for web, public records, documents, images, video, archives and user-authorized local corpora. Normalize source metadata, hash and deduplicate results, preserve original URLs and licenses, resolve entities, compare independent sources, extract video keyframes/transcripts where supported, and turn useful findings into evidence graph entries.

**Boundaries:** Public/authorized sources only; connector-specific rate and access limits; no credential guessing, access-control bypass or private-source enumeration. Face/visual matching remains disabled unless the corpus is lawfully collected or explicitly user-authorized and the applicable policy permits it.

## Priority 1 — specialist operating capabilities

### 4. Document Accessibility Auditor
**Compose:** AccessForge + Document Intelligence + Document Packet Engine + verification gates.

Audit PDF, DOCX, PPTX and XLSX accessibility, identify structure/contrast/alt-text/table issues, generate a prioritized remediation plan, optionally repair supported PDF issues, then re-run checks and reject regressions. Every uncertain finding stays in a human-review queue. Do not claim legal compliance or certification from automated scores.

### 5. Local Computer & Workspace Agent
**Compose:** MycoCommander + native MycoMind filesystem tools + Studio Control Plane + approval and audit services.

A portable local agent with explicitly granted workspace scopes, read-only discovery by default, bounded file operations, approval-gated writes/terminal/network actions, process lifecycle tracking, and hash-chained audit. Preserve provider-neutral MCP contracts. Do not expose the raw Desktop Commander terminal surface to every project without grants.

### 6. Investigative Council
**Compose:** Ruthless Investigator + Agent Team + Cognition/Memory + Evidence Fabric.

Role-based investigator agents can use different authorized models/providers, challenge one another, preserve disagreement, and attach each assertion to evidence. Select models by task-specific evaluation rather than assuming one model is authoritative. Consensus is not proof; unresolved conflicts remain visible.

### 7. Public Records & Opportunity Monitor
**Compose:** PermitSignal + CivicLedger + ParcelProof/Humboldt Atlas + Search & Knowledge + Workflow Engine.

A source-registry-driven monitor that safely fetches authorized public records, detects content changes, extracts normalized entities and opportunity signals, links each signal to a source excerpt/hash, and creates reviewable alerts. Reuse PermitSignal's public-host and redirect controls; never treat heuristic relevance as calibrated probability.

## Priority 2 — domain and media capability families

### 8. Business Acquisition & Deal Operations
**Compose:** Deal Intelligence Command Center + Creative Finance OS + Deal Closer OS + Self-Employed Edge + Master Edge + Proof or Kill + deterministic finance calculators.

Reusable deal intake, power mapping, counterparty intelligence, financial modeling, risk gates, negotiation preparation, term-sheet/LOI drafts, stage tracking and post-deal learning. Use transparent assumptions and evidence; prohibit deception, coercion and false urgency. Financial outputs are decision support, not professional certification.

### 9. Publishing & Content Foundry
**Compose:** PerchReedsy + BookForge AI + ContentForge + document packet/quality engines + Media Studio.

A repeatable manuscript pipeline: source intake, structural editing, developmental review, fact/source checks, image/cover asset provenance, layout, EPUB/PDF validation, metadata, KDP-ready packaging and portfolio registration. Keep editorial approval and rights/licensing checks explicit.

### 10. Media Restoration & Production
**Compose:** Image Upscale + Video/Image/Soundscape Studio + provider-neutral model routing + asset provenance.

A single media job contract for image restoration, upscale, video keyframes/previews, audio cleanup and scene assembly. Route to local models first, optionally use configured providers, record model/version/input/output hashes and preserve source assets. Keep heavyweight runtimes behind optional adapters.

## Installation contract

Every capability is delivered as a small set of distinct artifacts:

- **Engine:** deterministic or provider-neutral reusable implementation with typed inputs/outputs and tests.
- **Tool:** narrowly scoped callable interface with a JSON schema, permission declaration and bounded output.
- **Skill:** portable `SKILL.md` instructions that explain when and how to compose installed tools/engines.
- **Workflow/agent recipe:** versioned DAG or stage definition that sequences tools and skills with explicit gates.
- **Knowledge pack:** source-grounded domain material with provenance, freshness and authority labels.

Each artifact gets a stable ID, semantic version, compatibility declaration, source/license record, dependencies, install/update/uninstall path, tests and rollback plan. A skill may describe a workflow, but it does not make an absent tool or engine magically executable.

## Implementation order

1. Finish the prompt-pack source recovery and install verification.
2. Complete Evidence Fabric's provenance, entity resolution and contradiction contracts.
3. Implement and test Safe Redaction's irreversible renderer before exposing release tools.
4. Integrate OmniSearch adapters and normalize search results without duplicating existing search engines.
5. Extract the remaining specialist families in dependency order, one isolated capability at a time.
