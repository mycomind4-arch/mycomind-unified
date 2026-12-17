# MycoMind Book Editor MCP

A local MCP server that connects ChatGPT Desktop's PDF file viewer to the existing MycoMind Book Studio manuscript model.

## What is implemented

- PDF file entrypoint for ChatGPT Desktop (`.pdf`).
- Imports selectable-text PDFs up to 50 MB using the repository's pinned `pdfjs-dist` version.
- Detects chapter/part headings and retains source page numbers.
- Stores an untouched copy of the original PDF and a Book Studio-compatible Tiptap JSON manuscript under `~/.mycomind/books/<book-id>/`.
- Provides MCP tools to list books, inspect the outline, read and rewrite a section, remove a section, insert an existing HTTPS illustration, list/restore revisions and export Markdown.
- Every destructive manuscript change writes a snapshot first and uses an expected revision number to prevent stale edits.

## Current boundaries

- This is a **local ChatGPT Desktop integration**, not a hosted remote connector. ChatGPT Desktop's file-entrypoint extension passes the open PDF path in `_meta["openai/resource"]["path"]`. The opaque `resourceUri` is not treated as a filesystem path.
- The first importer handles PDFs with selectable text. Scanned PDFs need the existing Book Studio OCR import path; no OCR result is silently fabricated.
- This first milestone inserts an existing HTTPS image URL. Image generation and transfer into the manuscript are a follow-up integration.
- The current export is Markdown. The existing Book Studio package remains the source for polished PDF, DOCX and EPUB publishing exports.
- Book data is local to the machine running the MCP server. No cloud storage, paid model provider or external database is introduced.

## Install and run

From the repository root:

```bash
npm install
npm run dev --workspace=@mycomind/book-editor-mcp
```

For ChatGPT Desktop, register a local stdio MCP server using the repository root as the working directory and the command:

```bash
node_modules/.bin/tsx apps/book-editor-mcp/src/index.ts
```

The MCP server writes protocol output to stdout only; application diagnostics should go to stderr.

## Typical workflow

1. Open a PDF attachment in ChatGPT Desktop and allow MycoMind Book Editor to handle PDF files.
2. Ask ChatGPT to import the open PDF. The `book.open_pdf` tool creates a new local manuscript.
3. Use `book.get_outline` and `book.read_section` to read the relevant material.
4. Apply a complete Tiptap JSON replacement with `book.apply_section_edit`. The assistant must use the latest revision number.
5. Insert a generated/approved HTTPS illustration using `book.insert_illustration`.
6. Export the manuscript with `book.export_markdown` or restore any previous snapshot.

## Tests

```bash
npm test -- apps/book-editor-mcp/src/book-store.test.ts
npm run typecheck
```
