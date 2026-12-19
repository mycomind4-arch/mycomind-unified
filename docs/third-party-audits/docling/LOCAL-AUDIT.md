# Docling — Local Audit

- Source: https://github.com/docling-project/docling
- Checked-out revision: a0bd015
- Upstream root license: MIT (LICENSE preserved).
- Package metadata revision: docling-slim 2.156.0.
- Role: multi-format document conversion and understanding, with advanced PDF layout, reading order, tables, and structured output.
- Relationship to our library: best treated as an optional extraction backend alongside the existing PDF Engine.

## Local status

- Shallow sparse source checkout containing the upstream Python package, tests, docs, and packaging metadata.
- Python 3.14.6 is available on this Mac.
- A package-resolution dry-run for `docling-slim[format-pdf]` selected the 7.5 MB source distribution for `docling-parse` 7.28.0 and began preparing build dependencies.
- The dry-run was stopped before installing packages or building native components because this Mac has limited free disk space.
- No Docling model weights were downloaded.
- Full runtime and test result: pending.
- See BENCHMARK-STATUS.md for the honest PDF comparison status.

## Integration cautions

Pin the exact revision and install only the required extras. Check model/weight licenses independently from the MIT source license. Docling can download model assets automatically on first use; prefetch them deliberately for offline use. The adapter does not enable remote inference services.

## Decision

KEEP as a complementary document-understanding backend. Do not replace the PDF Engine. Benchmark both against the same 200-page sample and additional scanned/table-heavy PDFs before adopting Docling in a product.
