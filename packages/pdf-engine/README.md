# Standalone PDF Engine

Independent extraction of the PDF engine first developed inside Mail-a-PDF. This folder is the canonical local working copy for reuse across projects.

## Capabilities currently implemented

- PDF page count, delete, rotate, move, reorder, blank-page insertion, PDF insertion, extraction, splitting and merging.
- PDF.js viewer adapter with native annotation tools, undo/redo, text search, page navigation and save serialization.
- AcroForm field inspection and filling for standard text, checkbox, dropdown and radio fields.
- PNG/JPEG image-to-PDF conversion.
- Selectable text extraction and optional browser-based OCR using Tesseract.js.
- Shared PDF-to-MCDF import pipeline: text geometry, page provenance, embedded-image assets, optional local OCR, original-PDF preservation and .mcdf archive creation.
- Validated .mcdf ZIP container with manifest/model checksums, content-addressed assets, safe relative paths, integrity checks, and configurable archive limits.
- Initial MycoMind Document Format (MCDF) v1 model contract: page geometry, editable text runs, images, vector/shape elements, forms, annotations, preserved-object references, semantic structure, source anchors, asset hashes and revision metadata.
- Validated JSON serialization and parsing for the MCDF model.
- Typed MCDF edit operations for text, element insertion/removal/replacement (including image, shape, path and annotation variants), element bounds/z-order, text layout, form values, page geometry and document metadata.
- AcroForm import into MCDF for text, checkbox, dropdown, radio and list fields where supported, including widget page/coordinates, current values, options and field flags. Book Studio exposes editing controls for text, checkbox, dropdown and radio values; list fields remain read-only.
- Bounded undo/redo, revision ancestry and content hashes, atomic multi-operation transactions, and stale-content conflict checks.
- Initial PDF renderer that copies the immutable source and draws supported MCDF overlays, form values and vector/shape additions onto the copy; validates every declared asset hash and length.

## MCDF v1 model and archive boundary

MCDF is the canonical structured editing model. The exact imported PDF remains an immutable source asset; the model records its hash and references binary assets by ID, SHA-256 and relative storage key rather than embedding large binaries in JSON. The archive layer enforces content-addressed paths and verifies each asset's byte length and SHA-256 before import or export. Unknown PDF objects can be retained by reference to the original source until a supported editor/renderer can safely interpret them.

The v1 implementation now includes a validated TypeScript model, JSON round-tripping, a ZIP-based .mcdf archive, and a shared PDF import pipeline. The archive contains manifest.json, document.json, the immutable source PDF and content-addressed binary assets. Import validates safe paths, entry counts, declared uncompressed sizes, model structure, byte lengths and SHA-256 hashes before returning content.

Book Studio uses this shared importer for PDF parsing, selectable-text extraction, page geometry, optional browser OCR and embedded-image extraction. It retains manuscript-specific chapter detection and Tiptap conversion, while storing the immutable .mcdf archive in a separate IndexedDB object store keyed by the original PDF SHA-256. A visible MCDF PDF editor now supports selecting and editing a single-run text object, undo/redo, live rendered preview, render warnings and PDF export. The MCDF archive remains the canonical source for this PDF editor; the separate Book/Section manuscript model is not yet synchronized bidirectionally with MCDF.

This is not yet full PDF-editor parity. The initial renderer starts from a copy of the immutable original PDF and overlays supported MCDF changes. Existing source text is not truly replaced: default mode leaves it underneath the new text; optional white-mask mode can damage non-white backgrounds and must be explicitly selected and reviewed. Original embedded fonts, exact character metrics/spacing, exact source image transformation/placement, complex vector/object reconstruction, full annotation-object preservation and page insertion/deletion are not yet supported by the renderer. Unsupported source content remains in the immutable original PDF rather than being silently discarded. Render warnings are part of the output contract; review them and visually compare every page before treating an export as final.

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

This is an initial reusable extraction, not a claim of complete PDF-editor parity or production certification. Password/encryption workflows, true content redaction, digital signatures, PDF/A, accessibility remediation, metadata editing and compression are not implemented as complete features. OCR and embedded-image extraction require browser canvas support and configured worker/runtime assets. Node/server text extraction uses the PDF.js legacy build for runtime compatibility. The importer currently preserves extracted image assets with page provenance but does not reconstruct their exact original transformation matrices. The current focused suites pass 49/49 PDF-engine tests and 9/9 Book Studio MCDF/import tests (2026-12-26); package typecheck/build and Unified root typecheck pass. Browser tests against representative real-world PDFs have not yet been run, so do not treat this as production-certified.

## Provenance and licensing

The engine's package license is MIT. Page operations include an adapted implementation from GreatOSS/pdf-fable; required attribution is retained in source and in THIRD-PARTY-NOTICES.md. PDF.js is Apache-2.0, pdf-lib is MIT, and Tesseract.js is Apache-2.0. Review notices and upstream licenses before redistributing a release.
