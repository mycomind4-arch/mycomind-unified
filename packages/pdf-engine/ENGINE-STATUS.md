# Engine status

- Origin: Mail-a-PDF `packages/pdf-engine`; the Unified working copy remains independently maintained.
- Package: `@mycomind/pdf-engine` 0.1.0.
- Status: MCDF schema, ZIP archive, shared PDF import, typed edit engine, revision/undo/redo history, and initial non-destructive overlay renderer are implemented.
- Verification (2026-12-26): **49/49 PDF-engine tests across 8 files**; Book Studio MCDF/import tests **9/9 across 2 files**; package typecheck/build and Unified root typecheck passed; `git diff --check` passed.
- Consumers: Book Studio uses the shared importer, persists `.mcdf` archives in IndexedDB, and exposes a visible MCDF PDF editor with text-object editing, undo/redo, preview and PDF export. Browser-driven end-to-end operation is not yet certified.
- MCDF archive: ZIP package containing `manifest.json`, `document.json`, immutable source PDF and content-addressed assets. Import checks original ZIP path metadata, safe relative paths, entry count, declared decompressed-size bounds, model structure, asset lengths and SHA-256 hashes.
- PDF import: PDF.js text/page geometry extraction, browser-canvas image extraction and optional local Tesseract OCR; Node import skips DOM-dependent image-object callbacks to avoid unresolved PDF.js promises on real multipage files; exact source image transformation matrices/placement are not reconstructed.
- Editing: typed text, element insert/remove/replace, geometry, stacking order, text layout, form values, page geometry and metadata operations; AcroForm text/checkbox/dropdown/radio widget import with values, options, required/read-only flags and source widget coordinates; bounded undo/redo, revision ancestry/content hashes, transaction batches and stale-snapshot checks. Insert/replace operations can represent image, path, shape and annotation edits.
- Persistence: Book Studio stores archive bytes separately from manuscript JSON and now exposes form-field editing for text, checkbox, dropdown and radio widgets. Initial imports are insert-only; edits use IndexedDB atomic compare-and-swap against the loaded archive snapshot.
- Renderer: copies the immutable source PDF and overlays supported MCDF edits using pdf-lib. It verifies every declared asset's byte length/hash and preserves original bytes. Existing source text is not truly replaced: default output overlays it; an explicitly selected white-mask mode may damage non-white backgrounds. Embedded/original fonts, exact text metrics/character spacing, original image placement, complex source-object reconstruction, full annotation objects and page insertion/deletion are not supported yet. List-form editing is not yet supported in the Book Studio UI. Renderer emits warnings for known limitations.
- Dependency ownership: JSZip and Tesseract.js are owned by the PDF engine; Book Studio no longer directly depends on Tesseract.js. No new package installation was performed in this continuation.
- Unverified: browser E2E, OCR on real scans, complex real-document visual comparison, font preservation, annotations across diverse PDFs, MycoMind agent-tool integration and production certification.

## Verification commands

From the repository root:

    npm test --prefix packages/pdf-engine
    npx vitest run packages/book-studio/src/lib/mcdf-editing.test.ts packages/book-studio/src/lib/pdf-import.test.ts
    npm run typecheck --prefix packages/pdf-engine
    npm run build --prefix packages/pdf-engine
    npm run typecheck

## Scope caveat

This is not full PDF editor parity. The renderer is an overlay renderer over the preserved original PDF, not a complete parser/reconstructor of PDF object streams. Never claim exact replacement of existing content or full fidelity without representative visual comparison. Password/encryption workflows, secure content redaction, digital signatures, PDF/A, PDF/UA, accessibility remediation, advanced metadata editing and compression are not implemented as complete certified features.

## Source and sync

The original Mail-a-PDF package remains unchanged. This folder is the independent working copy. If the original engine changes, compare and deliberately sync rather than overwriting this copy.
