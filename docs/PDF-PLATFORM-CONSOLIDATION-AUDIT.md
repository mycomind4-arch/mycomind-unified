# MycoMind PDF Platform — Consolidation Audit

**Audit date:** 2026-12-26  
**Canonical application:** MyCoMind Unified  
**Decision:** PDF-first platform; MycoMind owns the native editing model, processing pipeline and user experience.  
**Execution status:** Source audit completed; MCDF v1 schema foundation implemented locally. No source repositories were merged, deleted, pushed or deployed.

## Executive assessment

MycoMind already has a useful PDF foundation. It does not need another standalone PDF project or a second low-level PDF engine.

The current foundation includes:
- A reusable PDF.js / pdf-lib engine for viewing, annotations, page operations, forms, image-to-PDF, text extraction and browser OCR.
- Separate document-intelligence, document-security and document-packet packages.
- Nine native document MCP operations exposed through the shared gateway.
- A Book Studio manuscript editor that imports PDF text and images, detects chapters and can OCR scanned pages.
- An optional ClamAV service that has tests but is not configured or production-certified.

The central gap is that these pieces do not yet share one canonical editable document model. Book Studio has its own Tiptap-based book model and its own PDF import path. The existing PDF viewer supports annotations, not arbitrary editing of existing PDF text and objects. The security package has privacy-review contracts but no actual redaction renderer.

**Do not replace the current PDF engine. Extend it, consolidate its callers, and build the native MCDF model around it.**

## 1. Preservation baseline

Local Git inspection on MacBook-Pro-3 found:

| Repository | Local state | Rule |
|---|---|---|
| ~/Projects/MyCoMind-Unified | main at eaaa46c; uncommitted provider/database/Capability Genome work | Preserve every existing change; do not reset or overwrite |
| ~/Projects/AccessForge | main, one commit ahead of origin/main; clean working tree | Preserve the ahead commit; no push or merge |
| ~/Projects/redact-desk | codex/workspace-shell-20261213, clean working tree | Inspect only; no code reuse until licensing is resolved |
| ~/Projects/mailmypdf-all-main | main, 42 commits ahead and 23 behind its remote | Do not merge, reset or overwrite; inspect source as a separate historical worktree |

The Unified uncommitted files observed at audit time were:
- apps/server/src/ai-provider.ts
- apps/server/src/db/index.ts
- apps/server/src/providers/capability-genome.ts
- apps/server/src/providers/capability-genome.test.ts
- docs/THREE-FLAGSHIP-ENGINES-PLAN.md

These files are unrelated to the PDF slice and must remain untouched.

No repository was deleted, reset, merged, pushed or deployed during this audit.

## 2. Current MycoMind Unified capabilities

### 2.1 packages/pdf-engine

**Status:** Existing reusable engine; MCDF v1 model foundation now added.

Current operations:
- PDF.js rendering and page navigation.
- PDF.js native annotation editor: highlights, free text, ink and image stamps.
- Annotation undo/redo and save serialization.
- PDF text search and selectable-text extraction.
- Page count, merge, split, extract, delete, rotate, move, reorder, insert blank page and insert PDF.
- Standard AcroForm inspection and filling.
- PNG/JPEG to PDF.
- Optional browser-based Tesseract.js OCR.

**Important boundary:** PDF.js annotation editing and pdf-lib structural operations do not constitute arbitrary in-place editing of existing PDF text, vector objects or complex layouts. The upstream PDF capability plan explicitly documents this limitation.

### 2.2 packages/document-intelligence-engine

Current capabilities:
- Local server-side PDF.js extraction.
- Page-level provenance and source references.
- Scanned-PDF detection and OCR-required warnings.
- Optional Docling layout/table conversion.
- Optional GROBID scholarly extraction.
- Optional Anthropic visual analysis behind explicit approval and validation.
- Structured extraction schemas and source-evidence checks.

No remote provider is called by default. The Docling and Anthropic paths require explicit configuration and owner approval. GROBID is constrained to a local loopback service in the current tool path.

**Gap:** No certified integrated server-side OCR pipeline for scanned PDFs.

### 2.3 packages/document-security-engine

Current capabilities:
- SHA-256 integrity.
- Source descriptors and provenance.
- Conservative US-pattern PII candidate detection.
- Human-review decisions.
- Fail-closed privacy-release contract.

**Gap:** No production redaction renderer. A privacy decision or visual black rectangle is not a secure redaction.

### 2.4 packages/document-packet-engine

Current capabilities:
- Letter PDF generation.
- PDF/image attachment assembly.
- Hash verification.
- Page counts, enclosure labels, manifests and exhibit indexes.

**Boundary:** It is a packet assembly engine, not a general editor or mailing provider.

### 2.5 Optional malware scanner

services/document-malware-scanner contains a ClamAV HTTP adapter and Docker Compose service. Its 23 recorded tests use a mocked scanner. The service, malware definitions and production deployment were not live-verified in this audit.

### 2.6 Native agent integration

apps/server/src/providers/document-tools.ts registers nine document operations in the shared MycoMind gateway. Local file operations use owner-approved roots, bounded reads and exclusive output creation. Remote document processing uses one-time approvals bound to the exact file and provider configuration.

The document toolkit records nine operations and focused regression coverage. A complete user-facing browser journey and live optional providers remain unverified.

### 2.7 Book Studio

Book Studio already has:
- A Tiptap editing model with chapters/sections.
- PDF, EPUB, DOCX, TXT and Markdown import.
- PDF text extraction, image extraction and OCR fallback.
- Chapter detection and source-page metadata.
- Local persistence, autosave and revision history.
- PDF/EPUB/JSON export and publishing preflight.

**Architectural gap:** Book Studio currently has its own PDF.js/Tesseract import implementation and its own Book/Section model. Its package manifest does not depend on @mycomind/pdf-engine. The book model is useful for manuscript editing but is not a universal page/object model and does not preserve every original PDF object or layout property.

Book Studio should become a specialized editor over MCDF, retaining book-only features such as the book bible, chapter goals and publishing settings as a domain extension.

## 3. Other repositories and reuse decisions

| Source | Verified finding | Decision |
|---|---|---|
| mycomind4-arch/Mail-A-PDF | Contains the reusable PDF engine source, capability plan and engine architecture. Package uses PDF.js, pdf-lib and Tesseract.js. Its plan explicitly says pdf-lib is not a full existing-text editor. | Source/provenance reference; Unified already contains the extracted engine. Do not create another copy. |
| mycomind4-arch/AccessForge | Root MIT license. Accessibility auditing and optional PDF tagging remediation; README reports 1,410 tests. | Strong reuse candidate after source/dependency/API review and independent tests. Local checkout is one commit ahead; preserve it. |
| mycomind4-arch/redact-desk | Searchable-PDF PII detection, page-coordinate mapping, human review, rasterized release output, hashes and append-only audit. | **Blocked from source reuse:** repository root has no LICENSE file. Third-party notices do not license RedactDesk's own source. Obtain/confirm an applicable project license before copying or adapting code. |
| mycomind4-arch/mailmypdf-platform | packages/documents contains a substantial document lifecycle, provenance, source-reference, trust and versioning model; packages/document-intelligence defines a Docling provider contract. | Architectural reference only. The repository has no root LICENSE, and the Unified engines/document-platform extraction is explicitly marked internal-only and pending ownership/licensing review. Do not import it into the active runtime yet. |
| mailmypdf-all-main local history | Local checkout is significantly diverged from remote (42 ahead / 23 behind). | Preserve and inspect selectively. Do not merge or reset to reconcile it as part of this PDF task. |

### Licensing rule

Only reuse source code when its applicable license and notices are clear. AccessForge's MIT license is verified. The extracted Unified document packages preserve MailMyPDF MIT notices. RedactDesk and the separate MailMyPDF Platform document model remain blocked from copying until their own source licensing/ownership is resolved.

## 4. MCDF v1 foundation

The first native-format slice has been added to the existing PDF engine rather than creating a competing package:

- packages/pdf-engine/src/document-model.ts
- packages/pdf-engine/src/document-model.test.ts
- Exported through packages/pdf-engine/src/index.ts

The v1 model defines:
- A versioned MCDF format identifier.
- Original PDF asset identity and SHA-256 provenance.
- SHA-256-identified asset references with relative storage keys; the consuming storage layer must enforce content-addressed storage.
- Page dimensions, rotation and page boxes.
- Editable text runs and font references.
- Images, paths, shapes, form fields and annotations.
- Preserved-object references for unsupported PDF objects.
- A semantic structure tree with element references.
- Source page/coordinate anchors.
- Revision and actor metadata.
- Structural validation plus JSON parse/serialize round-tripping.

The schema foundation has since been extended into a ZIP-based .mcdf container. The archive contains manifest.json, document.json, the immutable source PDF and content-addressed assets. Import validates safe relative paths, entry-count and decompressed-size limits, model validity, byte lengths and SHA-256 hashes before returning the document and assets. It does not yet extract every source PDF object or render modified content back into a PDF.

### Verification performed

On 2026-12-26, from the local Unified repository:
- PDF engine tests: **21/21 passed** across four test files (eight new MCDF tests).
- PDF engine TypeScript typecheck: passed.
- PDF engine package build: passed.

Earlier recorded package tests for document intelligence (16), security (3), packet assembly (2), malware scanner (23 mocked) and document tools are historical results from the document extraction checkpoint; they were not rerun as part of this MCDF slice.

## 5. Target architecture

Keep one canonical pipeline:

1. **Import and preserve:** validate the PDF, hash it, preserve the exact original bytes, inspect encryption/active content and create a source record.
2. **Parse and reconstruct:** extract text, fonts, images, vectors, page geometry, forms, annotations, links and semantic structure; use OCR/layout reconstruction where needed.
3. **Create MCDF:** store the editable semantic/page model and content-addressed assets, retaining references to source objects that cannot yet be safely edited.
4. **Edit:** route user/agent changes through typed document operations with checkpoints, before/after values and actor provenance.
5. **Render:** produce a new PDF from the MCDF model, preserving page geometry and supported objects.
6. **Validate:** compare source and output, check layout/text/assets/fonts/forms/links, and run security/accessibility/publishing checks.
7. **Export:** retain MCDF as the editable source of truth and PDF as the primary portable/rendered output.

All consuming applications use the same core:
- Book Studio adds book/manuscript semantics.
- Legal Intelligence adds evidence, citations, filing and redaction workflows.
- QuoteCheck adds estimate/report semantics.
- MailaPDF adds packet and fulfillment workflows.
- Other applications add domain metadata without inventing another PDF engine.

## 6. Implementation sequence

### Phase 1 — Complete MCDF contract and container — implemented
- Hardened validation for editable element variants, structure references, page boxes, source anchors and revision links.
- Defined a ZIP .mcdf archive with manifest.json, document.json, the original PDF and content-addressed assets.
- Added bounded import/export, path and size limits, SHA-256 verification and corruption tests.
- Kept binary data out of the JSON model and prohibited absolute/traversal paths in asset references.

### Phase 2 — One shared PDF import pipeline — integrated, browser validation pending
- Added the shared PDF.js/Tesseract import API in packages/pdf-engine/src/import.ts.
- Book Studio now calls the shared importer; only manuscript chapter detection and Tiptap conversion remain Book Studio responsibilities.
- Book Studio stores the immutable .mcdf archive in a separate IndexedDB object store keyed by the original PDF SHA-256; its JSON record stores only the archive key/schema version.
- Added a real two-page selectable-text import fixture and mocked Book Studio integration tests.
- Remaining: browser-driven IndexedDB/OCR/image tests and representative fixtures for scans, columns, tables, embedded fonts, forms, annotations and mixed page sizes. Exact embedded-image transformation/placement is not reconstructed yet.

### Phase 3 — Editing and rendering — initial implementation complete; fidelity work remains
- Implemented typed editing operations for text, generic element insert/remove/replace (including image, shape, path and annotation variants), element geometry/z-order, text layout, forms, page geometry and metadata.
- Implemented bounded undo/redo, immutable revision records, content hashes, transaction batches and stale-snapshot conflict checks.
- Implemented a renderer that writes a new PDF from a copy of the immutable source, validates all assets and overlays supported MCDF edits. Unsupported source content remains in the original PDF.
- Remaining: true source text/object replacement, embedded font preservation, exact image transforms, full annotation reconstruction, page insertion/deletion, visual diff and real-document fidelity testing. The current renderer is explicitly an overlay renderer, not complete PDF object reconstruction.

### Phase 4 — Security, accessibility and trust
- Review and integrate AccessForge's MIT-licensed accessibility components selectively.
- Resolve RedactDesk's source license before any code reuse; otherwise implement a clean-room redaction adapter using clearly licensed dependencies.
- Add cryptographic signature inspection/validation, encryption/password support, active-content inspection, malware scanning and quarantine.
- Require human review for sensitive redactions and accessibility findings where automated tools cannot establish correctness.

### Phase 5 — Production and app integration
- Add PDF/A and PDF/UA validation/remediation where technically supported.
- Add KDP/print preflight, font embedding, image resolution, bleed/trim and page-layout checks.
- Connect every document agent and Studio to the same native document API.
- Certify the full user journey: open PDF → edit in Book Studio → observe live changes → export PDF → compare and validate output.

## 7. Non-negotiable safeguards

- Never overwrite the original PDF during import, editing or export.
- Keep exact source hashes and immutable originals.
- Treat uploaded PDFs, embedded files, OCR text and extracted content as untrusted.
- Never send document bytes to remote providers without explicit owner approval and a clear privacy basis.
- Never report zero PII findings as privacy clearance when extraction/OCR is incomplete.
- Never call an annotation overlay a permanent redaction.
- Never claim a digital signature remains valid after content changes; verify signatures and explain invalidation.
- Never claim PDF/A, PDF/UA, KDP or legal compliance without the relevant independent validation.
- Keep local processing as the default; optional remote services must not be required for core workflows.

## 8. Immediate next actions

1. Run browser-driven Book Studio import tests covering IndexedDB archive persistence, OCR and embedded images.
2. Add representative scan, multi-column, table, font, form, annotation and mixed-page fixtures; compare parsed geometry with rendered pages.
3. Implement typed MCDF editing operations and revision/diff handling.
4. Build a non-destructive renderer that produces a new PDF from MCDF and verifies output against the source.
5. Review AccessForge source/dependencies for selective accessibility integration.
6. Resolve RedactDesk and MailMyPDF Platform source licensing before reuse.

No commit, push, merge, deployment, source deletion, third-party installation or paid service was performed in this audit.



## 9. Verification and concurrent-work update — 2026-12-26

- The PDF engine package completed 21/21 tests, TypeScript typecheck and package build successfully.
- The full MycoMind Unified root TypeScript typecheck also completed successfully after the PDF changes.
- git diff --check completed with no whitespace errors.
- During this audit, additional MycoCommander native desktop/approval/gateway files appeared as modified in the working tree. They are unrelated to the PDF work and were left untouched. The latest status is recorded by the local Git working tree; do not assume the initial five-file dirty-worktree snapshot is still the complete list.
- A later full root test run was performed; see Section 10 for the five unrelated failures. No browser-driven MCDF or Book Studio journey has been tested yet.


## 10. Implementation continuation — 2026-12-26

- MCDF validation now checks page ordering/geometry, content-addressed asset references, source PDF identity, text-run/font references, path commands, shape/form/annotation variants, semantic node references, source anchors and revision ancestry.
- Added packages/pdf-engine/src/mcdf-container.ts and its tests. The .mcdf ZIP contains manifest.json, document.json, the immutable original PDF and content-addressed binary assets. Import checks declared uncompressed sizes before extracting entries, rejects unsafe/unexpected paths and validates SHA-256 and byte lengths.
- Added packages/pdf-engine/src/import.ts. It uses PDF.js (legacy build in Node, modern build in browsers), extracts selectable text and page geometry, optionally extracts embedded images and runs local Tesseract OCR when browser canvas is available, then creates and packages an MCDF model.
- Book Studio now depends on @mycomind/pdf-engine and routes PDF import through importPdfToMcdf. Book-specific chapter detection, front-matter handling and Tiptap conversion remain in Book Studio. The original MCDF archive is stored in a separate IndexedDB store, keyed by source SHA-256; SourceDocumentMetadata records the archive key and schema version.
- Removed Book Studio's direct Tesseract.js dependency; the PDF engine owns that dependency. JSZip was already used by Book Studio for EPUB parsing and is now declared directly by the PDF engine for archive ownership. Lockfile-only offline updates were used; no package download/install occurred.
- Verification: PDF engine 34/34 tests passed (six files); PDF package typecheck/build passed; Book Studio targeted import tests 8/8 passed; Unified root typecheck passed. The full root suite completed with **398/403 tests passing across 78 files**. Five failures are outside the PDF work: apps/server/src/backup-manager.test.ts (record count), plugin-manager.test.ts (conversation scope), agents/agent-config.test.ts (built-in enabled state), agents/antigravity.test.ts (MCP permission allowlist), and providers/local-process-manager.test.ts (native supervisor identity). These overlap unrelated ongoing local changes and were not modified. Browser-driven OCR/image/IndexedDB behavior remains unverified.
- Explicit limitation: image assets are extracted and page provenance retained, but exact original image transformation matrices/placement are not reconstructed. MCDF arbitrary text/vector editing and PDF rendering remain unimplemented.
- No commits, pushes, deployments, resets or merges. Existing MycoCommander/approval/database/gateway and other unrelated working-tree changes were preserved.

## 11. MCDF editing, renderer and Book Studio workflow — 2026-12-26

- Added `packages/pdf-engine/src/document-operations.ts` with typed operations for text runs, element bounds, insert/remove/replace, text layout, z-order, form values, page geometry and metadata. Insert/replace supports all current element variants (text, image, path, shape, form field, annotation and preserved-object references). Inverse operations, content hashes, bounded undo/redo, revision ancestry, transaction batches and optimistic conflict checks are covered by tests.
- Added `packages/pdf-engine/src/renderer.ts`. It validates the MCDF model and every declared asset payload, checks the immutable source PDF hash, loads a separate PDF copy, overlays supported MCDF edits and exports a new PDF with source/output hashes and warnings. Source PDF bytes are not mutated.
- Renderer fidelity is intentionally limited: edited source text is overlaid by default; optional white masks can damage non-white backgrounds. Original embedded fonts and exact text metrics/spacing are not reproduced; source image transformation matrices/placement are not reconstructed; full PDF annotation objects and page insertion/deletion are not rendered. The renderer must not be described as full-fidelity or arbitrary existing-content replacement.
- Book Studio now has a visible MCDF editor with PDF preview, page/text-object selection, safe single-run text edits, text/checkbox/dropdown/radio form editing, undo/redo, warning review, optional white-mask mode and PDF export. Its manuscript Tiptap Book/Section model is not yet synchronized bidirectionally with MCDF, and MycoMind's agent tool gateway does not yet expose these operations as an integrated PDF editing workflow.
- IndexedDB archive persistence now uses insert-only initial writes and atomic compare-and-swap for edits, using the exact archive snapshot read by the editor. Stale concurrent edits fail rather than silently overwrite each other. ZIP import additionally checks JSZip's original entry name metadata for traversal changes.
- Verification: PDF engine 49/49 tests across 8 files; Book Studio MCDF/import tests 9/9 across 2 files; package typecheck/build, Unified root typecheck and web build passed; embedded-browser acceptance passed. Five existing Docling fixtures (newspaper columns, four-page document, AcroForm, scanned OCR sample and handbook) imported/rendered with page counts and source bytes preserved; extracted text matched before/after rendering on all text-bearing fixtures. Four AcroForm widgets imported and a changed text field rendered correctly without changing the source. Scanned OCR remains unprocessed in Node; browser OCR/image extraction and visual comparison remain unverified. The Node PDF.js import test emits a non-fatal standard-font-data warning.
- Next: run browser-driven Book Studio/IndexedDB/OCR/image tests; assemble real representative PDF fixtures; implement source-object/font/image reconstruction and bidirectional manuscript synchronization; connect agent tools; run broad root regression and required acceptance suites.
