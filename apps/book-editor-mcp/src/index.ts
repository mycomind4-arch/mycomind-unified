import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { readFile, stat } from 'node:fs/promises';
import {
  addSection, applySectionEdit, countWords, exportBookStudio, exportMarkdown, insertIllustration, listBooks,
  listRevisions, loadBook, parsePdf, removeSection, reorderSection, restoreRevision, saveBook, updateBookMetadata,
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
<p>Attach a PDF to this ChatGPT conversation and ask ChatGPT to import it, or open the PDF in ChatGPT Desktop. The editor preserves the original and stores reversible revisions locally.</p>
<div class="step"><b>1. Import</b><br>Ask: <code>Import this PDF into Book Studio.</code> (ChatGPT web and Desktop supported)</div>
<div class="step"><b>2. Edit</b><br>Ask for chapter rewrites, deletions, restructuring, expansion or illustration placement.</div>
<div class="step"><b>3. Publish</b><br>Export a native <code>.djbook</code> file and import it into MycoMind Book Studio → Library for print-ready PDF or EPUB export. Markdown is also available.</div>
</main></body></html>`;

server.registerResource(
  'book-editor-pdf-viewer',
  'ui://book-editor/pdf-viewer',
  { title: 'MycoMind Book Editor', description: 'PDF manuscript editing workspace', mimeType: 'text/html;profile=mcp-app' },
  async uri => ({ contents: [{ uri: uri.href, mimeType: 'text/html;profile=mcp-app', text: FILE_VIEWER }] }),
);

const fileSchema = {
  file: z.object({
    name: z.string().min(1),
    resourceUri: z.string().min(1),
  }),
};

const chatFileSchema = {
  file: z.object({
    download_url: z.string().url(),
    file_id: z.string().min(1),
    mime_type: z.string().optional(),
    file_name: z.string().optional(),
  }),
};

server.registerTool('book.import_chat_pdf', {
  title: 'Import PDF attached to chat',
  description: 'Import a PDF attached to the current ChatGPT conversation into MycoMind Book Studio. ChatGPT supplies a temporary file download URL and file ID. Extracts selectable text, identifies chapters, records source page numbers and stores an untouched original plus a revisioned editable manuscript.',
  inputSchema: chatFileSchema,
  outputSchema: z.object({ imported: z.boolean(), bookId: z.string(), title: z.string(), pageCount: z.number(), chapterCount: z.number(), wordCount: z.number(), revision: z.number() }),
  _meta: {
    'openai/fileParams': ['file'],
    ui: { resourceUri: 'ui://book-editor/pdf-viewer' },
  },
}, async ({ file }) => {
  const url = new URL(file.download_url);
  const allowedHosts = (process.env.MYCOMIND_ALLOWED_FILE_HOSTS || 'files.oaiusercontent.com').split(',').map(value => value.trim().toLowerCase()).filter(Boolean);
  if (url.protocol !== 'https:' || !allowedHosts.some(host => url.hostname.toLowerCase() === host || url.hostname.toLowerCase().endsWith('.' + host))) {
    throw new Error('The ChatGPT file URL host is not on the configured allowlist. Configure MYCOMIND_ALLOWED_FILE_HOSTS with the official ChatGPT file-download host.');
  }
  const filename = file.file_name || 'uploaded-book.pdf';
  if (!filename.toLowerCase().endsWith('.pdf')) throw new Error('Please attach a PDF book.');
  if (file.mime_type && file.mime_type !== 'application/pdf' && file.mime_type !== 'application/octet-stream') {
    throw new Error('The uploaded file is not identified as a PDF.');
  }
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error('ChatGPT file download failed with HTTP ' + response.status + '.');
  const maxBytes = 50 * 1024 * 1024;
  const declaredLength = Number(response.headers.get('content-length') || 0);
  if (declaredLength > maxBytes) throw new Error('PDF must be no larger than 50 MB.');
  const reader = response.body?.getReader();
  if (!reader) throw new Error('The PDF download did not include a readable response body.');
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => {});
        throw new Error('PDF must be no larger than 50 MB.');
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  if (!totalBytes) throw new Error('PDF must be a non-empty file no larger than 50 MB.');
  const bytes = Buffer.concat(chunks.map(chunk => Buffer.from(chunk)), totalBytes);
  const book = await parsePdf(bytes, filename);
  await saveBook(book, bytes);
  return {
    content: [{ type: 'text', text: JSON.stringify({
      imported: true, bookId: book.id, title: book.title, pageCount: book.sourceDocument.pageCount,
      chapterCount: book.sections.length, wordCount: countWords(book), revision: book.revision,
      sections: book.sections.map(section => ({ id: section.id, title: section.title, type: section.type, sourcePages: section.sourcePages })),
      next: 'Use book.get_outline and book.read_section to inspect and edit the manuscript. The original PDF is preserved unchanged.',
    }, null, 2) }],
    structuredContent: {
      imported: true, bookId: book.id, title: book.title, pageCount: book.sourceDocument.pageCount,
      chapterCount: book.sections.length, wordCount: countWords(book), revision: book.revision,
    },
  };
});

server.registerTool('book.open_pdf', {
  title: 'Import PDF book',
  description: 'Import the PDF currently open in ChatGPT Desktop into MycoMind Book Studio. Extracts selectable text, identifies chapter headings, records source page numbers and stores an untouched original plus a revisioned editable manuscript. For scanned/image-only PDFs, use Book Studio OCR first.',
  inputSchema: fileSchema,
  outputSchema: z.object({ imported: z.boolean(), bookId: z.string(), title: z.string(), pageCount: z.number(), chapterCount: z.number(), wordCount: z.number(), revision: z.number() }),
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

server.registerTool('book.add_section', {
  title: 'Add manuscript section',
  description: 'Add a new chapter or front/back matter section using complete Tiptap JSON. Creates a reversible snapshot and requires the latest expectedRevision.',
  inputSchema: {
    bookId: z.string().uuid(), title: z.string().min(1).max(180),
    type: z.enum(['frontmatter', 'chapter', 'backmatter']),
    content: z.string().min(2).max(2_000_000),
    expectedRevision: z.number().int().positive(),
  },
}, async args => {
  const book = await addSection(args);
  const section = book.sections[book.sections.length - 1];
  return { content: [{ type: 'text', text: JSON.stringify({ added: true, sectionId: section.id, title: section.title, revision: book.revision }, null, 2) }] };
});

server.registerTool('book.reorder_section', {
  title: 'Reorder manuscript section',
  description: 'Move a chapter or section to a new zero-based position in the book. Creates a reversible snapshot and requires the latest expectedRevision.',
  inputSchema: {
    bookId: z.string().uuid(), sectionId: z.string().uuid(),
    newOrder: z.number().int().nonnegative(), expectedRevision: z.number().int().positive(),
  },
}, async args => {
  const book = await reorderSection(args);
  return { content: [{ type: 'text', text: JSON.stringify({ reordered: true, revision: book.revision, outline: book.sections.map(section => ({ id: section.id, title: section.title, order: section.order })) }, null, 2) }] };
});

server.registerTool('book.update_metadata', {
  title: 'Update book title and author',
  description: 'Change manuscript title or author metadata. Creates a reversible snapshot and requires the latest expectedRevision.',
  inputSchema: {
    bookId: z.string().uuid(), title: z.string().min(1).max(180).optional(),
    author: z.string().max(180).optional(), expectedRevision: z.number().int().positive(),
  },
}, async args => {
  const book = await updateBookMetadata(args);
  return { content: [{ type: 'text', text: JSON.stringify({ updated: true, title: book.title, author: book.author, revision: book.revision }, null, 2) }] };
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

server.registerTool('book.export_djbook', {
  title: 'Export to Book Studio',
  description: 'Export the current manuscript as a native .djbook JSON file that can be imported directly into MycoMind Book Studio → Library. Includes book metadata, editable Tiptap sections, source page references and illustration nodes.',
  inputSchema: { bookId: z.string().uuid() },
}, async ({ bookId }) => {
  const output = await exportBookStudio(bookId);
  return { content: [{ type: 'text', text: JSON.stringify({ filename: output.filename, format: 'djbook', content: output.content }) }] };
});

server.registerTool('book.export_markdown', {
  title: 'Export complete manuscript',
  description: 'Return the complete current manuscript as Markdown, including image references. Use this as a portable editable export; polished PDF, DOCX and EPUB are provided by Book Studio.',
  inputSchema: { bookId: z.string().uuid() },
}, async ({ bookId }) => {
  const output = await exportMarkdown(bookId);
  return { content: [{ type: 'text', text: 'File: ' + output.filename + '\\n\\n' + output.content }] };
});

const transport = new StdioServerTransport();
await server.connect(transport);
