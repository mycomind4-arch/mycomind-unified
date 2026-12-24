# Source-Level Reuse Findings

**Checkpoint:** 2026-12-23
**Target:** MycoMind Unified
**Scope:** local source repositories inspected in this pass; not a complete recursive audit.

## 1. RedactDesk — highest-value document-security extraction

**Local source:** `/Users/macdizzle/Projects/redact-desk`
**Runtime:** Python 3.11+; core dependencies include pdfplumber, pypdfium2, Pillow, FastAPI, Pydantic and aiosqlite. Optional engines include Presidio, Docling and PaddleOCR.
**License:** no repository-level LICENSE was present in the inspected root listing. Treat source as owner-internal until distribution rights are explicitly set. Third-party notices pin Presidio (MIT), Docling (MIT code; model licenses vary) and PaddleOCR (Apache-2.0).

**Verified reusable implementation:**
- PDF text extraction with word-level bounding boxes and mapping from detected text ranges to page rectangles.
- Human-reviewed candidate decisions with reviewer identity/reason and per-document workflow state.
- Resource-bounded PDF validation (page count, dimensions and pixel budgets).
- Page rasterization through pypdfium2 + Pillow; redaction rectangles are painted into rendered page images and rebuilt as a new image-only PDF, dropping the original text/object layer.
- Source SHA-256 verification, atomic output replacement, output hash, manifest and audit events.

**MycoMind integration point:** `@mycomind/document-security-engine` already exposes `PrivacyRedactionRenderer`, `PrivacyReleaseReview`, approved redaction instructions and a fail-closed release gate. It explicitly has no real renderer yet. Implement a narrowly scoped optional renderer adapter against that interface; keep MycoMind as the owner of review state, source provenance, approvals and audit. Do not import RedactDesk's FastAPI, auth, SQLite or organization storage layer.

**Required gates before release:** compare output hash to source; verify text extraction no longer exposes redacted values; inspect page renders; verify annotations, attachments, metadata and hidden objects are not retained; test edge cases (rotated pages, crop boxes, Unicode, overlapping rectangles, encrypted PDFs, malformed PDFs, pixel/page limits); require a human final visual review. Candidate detection is incomplete and must never be represented as comprehensive PII detection.

## 2. AccessForge — direct TypeScript accessibility engine candidate

**Local source:** `/Users/macdizzle/Projects/AccessForge`
**License:** MIT. It is a branded derivative of ICJIA File Accessibility Audit, pinned upstream revision `42abec6de5dafbfe4229247c21699c16c1ab0b72`; preserve the original MIT notice and third-party notices. External runtimes (Chromium/Puppeteer, qpdf, OpenDataLoader, Java, veraPDF) have separate licensing and are not all enabled by default.

**Architecture:** `packages/analyzer` is a pure TypeScript package described as the analyze + score pipeline for PDF, DOCX, PPTX and XLSX. It has no API server, database, mailer or environment secrets. Its workspace dependencies include `@file-audit/shared`, `pdfjs-dist`, `fast-xml-parser` and `jszip`. The package is Node 22 / pnpm workspace oriented.

**MycoMind integration:** strong candidate for a new `document-accessibility-engine` package or adapter. Reuse the pure analyzer layer, map its results into MycoMind document/provenance contracts, and keep external executables behind optional adapters. Retain AccessForge's limitations: automated scores are not WCAG/PDF-UA/ADA certification. Human and assistive-technology review remains necessary. Preserve the ICJIA MIT attribution and generate an SBOM for the exact dependency graph before distribution.

## 3. PermitSignal — public-source monitoring and change detection

**Local source:** `/Users/macdizzle/Projects/PermitSignal`
**Runtime:** Python 3.11+; core dependencies are FastAPI, httpx, Pydantic and pypdf. Optional Crawl4AI, Docling and PaddleOCR dependencies are pinned by commit. No repository-level LICENSE was visible in the inspected root listing; keep internal-only until distribution terms are clarified. Third-party notices and `upstream.lock.json` must accompany any derived distribution.

**Verified reusable implementation:**
- Source manifests with jurisdiction, configured URLs, keywords and crawl limits.
- URL validation rejecting credentials, non-HTTP(S), non-standard ports and non-public IP targets.
- Redirect and discovered-link checks constrained to configured hosts, with HTTPS downgrade prevention.
- Bounded ingestion queues, per-run page limits, duplicate suppression and document content hashes.
- Change detection, structured extraction, source excerpts, evidence URLs and normalized opportunity records.
- Explicit incomplete-run/error reporting rather than claiming capped portal totals are exhaustive.

**MycoMind integration:** reuse the source registry, hash/dedup model and evidence-linked extraction concepts in the existing search/ingestion stack. Do not import the whole FastAPI/SQLite service. Port the safe-fetch contract to the existing runtime and harden it against DNS rebinding by validating/pinning the actual connection destination, not only performing a pre-fetch DNS check. Keep public-source monitoring separate from arbitrary URL fetching.

## 4. MycoCommander — compare, do not duplicate native filesystem

**Local source:** `/Users/macdizzle/Projects/mycocommander`
**Runtime:** private Node.js 22.12+ project; upstream Desktop Commander is optional compatibility mode, not the default MycoCommander service. No root LICENSE was visible in the inspected listing.

**Verified current state:** its owned local web app binds to `127.0.0.1`, provides approved-root browsing and small text previews, blocks sensitive names and outside-root symlinks, and has an append-only JSONL approval queue. It does not yet execute commands, write files or provide remote pairing. The approval JSONL log is append-only but is not a cryptographic hash chain in the inspected implementation.

**MycoMind comparison:** Unified's native `local-filesystem` provider already has database-backed approved roots with read/read-write scopes, traversal and credential-path blocking, symlink rejection, bounded text/binary reads, bounded content search, create/edit/copy/move operations, no-overwrite semantics and tests. Therefore, do not import a second filesystem engine. Reuse MycoCommander's local UI/approval-queue concepts only if they add value; route operations through MycoMind's native permissioned provider and audit path.

## Integration decisions

| Source | Decision | Status |
|---|---|---|
| RedactDesk | Extract renderer/analyzer as an optional adapter for the existing privacy release contract; do not import service/storage/auth. | Source-reviewed; renderer not yet integrated |
| AccessForge | Extract/adapt pure TypeScript analyzer into a dedicated accessibility engine; preserve MIT and upstream notices. | Source-reviewed; extraction pending |
| PermitSignal | Adapt source registry, safe-fetch, hash/dedup and evidence extraction into MycoMind's existing ingestion stack. | Source-reviewed; SSRF/DNS-rebinding hardening required |
| MycoCommander | Do not duplicate filesystem tools; reuse only UI/approval patterns where they improve MycoMind. | Source-reviewed; native Unified filesystem is the preferred backend |

## Worktree safety

The MycoMind Unified worktree already contained substantial uncommitted changes before this acquisition pass. This pass preserved them, added isolated documentation/manifests only, and did not commit, push, merge, delete, or deploy.
