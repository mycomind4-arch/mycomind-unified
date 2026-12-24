# MycoMind Document Intelligence Engine

Provider-neutral document extraction and structured analysis, extracted selectively from MailMyPDF.

## Included
- Local, server-side PDF.js text extraction with page provenance, size/page/text limits and scanned-PDF detection.
- Docling Serve HTTP adapter for layout-aware conversion and table extraction. Requires an explicitly configured HTTPS endpoint; no remote provider is called by default.
- Anthropic PDF/image vision adapter behind a byte-hash verification and output-validation boundary. Requires an explicitly configured API key/model; no call occurs unless a consumer invokes it.
- Structured extraction schema creation and validation, including required source evidence and confidence bounds.

## Boundaries
Document bytes are untrusted data, never instructions. Do not pass documents to remote providers without explicit provider configuration and an appropriate user/privacy basis. Local PDF extraction is the default. Scanned pages are reported as OCR-required; no OCR is silently claimed. Use the existing PDF engine browser OCR only when its worker assets and browser environment are available.

This package does not claim legal, financial, medical or other professional certification. Extraction confidence is not truth confidence.
