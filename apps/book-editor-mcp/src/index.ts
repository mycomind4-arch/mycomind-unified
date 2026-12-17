import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { readFile, stat } from 'node:fs/promises';
import {
  applySectionEdit, countWords, exportMarkdown, insertIllustration, listBooks,
  listRevisions, loadBook, parsePdf, removeSection, restoreRevision, saveBook,
} from './book-store.js';

const server = new McpServer({ name: 'mycomind-book-editor', version: '0.1.0' });
const FILE_VIEWER = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>MycoMind Book Editor</title>
<style>
:root{color-scheme:dark;font:15px/1.55 Inter,system-ui,sans-serif;background:#09090d;color:#eee}
body{margin:0;padding:28px;max-width:760px}
.card{border:1px solid #34313f;background:#111118;border-radius:16px;padding:22px}
.eyebrow{color:#b69aff;font-size:11px;letter-spacing:.14em;text-transform:uppercase}
h1{font-size:25px;margin:8px 0}p{color:#b8b5c2}.step{padding:12px 0;border-top:1px solid #292632}
code{color:#d3baff}
</style></head>
<body><main class="card"><div class="eyebrow">MYCOMIND · BOOK STUDIO</div>
<h1>PDF manuscript editor</h1>
<p>Open this PDF in ChatGPT Desktop, then ask ChatGPT to import and edit the manuscript. The editor preserves the original PDF and stores reversible revisions locally.</p>
<div class="step"><b>1. Import</b><br>Ask: <code>Import this PDF into Book Studio.</code></div>
<div class="step"><b>2. Edit</b><br>Ask for chapter rewrites, deletions, restructuring, expansion or illustration placement.</div>
<div class="step"><b>3. Export</b><br>Ask for the revised manuscript as Markdown. DOCX, EPUB and print-ready PDF export will be connected to Book Studio in a later milestone.</div>
</main></body></html>`;

server.registerResource(
  'book-editor-pdf-viewer',
  'ui://book-editor/pdf-viewer',
  { title: 'MycoMind Book Editor', description: 'PDF manuscript editing workspace', mimeType: 'text/html;profile=mcp-app' },
  async uri => ({ contents: [{ uri: uri.href, mimeType: 'text/html;profile=mcp-app', text: FILE_VIEWER }] }),
);

const fileSchema = z.object({
  file: z.object({
    name: z.string().min(1),
    resourceUri: z.string().min(1),
  }),
});

server.registerTool('book.open_pdf', {
  title: 'Import PDF book',
  description: 'Import the PDF currently open in ChatGPT Desktop into MycoMind Book Studio. Extracts selectable text, identifies chapter headings, records source page numbers and stores an untouched original plus a revisioned editable manuscript. For scanned/image-only PDFs, use Book Studio OCR first.',
  inputSchema: fileSchema,
  _meta: {
    ui: { resourceUri: 'ui://book-editor/pdf-viewer' },
    'openai/ui': { entrypoints: [{ type: 'file', extensions: ['.pdf'] }] },
  },
}, async ({ file }, extra) => {
  const metadata = (extra as unknown as { _meta?: Record<string, unknown> })._meta ?? {};
  const resource = metadata['openai/resource'] as { path?: string } | undefined;
  const path = resource?.path;
  if (!path || typeof path !== 'string') {
    throw new Error('ChatGPT did not provide a local PDF path. Open the attached PDF in ChatGPT Desktop and allow MycoMind Book Editor to access it.');
  }
  if (!path.toLowerCase().endsWith('.pdf')) throw new Error('Only PDF files can be imported.');
  const info = await stat(path);
  if (!info.isFile() || info.size <= 0 || info.size > 50 * 1024 * 1024) throw new Error('PDF must be a non-empty file no larger than 50 MB.');
  const buffer = await readFile(path);
  const book = await parsePdf(buffer, file.name);
  await saveBook(book, buffer);
  return {
    content: [{ type: 'text', text: JSON.stringify({
      imported: true, bookId: book.id, title: book.title, pageCount: book.sourceDocument.pageCount,
      chapterCount: book.sections.length, wordCount: countWords(book), revision: book.revision,
      sections: book.sections.map(section => ({ id: section.id, title: section.title, type: section.type, sourcePages: section.sourcePages })),
      next: 'Use book.get_outline and book.read_section to inspect the manuscript. The original PDF is preserved unchanged.',
    }, null, 2) }],
    structuredContent: {
      imported: true, bookId: book.id, title: book.title, pageCount: book.sourceDocument.pageCount,
      chapterCount: book.sections.length, wordCount: countWords(book), revision: book.revision,
    },
  };
});

server.registerTool('book.list', {
  title: 'List imported books',
  description: 'List manuscripts imported into this local MycoMind Book Editor.',
  inputSchema: {},
}, async () => ({ content: [{ type: 'text', text: JSON.stringify(await listBooks(), null, 2) }] }));

server.registerTool('book.get_outline', {
  title: 'Read book outline',
  description: 'Return the book title, author, revision, word count and ordered chapter/section outline.',
  inputSchema: { bookId: z.string().uuid() },
}, async ({ bookId }) => {
  const book = await loadBook(bookId);
  return { content: [{ type: 'text', text: JSON.stringify({
    id: book.id, title: book.title, author: book.author, revision: book.revision,
    wordCount: countWords(book), sourceDocument: book.sourceDocument,
    sections: book.sections.map(section => ({ id: section.id, type: section.type, title: section.title, sourcePages: section.sourcePages })),
  }, null, 2) }] };
});

server.registerTool('book.read_section', {
  title: 'Read manuscript section',
  description: 'Read the complete editable Tiptap JSON for one chapter or section. Use this before making changes.',
  inputSchema: { bookId: z.string().uuid(), sectionId: z.string().uuid() },
}, async ({ bookId, sectionId }) => {
  const book = await loadBook(bookId);
  const section = book.sections.find(item => item.id === sectionId);
  if (!section) throw new Error('Section not found.');
  return { content: [{ type: 'text', text: JSON.stringify({
    bookId, revision: book.revision, section: { ...section, wordCount: countWords({ ...book, sections: [section] }) },
  }, null, 2) }] };
});

server.registerTool('book.apply_section_edit', {
  title: 'Rewrite manuscript section',
  description: 'Replace one section with new Tiptap JSON content. Save a reversible revision first and require the current expectedRevision from the latest outline. The assistant supplies the complete replacement content and a short change summary.',
  inputSchema: {
    bookId: z.string().uuid(), sectionId: z.string().uuid(),
    content: z.string().min(2).max(2_000_000),
    summary: z.string().min(1).max(500),
    expectedRevision: z.number().int().positive(),
  },
}, async args => {
  const book = await applySectionEdit(args);
  return { content: [{ type: 'text', text: JSON.stringify({
    saved: true, bookId: book.id, revision: book.revision, wordCount: countWords(book),
    section: book.sections.find(item => item.id === args.sectionId)?.title,
  }, null, 2) }] };
});

server.registerTool('book.remove_section', {
  title: 'Remove manuscript section',
  description: 'Remove a chapter or section after saving a reversible snapshot. Requires the current expectedRevision.',
  inputSchema: { bookId: z.string().uuid(), sectionId: z.string().uuid(), expectedRevision: z.number().int().positive() },
}, async ({ bookId, sectionId, expectedRevision }) => {
  const book = await removeSection(bookId, sectionId, expectedRevision);
  return { content: [{ type: 'text', text: JSON.stringify({ removed: true, revision: book.revision, remainingSections: book.sections.length }, null, 2) }] };
});

server.registerTool('book.insert_illustration', {
  title: 'Insert book illustration',
  description: 'Insert an existing HTTPS image URL as a real Tiptap image node in a manuscript section. Supply meaningful alt text and optionally a short exact text anchor after which the image should appear. Requires current expectedRevision.',
  inputSchema: {
    bookId: z.string().uuid(), sectionId: z.string().uuid(),
    imageUrl: z.string().url(), alt: z.string().min(1).max(500),
    afterText: z.string().max(500).optional(),
    expectedRevision: z.number().int().positive(),
  },
}, async args => {
  const book = await insertIllustration(args);
  return { content: [{ type: 'text', text: JSON.stringify({ inserted: true, revision: book.revision, section: args.sectionId }, null, 2) }] };
});

server.registerTool('book.list_revisions', {
  title: 'List book revisions',
  description: 'List saved, reversible manuscript snapshots.',
  inputSchema: { bookId: z.string().uuid() },
}, async ({ bookId }) => ({ content: [{ type: 'text', text: JSON.stringify(await listRevisions(bookId), null, 2) }] }));

server.registerTool('book.restore_revision', {
  title: 'Restore manuscript revision',
  description: 'Restore a previous manuscript snapshot while preserving the current state as another revision.',
  inputSchema: { bookId: z.string().uuid(), revision: z.number().int().positive() },
}, async ({ bookId, revision }) => {
  const book = await restoreRevision(bookId, revision);
  return { content: [{ type: 'text', text: JSON.stringify({ restored: true, revision: book.revision, title: book.title }, null, 2) }] };
});

server.registerTool('book.export_markdown', {
  title: 'Export complete manuscript',
  description: 'Return the complete current manuscript as Markdown, including image references. Use this as a portable editable export; polished PDF, DOCX and EPUB are provided by Book Studio.',
  inputSchema: { bookId: z.string().uuid() },
}, async ({ bookId }) => {
  const output = await exportMarkdown(bookId);
  return { content: [{ type: 'text', text: output.content }], structuredContent: { filename: output.filename, format: 'markdown' } };
});

const transport = new StdioServerTransport();
await server.connect(transport);
