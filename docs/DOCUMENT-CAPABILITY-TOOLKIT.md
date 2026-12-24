# MycoMind Document Capability Toolkit

**Status:** Extracted and wired into the local MCP gateway; remote document sends use the native one-time owner approval queue. Deployment and live-provider verification remain open.
**Updated:** 2026-12-23

## What was extracted

Source: the owner's local MailMyPDF repository at commit d10dac47e831060bd2437306b4bd30271f67a994. The upstream MIT license and attribution are preserved in each extracted package as LICENSE-MAILMYPDF and UPSTREAM-NOTICES.md.

MailMyPDF's Supabase vault, identity/ownership tables, retention jobs, billing, mailing provider, Lob integration and customer workflows were intentionally not copied. MycoMind uses its own owner-approved filesystem roots and permission model.

## Engines

| Engine | Location | Capabilities |
|---|---|---|
| Existing PDF engine | packages/pdf-engine | Page count, merge, split, extract/delete/reorder/rotate pages, AcroForm inspect/fill, image-to-PDF, viewer/annotations and browser OCR |
| Document intelligence | packages/document-intelligence-engine | Local server-side PDF.js extraction with page provenance; scanned-PDF detection; Docling adapter for Office/layout/table extraction; Anthropic PDF/image vision adapter; structured schemas and source-evidence validation |
| Document security | packages/document-security-engine | SHA-256, source provenance, conservative PII candidate detection, human decisions and fail-closed privacy release contracts |
| Document packet | packages/document-packet-engine | Letter PDF generation, PDF/image enclosure assembly, exact-byte SHA-256 manifest verification, page counts, manifests and exhibit indexes |
| Optional malware scanner | services/document-malware-scanner | Separate ClamAV HTTP service, digest verification, bounded streaming, authenticated verdicts and fail-closed errors |

The three extracted TypeScript packages are private MycoMind workspace packages. The scanner is a separately operated optional service; it is not launched automatically.

## Native MCP tools

The shared project MCP gateway exposes:

- mycomind_document_extract — local PDF/text extraction; Docling conversion creates a one-time high-risk approval request bound to the exact file hash, path, MIME type, endpoint and credential configuration. Nothing is sent before owner approval.
- mycomind_document_pdf_transform — merge, split, extract/delete pages, rotate, reorder, AcroForm fill and image-to-PDF.
- mycomind_document_validate_mail_pdf — conservative mail-ready PDF validation (not a malware scan or full sanitizer).
- mycomind_document_inspect_form — inspect AcroForm fields without changing the source.
- mycomind_document_privacy_scan — conservative local PII candidate scan; not a privacy clearance.
- mycomind_document_assemble_packet — assemble a response PDF with explicitly selected PDF/PNG/JPEG attachments; writes a new local file and never mails it.
- mycomind_document_scan_malware — use the optional scanner only when configured; unavailable means not_configured, never clean.
- mycomind_document_visual_analyze — optional Anthropic visual analysis; creates a one-time high-risk approval request bound to the exact file hash, purpose, schema, model and credential fingerprint. Execution also requires a clean malware scan.
- mycomind_document_remote_status — read-only status/result lookup for a prior remote-processing approval.

All document file operations require an owner-approved filesystem root. Read operations use bounded binary reads; outputs require a read-write root, use exclusive creation, and never overwrite existing files. No unrestricted disk access is granted.

## Task-specific skills

The agent workspace loads only matching skill guidance for a task. Four built-in document skills remain available from the repository, and the 26 prompt-pack skills are now discovered from the persistent MycoMind skill directory. Matching is task-sensitive; up to six relevant skills are injected within the shared context budget. Codex mirrors are not required for native retrieval. The four built-in document source files are:

- backend/app/skills/document-processing.md
- backend/app/skills/document-intelligence.md
- backend/app/skills/document-privacy-review.md
- backend/app/skills/document-packet-assembly.md

The loader injects matching procedures into chat and project-run context. Skills remain subordinate to system instructions, runtime policy, tool schemas, owner permissions and approval gates.

## Optional provider configuration

### Docling

Set MYCOMIND_DOCLING_URL to an HTTPS Docling Serve endpoint. MYCOMIND_DOCLING_API_KEY is optional depending on the endpoint. The endpoint must be the native /v1/convert/source route. For office files, TIFF, tables or layout-aware conversion, MycoMind queues a high-risk approval with the exact file hash and provider configuration. The document is sent only after the owner approves that request; an agent-supplied boolean is not authorization.

### Anthropic vision

Set MYCOMIND_DOCUMENT_VISION_API_KEY and MYCOMIND_DOCUMENT_VISION_MODEL. MycoMind queues a high-risk owner approval tied to the exact file hash, requested purpose, extraction schema, model and API-key fingerprint. After owner approval, an explicit clean malware-scan result is required before sending a PDF/PNG/JPEG to Anthropic. Output must satisfy the caller-supplied extraction schema, including source-page evidence.

### ClamAV

The optional service can be started manually from services/document-malware-scanner using Docker Compose after setting a random MYCOMIND_MALWARE_SCANNER_KEY of at least 32 characters. The Compose file exposes the HTTP scanner only on 127.0.0.1:8088 and does not publish clamd. Configure the local MycoMind server with MYCOMIND_MALWARE_SCANNER_URL and the same key. Remote deployments must use HTTPS and suitable network restrictions.

No scanner service was started, no credentials were created or changed, and no external document provider was called during extraction.

## Known gaps — do not overstate

1. Server-side OCR is not yet integrated. Local PDF.js extraction reports scanned PDFs as OCR-required. Existing PDF-engine OCR is browser-based and depends on its worker/runtime assets. Docling may perform OCR when explicitly configured, but this has not been live-tested here.
2. A production PDF redaction renderer is missing. Privacy decisions and a fail-closed release contract exist, but no real redacted output can be certified.
3. The PII detector is a limited US-pattern candidate finder. It is not comprehensive and cannot certify a document as free of sensitive data. Scanned/image-only PDFs return an inconclusive OCR-required state with null findings count and no privacy clearance; zero findings must never appear as a clean privacy result.
4. Office conversion and layout/table extraction require a configured Docling service and explicit remote-processing authorization.
5. The secure MailMyPDF vault lifecycle, Supabase ownership policies, retention/purge jobs and storage adapters were not transplanted. MycoMind currently relies on approved local roots; a native encrypted/quarantine vault is a separate future capability.
6. ClamAV service code and tests exist, but no running scanner, current signature database or production deployment was verified.
7. PDF transformations and packet creation are local operations only. They do not submit, mail, publish or share documents.
8. Live MCP discovery from a running MycoMind process, production deployment and complete browser-driven user journeys remain to be certified.

## Verification record — 2026-12-23

- Document intelligence engine: 16/16 tests passed.
- Document security engine: 3/3 tests passed.
- Document packet engine: 2/2 tests passed.
- Optional malware scanner: 23/23 tests passed (mocked clamd; not a live scanner).
- MycoMind workspace, approved binary filesystem and document MCP tool tests: 17/17 passed.
- All three extracted package TypeScript builds passed. Final monorepo npm run typecheck passed. Root npm run build passed; Vite reported its existing large-chunk warning.
- Tests prove local code behavior only, not production provider configuration or service availability.

## Compatibility continuation - 2026-12-23

- The malware adapter now accepts the scanner service's documented status field (and a legacy verdict field for compatibility), rejects contradictory values, and remains fail-closed for inconclusive responses.
- Docling and Anthropic remote-processing requests now create native high-risk owner approvals. The approval stores only a credential fingerprint, not the secret; it binds the exact document SHA-256, path, MIME type and provider/model configuration. Execution re-checks approval state, expiry, file hash and provider configuration before sending bytes.
- Added a read-only remote approval status tool. The shared document tool surface now has nine operations.
- The prompt-pack installer preserves all existing skill files; an installer-generated marker is no longer treated as permission to overwrite owner edits.
- Native MycoMind task-context retrieval now searches ~/.mycomind/workspace/agent/skills and injects the most relevant installed SKILL.md files on demand.
- Image-only or text-empty PDFs are marked inconclusive by privacy scan, never reported as zero PII findings or privacy clearance.
- Focused regression result: 14/14 tests passed across agent workspace and document tools. Monorepo typecheck passed after the application source fixes and again after the final test-only additions.
- Still unverified: live ClamAV service and definitions, Docling endpoint, Anthropic API, OCR pipeline, production redaction renderer, production deployment and browser-driven document workflows.
