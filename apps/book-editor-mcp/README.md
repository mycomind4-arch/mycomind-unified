# MycoMind Book Editor MCP

A local MCP server that connects ChatGPT to the existing MycoMind Book Studio manuscript model.

## What is implemented

- ChatGPT file input support via `_meta["openai/fileParams"]` for PDFs attached to a conversation.
- PDF file entrypoint for ChatGPT Desktop (`.pdf`).
- Imports selectable-text PDFs up to 50 MB using the repository's pinned `pdfjs-dist` version.
- Detects chapter/part headings and retains source page numbers.
- Stores an untouched copy of the original PDF and a Book Studio-compatible Tiptap JSON manuscript under `~/.mycomind/books/<book-id>/`.
- Provides MCP tools to list books, inspect the outline, read/rewrite/add/remove/reorder sections, update book metadata, insert an existing HTTPS illustration, list/restore revisions, and export Markdown or native Book Studio `.djbook`.
- Every destructive manuscript change writes a snapshot first and uses an expected revision number to prevent stale edits.

## Current boundaries

- The MCP server currently runs locally over stdio. It supports ChatGPT file parameters (`download_url`, `file_id`) when the host can invoke the local MCP server, and the PDF file-entrypoint path in ChatGPT Desktop. It is not yet deployed as a remote HTTPS MCP endpoint for ChatGPT Web. The opaque `resourceUri` is never treated as a filesystem path.
- ChatGPT file downloads are restricted to `files.oaiusercontent.com` by default; set `MYCOMIND_ALLOWED_FILE_HOSTS` only if the official host changes.
- The first importer handles PDFs with selectable text. Scanned PDFs need the existing Book Studio OCR import path; no OCR result is silently fabricated.
- This first milestone inserts an existing HTTPS image URL. Image generation and transfer into the manuscript are a follow-up integration.
- `book.export_djbook` produces a native `.djbook` file. Import it through MycoMind → Book Studio → Library → Import books. Book Studio remains the publishing engine for print-ready PDF and EPUB exports.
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

1. Attach a PDF to the ChatGPT conversation and ask ChatGPT to import it using `book.import_chat_pdf`, or open it in ChatGPT Desktop and allow the `book.open_pdf` file entrypoint.
2. Use `book.get_outline` and `book.read_section` to inspect the manuscript.
3. Apply changes with `book.apply_section_edit`, `book.add_section`, `book.remove_section` and `book.reorder_section`. Always use the latest revision number.
4. Insert an approved HTTPS illustration using `book.insert_illustration`.
5. Export with `book.export_djbook` and import the `.djbook` into MycoMind → Book Studio → Library → Import books for native PDF/EPUB publishing, or use `book.export_markdown` for a portable text copy. You can also restore any previous snapshot.

## Tests

```bash
npx vitest run apps/book-editor-mcp/src/book-store.test.ts
npx tsc --noEmit -p apps/book-editor-mcp/tsconfig.json
```
