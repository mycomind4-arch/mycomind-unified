# Docling vs. Standalone PDF Engine — Benchmark Status

Checked: 2026-12-05
Sample: `~/Documents/the-threshold-of-conscious-evolution-STANDARD.pdf`
Sample size: 7,440,848 bytes (about 7.1 MiB)
Page count: 200, read successfully by the standalone PDF Engine.

## Existing PDF Engine

- Unit tests: 13/13 passed.
- Typecheck: passed.
- Build: passed.
- Node ESM import smoke test: pending final verification.
- `pageCount` against the 200-page sample: passed.
- Text extraction in Node 22: not verified. The package is browser-first; the installed PDF.js 6.x modern build uses newer runtime APIs not available in the current Node 22 environment. This is not evidence of a browser failure.
- Browser viewer and browser OCR integration tests: still required.

## Docling

- Source checkout and package metadata inspected.
- The Python 3.14 package resolver selected a source distribution for `docling-parse` 7.28.0 rather than a ready wheel and began preparing build dependencies.
- The dry-run was stopped before package installation to avoid spending disk space or building native dependencies on a Mac with limited free disk.
- No Docling model weights were downloaded and no document was sent to a remote service.
- No Docling conversion result exists yet; a quality comparison cannot honestly be claimed.

## Decision

Do not replace the PDF Engine. The intended division remains:

- PDF Engine: editing, page operations, forms, viewer and OCR primitives.
- Docling: optional structured document interpretation, layout, reading order, tables and export.

## Next benchmark gate

Run both engines against the same representative PDFs on a supported Python environment with Docling's PDF/model extras installed. Compare:
- page count and page coverage;
- extracted text completeness and reading order;
- heading hierarchy;
- table structure and cell fidelity;
- page/element coordinates;
- OCR behavior on scanned pages;
- runtime, peak memory and model download size.

Keep a per-file result manifest and preserve the sample files unchanged. Do not select a winner based on star count or one document.
