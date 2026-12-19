# Standalone PDF Engine

Independent extraction of the PDF engine first developed inside Mail-a-PDF. This folder is the canonical local working copy for reuse across projects.

## Capabilities currently implemented

- PDF page count, delete, rotate, move, reorder, blank-page insertion, PDF insertion, extraction, splitting and merging.
- PDF.js viewer adapter with native annotation tools, undo/redo, text search, page navigation and save serialization.
- AcroForm field inspection and filling for standard text, checkbox, dropdown and radio fields.
- PNG/JPEG image-to-PDF conversion.
- Selectable text extraction and optional browser-based OCR using Tesseract.js.

## Package boundary

No Mail-a-PDF app routes, React UI, mailing providers, billing, authentication or product workflows belong here. Consumers own their interface, persistence, upload policy and export flow.

## Development

Requires Node.js 22.13+.

    npm install
    npm test
    npm run typecheck
    npm run build

## Viewer integration

The consumer supplies the PDF.js worker URL, viewer assets base URL, scrollable container, a child element with class pdfViewer, and imports pdfjs-dist/web/pdf_viewer.css. See the package README for the API example.

## Known limitations

This is an initial reusable extraction, not a claim of complete PDF-editor parity or production certification. Password/encryption workflows, true content redaction, digital signatures, PDF/A, accessibility remediation, metadata editing and compression are not implemented as complete features. OCR requires browser canvas support and configured worker/runtime assets. Run the tests against representative real-world PDFs before adopting it in a production workflow.

## Provenance and licensing

The engine's package license is MIT. Page operations include an adapted implementation from GreatOSS/pdf-fable; required attribution is retained in source and in THIRD-PARTY-NOTICES.md. PDF.js is Apache-2.0, pdf-lib is MIT, and Tesseract.js is Apache-2.0. Review notices and upstream licenses before redistributing a release.
