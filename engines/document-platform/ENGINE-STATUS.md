# Engine status

- Origin: MailMyPDF packages/core, packages/documents, packages/document-intelligence and packages/packet-builder
- Local extraction: 2026-12-04
- Status: extracted as a four-package workspace; independent verification passed
- Tests: 170 passed across core (44), documents (99), document-intelligence (23) and packet-builder (4)
- Typecheck: passed for all four packages
- Build: passed for all four packages
- Original repository: left unchanged
- Licensing: source repository did not expose a root LICENSE in the inspected paths; packages remain private and local pending explicit licensing review

## Runtime dependencies and limits

- PDF.js handles browser-side PDF text extraction; its browser provider uses a bundler-specific worker URL import.
- OCR and complex layout/table extraction are delegated to a separately operated Docling HTTPS service; that service is not included.
- Visual analysis supports an optional Anthropic adapter; consumers must provide their own credentials.
- Packet Builder uses pdf-lib and the shared documents package. Storage is injected; no cloud-storage or physical-mail provider is included.
- Tests use mocked provider/storage responses and do not certify live third-party connectivity.
