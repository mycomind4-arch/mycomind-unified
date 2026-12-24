# MycoMind Integration Adapter Specifications

These specifications are the handoff contract for the Capability Extraction & Integration automation. They are deliberately adapter-first. Do not create duplicate agent, search, document, filesystem or graph runtimes.

## A. Document Accessibility Engine — AccessForge

**Source:** `/Users/macdizzle/Projects/AccessForge/packages/analyzer`
**License:** MIT; derivative of ICJIA File Accessibility Audit, upstream commit `42abec6de5dafbfe4229247c21699c16c1ab0b72`. Retain the original MIT copyright/permission notice and third-party notices.

### Extract
- `packages/analyzer/src` pure analysis/scoring modules.
- Only the minimal `packages/shared` result/type contracts needed by the analyzer.
- Relevant analyzer fixtures and regression tests from the source repository.

### Do not extract
- AccessForge API, web UI, auth, database, mailer, billing, delivery links or customer-management layers.
- External binaries into the default MycoMind install.

### Compatibility constraints
- Source package is Node 22 / TypeScript / pnpm and depends on `@file-audit/shared`, `pdfjs-dist@^4.10.38`, `fast-xml-parser` and `jszip`.
- MycoMind's document-intelligence engine already depends on `pdfjs-dist@^6.5.438`. Do not silently downgrade or load two incompatible PDF.js copies into one runtime. Port the PDF.js adapter to MycoMind's version or isolate it behind an optional adapter after compatibility tests.
- AccessForge's PDF path also invokes qpdf. Keep qpdf optional and capability-detected; DOCX/PPTX/XLSX analysis can remain usable when qpdf is absent.
- Adapt `@file-audit/shared` types into MycoMind's document/evidence result contracts rather than adding a second global document schema.

### Proposed package contract
`@mycomind/document-accessibility-engine`:
- `analyzeAccessibility(bytes, filename, options)` — content-sniff format, enforce size/zip/page/time budgets, return format + accessibility signals + category results + evidence.
- `compareAccessibility(previous, current)` — classify new, improved, regressed, unchanged and unavailable checks.
- `renderAccessibilityReport(result)` — pure report model; UI/export stays with MycoMind.
- Every finding includes source format, page/slide/sheet/part reference where available, criterion, severity, evidence excerpt, confidence/limitations and remediation guidance.
- No compliance certification language. Mark unknown/unresolved signals distinctly from failures.

### Required tests
- Magic-byte/content-type detection independent of extension.
- ZIP bomb, path traversal, XML entity, oversized part and malformed Office archive defenses.
- PDF.js 6 compatibility; qpdf missing/timeout behavior.
- WCAG/PDF-UA signals and known false-positive fixtures.
- Same source input yields stable deterministic result; no network or credential access.
- Human-readable report does not convert unknown into pass/fail.

## B. Safe Redaction Renderer — RedactDesk

**Source:** `/Users/macdizzle/Projects/redact-desk/src/redact_desk/pdf_tools.py` and focused service/tests.
**License:** no repository-level license found in the inspected root; internal-only until the owner sets a distribution license. Preserve dependency notices: Presidio MIT, Docling MIT code (model licenses vary), PaddleOCR Apache-2.0.

### Extract
- Word-to-page coordinate mapping.
- Resource-bounded PDF validation.
- Rasterized page output with approved rectangles burned into pixels.
- Atomic output and source/output SHA-256 verification patterns.

### Do not extract
- RedactDesk FastAPI routes, tenant/auth model, SQLite store, organization storage layout or API key implementation.
- Optional ML/OCR engines as mandatory dependencies.

### Integration contract
Implement `PrivacyRedactionRenderer` from `@mycomind/document-security-engine`. Input is exact source bytes/hash plus already human-approved `RedactionInstruction[]`; output is sanitized bytes and SHA-256. Keep review decisions and audit in MycoMind. The renderer must fail closed if any page, rectangle or output check is invalid.

### Required tests
- Re-extract output text and prove redacted values are absent.
- Inspect rendered output pages and prove redaction rectangles cover the intended coordinates.
- Confirm original text/object/annotation/attachment/metadata layers are not preserved in the rasterized release.
- Verify output hash differs, output PDF opens, page count is preserved and no source bytes are mutated.
- Exercise rotation, crop boxes, malformed/encrypted PDFs, page/pixel caps and overlapping rectangles.
- Require final human visual review before release.

## C. Public Source Monitor — PermitSignal

**Source:** `/Users/macdizzle/Projects/PermitSignal/src/permitsignal`.
**License:** no repository-level license found in the inspected root; internal-only until clarified. Preserve `THIRD_PARTY_NOTICES.md` and `upstream.lock.json`.

### Extract/adapt
- Source manifest model (jurisdiction, exact authorized hosts, keywords, rate/page limits).
- Content hash + unchanged-document suppression.
- Bounded crawl queue and duplicate suppression.
- Redirect/discovered-link policy, evidence URL/excerpt and normalized opportunity extraction.
- Run summaries that distinguish processed, unchanged, failed and capped/incomplete.

### Do not extract
- Separate FastAPI/SQLite service as a competing ingestion runtime.
- Optional Crawl4AI/Docling/PaddleOCR as required dependencies.

### Security hardening
- Preserve scheme/credential/port/host validation and redirect allowlists.
- The current pre-fetch DNS global-IP check is not sufficient by itself against DNS rebinding. Resolve and pin/validate the actual connection destination or use a controlled egress adapter; revalidate every redirect and discovered link.
- Enforce per-host rate limits, page/byte/time caps, content-type checks, decompression limits and user-approved source scopes.
- Public source monitoring is separate from arbitrary web browsing; no private endpoints or access-control bypass.

### Proposed package contract
`@mycomind/public-source-monitor-engine` with typed source manifests, fetch policy, normalized document snapshots, content hashes, change events and evidence-linked extracted records. Use the existing MycoMind scheduler/workflow engine to schedule; no second scheduler.

## D. MycoCommander — native filesystem comparison

**Source:** `/Users/macdizzle/Projects/mycocommander`.
**License:** no root license found in the inspected listing; internal-only until clarified.

MycoCommander currently has a local-only UI, approved-root browsing, small text previews and an append-only JSONL approval queue. It explicitly does not yet write/delete files, execute commands or pair remotely.

MycoMind Unified's native filesystem provider is already more capable and is the preferred execution backend: database-backed approved roots, read/read-write scopes, traversal/credential-path protection, symlink rejection, bounded text/binary reads, bounded search, create/edit/copy/move and no-overwrite behavior.

**Decision:** do not duplicate filesystem tools. If the MycoCommander UI or approval queue is later adopted, route it through MycoMind's existing approved-root and audit APIs. Any future terminal or network execution requires a separate capability grant and explicit approval.

## E. Remaining source reviews

- **Advanced Search:** README reviewed; source files, license and dependency graph still require audit. Candidate for OmniSearch result normalization, image/video/document discovery and evidence fusion.
- **Deal Intelligence Command Center:** README and prompt-pack relationship reviewed; reconcile its prompt library with the 51-record catalog before creating any duplicate skills.
- **QuoteCheck:** local source review pending; compare its deterministic trade/price analysis, OCR and report generation with existing document/quote engines.
- **MailMyPDF Platform:** inspect package boundaries and upstream notices; extract only shared document primitives not already present in document-security/document-packet/document-intelligence.
- **Ruthless Investigator, Image Upscale, PerchReedsy, CivicLedger, ParcelProof and ContentForge:** source-level audit pending; do not mark extracted from README alone.

## Installation completion criteria

A capability is not installed when files are merely copied. Mark it `installed` only after:
1. source and license recorded;
2. dependency and security review passed;
3. manifest and permission scope registered;
4. focused unit tests pass;
5. TypeScript/build checks pass;
6. MCP/tool discovery exposes the intended surface;
7. an end-to-end integration test passes;
8. install/update/rollback behavior is documented.
