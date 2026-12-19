# doc-parse — Local Audit

- Source: https://github.com/samsgates/doc-parse
- Checked-out revision: 5e96fce
- Upstream root license: Apache-2.0 (LICENSE preserved).
- Declared version: 0.1.0; declared Python range: >=3.11,<3.14.
- Role: document parsing router, fallback/quality checks, normalized intermediate representation, and RAG chunking.

## Local status

- Shallow source checkout completed (about 7.7 MB before environment creation).
- Isolated Python 3.13 virtual environment created inside this folder.
- Development dependency installation and pytest: in progress.
- Packaging metadata contains placeholder repository/documentation URLs referring to your-org; treat as early/beta code until verified.
- No database or service was deployed.

## Integration cautions

Review the parser adapters, file validation, prompt-injection handling, and storage boundaries. Do not enable heavyweight optional OCR providers by default; benchmark on our own PDFs before adopting the router.
