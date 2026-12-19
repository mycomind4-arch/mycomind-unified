# Document Intelligence Adapter

A provider-neutral local extraction interface that can use IBM Docling without replacing our PDF Engine.

## Install

    python -m pip install -e '.[docling]'

This installs Docling's PDF, DOCX and HTML format extras. Its standard PDF pipeline may download model assets on first use; the full local model stack is larger than the base parser dependencies. Prefetch assets deliberately for offline use. The adapter does not enable remote inference services.

## Example

    from document_intelligence_adapter import DoclingAdapter

    result = DoclingAdapter().convert_file("contract.pdf")
    print(result.status, result.page_count)
    print(result.markdown)

## Boundary

Use our PDF Engine for page edits, merging, splitting, form filling, viewer integration and OCR primitives. Use this adapter for document layout interpretation, tables, reading order, and normalized structured extraction. It enforces input size and page-count limits before conversion.

## Tests

    python -m unittest discover -s tests -v

Tests use an injected fake converter and do not require Docling or model downloads.
