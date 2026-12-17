import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, readdir, rename, stat, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, join, resolve } from 'node:path';

export type BookSection = {
  id: string;
  type: 'frontmatter' | 'chapter' | 'backmatter';
  title: string;
  content: string;
  order: number;
  notes: unknown[];
  sourcePages: number[];
};
export type BookRecord = {
  id: string;
  title: string;
  author: string;
  template: 'reedsy';
  sections: BookSection[];
  coverImage: string | null;
  paragraphIndent: boolean;
  chapterNumbers: boolean;
  dailyGoal: number;
  wordCountGoal: number;
  goalHistory: unknown[];
  sourceDocument: {
    filename: string;
    mimeType: 'application/pdf';
    sizeBytes: number;
    pageCount: number;
    sha256: string;
    extraction: 'selectable-text';
    importedAt: string;
  };
  revision: number;
  createdAt: string;
  updatedAt: string;
};

function booksRoot(): string { return resolve(process.env.MYCOMIND_BOOKS_DIR || join(homedir(), '.mycomind', 'books')); }
const MAX_PDF_BYTES = 50 * 1024 * 1024;
const chapterHeading = /^(chapter\s+(?:\d+|[ivxlcdm]+|one|two|three|four|five|six|seven|eight|nine|ten)\b.*|part\s+\w+.*|prologue|epilogue|introduction|foreword|preface|afterword|conclusion|appendix(?:\s+.*)?)$/i;

function wordCount(text: string): number {
  return text.match(/[\p{L}\p{N}’'-]+/gu)?.length ?? 0;
}
function docFromParagraphs(paragraphs: string[]) {
  return JSON.stringify({
    type: 'doc',
    content: paragraphs.map(text => ({
      type: 'paragraph',
      content: text ? [{ type: 'text', text }] : [],
    })),
  });
}
function sectionText(section: BookSection): string {
  try {
    const doc = JSON.parse(section.content) as { content?: Array<{ content?: Array<{ text?: string }> }> };
    return (doc.content ?? []).map(node => (node.content ?? []).map(item => item.text ?? '').join('')).join('\n\n');
  } catch { return section.content; }
}
function slugTitle(filename: string): string {
  return basename(filename, '.pdf').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim() || 'Imported manuscript';
}
function linesToParagraphs(lines: Array<{ text: string; y: number; fontSize: number }>): string[] {
  const paragraphs: string[] = [];
  let current = '';
  let previousY: number | undefined;
  let lastFont = 10;
  for (const line of lines) {
    const value = line.text.trim();
    if (!value) continue;
    const gap = previousY === undefined ? 0 : previousY - line.y;
    if (current && gap > Math.max(16, line.fontSize * 1.65)) {
      paragraphs.push(current.trim());
      current = '';
    }
    current += (current ? ' ' : '') + value;
    previousY = line.y;
    lastFont = line.fontSize;
  }
  if (current.trim()) paragraphs.push(current.trim());
  void lastFont;
  return paragraphs;
}

export async function parsePdf(buffer: Buffer, filename: string): Promise<BookRecord> {
  if (!filename.toLowerCase().endsWith('.pdf')) throw new Error('Please open a PDF file.');
  if (!buffer.length || buffer.length > MAX_PDF_BYTES) throw new Error('PDF must be non-empty and no larger than 50 MB.');
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
    disableFontFace: true,
  });
  const pdf = await loadingTask.promise;
  const pages: Array<{ page: number; paragraphs: string[] }> = [];
  try {
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const text = await page.getTextContent();
      const rawLines: Array<{ text: string; y: number; fontSize: number }> = [];
      for (const item of text.items) {
        if (!('str' in item) || !item.str.trim()) continue;
        const transform = item.transform;
        rawLines.push({
          text: item.str.replace(/\s+/g, ' '),
          y: transform[5],
          fontSize: Math.max(1, Math.hypot(transform[2], transform[3]) || item.height || 10),
        });
      }
      rawLines.sort((a, b) => b.y - a.y);
      const grouped: typeof rawLines = [];
      for (const item of rawLines) {
        const previous = grouped[grouped.length - 1];
        if (previous && Math.abs(previous.y - item.y) <= Math.max(2, item.fontSize * 0.35)) {
          previous.text += ' ' + item.text;
          previous.fontSize = Math.max(previous.fontSize, item.fontSize);
        } else grouped.push({ ...item });
      }
      pages.push({ page: pageNumber, paragraphs: linesToParagraphs(grouped) });
      page.cleanup();
    }
  } finally {
    await loadingTask.destroy();
  }

  const hasText = pages.some(page => page.paragraphs.some(paragraph => paragraph.trim().length > 0));
  if (!hasText) throw new Error('This PDF has no selectable text. It appears to be scanned; import it through Book Studio OCR first. The original PDF has not been changed.');

  const sections: BookSection[] = [];
  let current: BookSection | undefined;
  const makeSection = (title: string, type: BookSection['type'], page: number) => {
    const section: BookSection = {
      id: randomUUID(),
      type,
      title,
      content: docFromParagraphs([]),
      order: sections.length,
      notes: [],
      sourcePages: [page],
    };
    sections.push(section);
    return section;
  };

  for (const page of pages) {
    for (const paragraph of page.paragraphs) {
      const heading = paragraph.length <= 90 && chapterHeading.test(paragraph);
      if (heading) {
        current = makeSection(paragraph, 'chapter', page.page);
        continue;
      }
      if (!current) current = makeSection('Manuscript', 'chapter', page.page);
      if (!current.sourcePages.includes(page.page)) current.sourcePages.push(page.page);
      const parsed = JSON.parse(current.content) as { type: string; content: Array<{ type: string; content?: Array<{ type: string; text?: string }> }> };
      parsed.content.push({ type: 'paragraph', content: [{ type: 'text', text: paragraph }] });
      current.content = JSON.stringify(parsed);
    }
  }
  if (!sections.length) throw new Error('No readable manuscript text was found in this PDF.');
  const title = slugTitle(filename);
  const now = new Date().toISOString();
  return {
    id: randomUUID(),
    title,
    author: '',
    template: 'reedsy',
    sections,
    coverImage: null,
    paragraphIndent: true,
    chapterNumbers: true,
    dailyGoal: 1000,
    wordCountGoal: Math.max(1000, sections.reduce((sum, section) => sum + wordCount(sectionText(section)), 0)),
    goalHistory: [],
    sourceDocument: {
      filename: basename(filename),
      mimeType: 'application/pdf',
      sizeBytes: buffer.length,
      pageCount: pdf.numPages,
      sha256: createHash('sha256').update(buffer).digest('hex'),
      extraction: 'selectable-text',
      importedAt: now,
    },
    revision: 1,
    createdAt: now,
    updatedAt: now,
  };
}

function bookDir(id: string): string {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error('Invalid book ID.');
  return join(booksRoot(), id);
}
async function atomicJson(path: string, value: unknown) {
  const temp = path + '.' + randomUUID() + '.tmp';
  await writeFile(temp, JSON.stringify(value, null, 2), { mode: 0o600 });
  await rename(temp, path);
}
export async function saveBook(book: BookRecord, originalPdf?: Buffer): Promise<void> {
  const dir = bookDir(book.id);
  await mkdir(join(dir, 'revisions'), { recursive: true, mode: 0o700 });
  if (originalPdf) await writeFile(join(dir, 'original.pdf'), originalPdf, { mode: 0o600, flag: 'wx' });
  await atomicJson(join(dir, 'book.json'), book);
}
export async function loadBook(id: string): Promise<BookRecord> {
  return JSON.parse(await readFile(join(bookDir(id), 'book.json'), 'utf8')) as BookRecord;
}
export async function listBooks(): Promise<Array<{ id: string; title: string; revision: number; updatedAt: string }>> {
  const root = booksRoot();
  await mkdir(root, { recursive: true, mode: 0o700 });
  const result: Array<{ id: string; title: string; revision: number; updatedAt: string }> = [];
  for (const entry of await readdir(root, { withFileTypes: true })) {
    if (!entry.isDirectory() || !/^[0-9a-f-]{36}$/i.test(entry.name)) continue;
    try {
      const book = await loadBook(entry.name);
      result.push({ id: book.id, title: book.title, revision: book.revision, updatedAt: book.updatedAt });
    } catch { /* Ignore incomplete imports and unrelated files. */ }
  }
  return result.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}
export async function createRevision(book: BookRecord, summary: string): Promise<void> {
  const dir = bookDir(book.id);
  const revisionPath = join(dir, 'revisions', String(book.revision).padStart(6, '0') + '.json');
  await atomicJson(revisionPath, { summary, savedAt: new Date().toISOString(), book });
}
export async function listRevisions(id: string): Promise<Array<{ revision: number; summary: string; savedAt: string }>> {
  const dir = join(bookDir(id), 'revisions');
  await mkdir(dir, { recursive: true, mode: 0o700 });
  const entries = (await readdir(dir)).filter(name => /^\d{6}\.json$/.test(name)).sort().reverse();
  const results = [];
  for (const name of entries) {
    const data = JSON.parse(await readFile(join(dir, name), 'utf8')) as { summary: string; savedAt: string };
    results.push({ revision: Number(name.slice(0, 6)), summary: data.summary, savedAt: data.savedAt });
  }
  return results;
}
export async function restoreRevision(id: string, revision: number): Promise<BookRecord> {
  const dir = bookDir(id);
  const snapshotPath = join(dir, 'revisions', String(revision).padStart(6, '0') + '.json');
  const snapshot = JSON.parse(await readFile(snapshotPath, 'utf8')) as { book: BookRecord; summary: string };
  const current = await loadBook(id);
  await createRevision(current, 'Before restoring revision ' + revision);
  const restored = { ...snapshot.book, revision: current.revision + 1, updatedAt: new Date().toISOString() };
  await atomicJson(join(dir, 'book.json'), restored);
  return restored;
}
export async function applySectionEdit(input: {
  bookId: string;
  sectionId: string;
  content: string;
  summary: string;
  expectedRevision: number;
}): Promise<BookRecord> {
  const book = await loadBook(input.bookId);
  if (book.revision !== input.expectedRevision) throw new Error('Revision conflict: this book changed since it was read. Read the latest section and retry.');
  if (!input.content.trim()) throw new Error('Section content cannot be empty. Use the remove-section tool to remove it.');
  if (input.content.length > 2_000_000) throw new Error('Section content exceeds the 2 MB safety limit.');
  let parsed: { type?: string; content?: unknown[] };
  try { parsed = JSON.parse(input.content); } catch { throw new Error('Section content must be valid Tiptap JSON.'); }
  if (parsed.type !== 'doc' || !Array.isArray(parsed.content)) throw new Error('Section content must be a Tiptap document.');
  const index = book.sections.findIndex(section => section.id === input.sectionId);
  if (index < 0) throw new Error('Section not found.');
  await createRevision(book, input.summary || 'Edited ' + book.sections[index].title);
  book.sections[index] = { ...book.sections[index], content: input.content };
  book.revision += 1;
  book.updatedAt = new Date().toISOString();
  await atomicJson(join(bookDir(book.id), 'book.json'), book);
  return book;
}
export async function removeSection(bookId: string, sectionId: string, expectedRevision: number): Promise<BookRecord> {
  const book = await loadBook(bookId);
  if (book.revision !== expectedRevision) throw new Error('Revision conflict: read the latest outline before retrying.');
  if (book.sections.length <= 1) throw new Error('A book must retain at least one section.');
  const index = book.sections.findIndex(section => section.id === sectionId);
  if (index < 0) throw new Error('Section not found.');
  await createRevision(book, 'Before removing section ' + book.sections[index].title);
  book.sections.splice(index, 1);
  book.sections.forEach((section, order) => { section.order = order; });
  book.revision += 1;
  book.updatedAt = new Date().toISOString();
  await atomicJson(join(bookDir(bookId), 'book.json'), book);
  return book;
}
export async function insertIllustration(input: {
  bookId: string; sectionId: string; imageUrl: string; alt: string; afterText?: string; expectedRevision: number;
}): Promise<BookRecord> {
  const url = new URL(input.imageUrl);
  if (url.protocol !== 'https:') throw new Error('Illustration URLs must use HTTPS.');
  if (!input.alt.trim()) throw new Error('Provide descriptive alt text for the illustration.');
  const book = await loadBook(input.bookId);
  if (book.revision !== input.expectedRevision) throw new Error('Revision conflict: read the latest section before retrying.');
  const section = book.sections.find(item => item.id === input.sectionId);
  if (!section) throw new Error('Section not found.');
  let doc: { type: string; content: Array<Record<string, unknown>> };
  try { doc = JSON.parse(section.content); } catch { throw new Error('Section content is not valid Book Studio JSON.'); }
  if (!Array.isArray(doc.content)) throw new Error('Section has no editable document content.');
  let insertAt = doc.content.length;
  if (input.afterText?.trim()) {
    const anchor = input.afterText.toLowerCase();
    const index = doc.content.findIndex(node => JSON.stringify(node).toLowerCase().includes(anchor));
    if (index < 0) throw new Error('The requested illustration anchor was not found. Read the section and provide a shorter exact anchor.');
    insertAt = index + 1;
  }
  await createRevision(book, 'Before inserting illustration in ' + section.title);
  doc.content.splice(insertAt, 0, { type: 'image', attrs: { src: input.imageUrl, alt: input.alt, title: input.alt } });
  section.content = JSON.stringify(doc);
  book.revision += 1;
  book.updatedAt = new Date().toISOString();
  await atomicJson(join(bookDir(input.bookId), 'book.json'), book);
  return book;
}

export async function addSection(input: {
  bookId: string; title: string; type: BookSection['type']; content: string; expectedRevision: number;
}): Promise<BookRecord> {
  if (!input.title.trim() || input.title.length > 180) throw new Error('Section title must be 1–180 characters.');
  if (input.content.length > 2_000_000) throw new Error('Section content exceeds the 2 MB safety limit.');
  let parsed: { type?: string; content?: unknown[] };
  try { parsed = JSON.parse(input.content); } catch { throw new Error('Section content must be valid Tiptap JSON.'); }
  if (parsed.type !== 'doc' || !Array.isArray(parsed.content)) throw new Error('Section content must be a Tiptap document.');  
  const book = await loadBook(input.bookId);
  if (book.revision !== input.expectedRevision) throw new Error('Revision conflict: read the latest outline before retrying.');
  await createRevision(book, 'Before adding section ' + input.title);
  book.sections.push({
    id: randomUUID(), type: input.type, title: input.title.trim(), content: input.content,
    order: book.sections.length, notes: [], sourcePages: [],
  });
  book.revision += 1;
  book.updatedAt = new Date().toISOString();
  await atomicJson(join(bookDir(input.bookId), 'book.json'), book);
  return book;
}
export async function reorderSection(input: {
  bookId: string; sectionId: string; newOrder: number; expectedRevision: number;
}): Promise<BookRecord> {
  const book = await loadBook(input.bookId);
  if (book.revision !== input.expectedRevision) throw new Error('Revision conflict: read the latest outline before retrying.');
  const from = book.sections.findIndex(section => section.id === input.sectionId);
  if (from < 0) throw new Error('Section not found.');
  const to = Math.max(0, Math.min(book.sections.length - 1, Math.floor(input.newOrder)));
  await createRevision(book, 'Before reordering ' + book.sections[from].title);
  const [section] = book.sections.splice(from, 1);
  book.sections.splice(to, 0, section);
  book.sections.forEach((item, order) => { item.order = order; });
  book.revision += 1;
  book.updatedAt = new Date().toISOString();
  await atomicJson(join(bookDir(input.bookId), 'book.json'), book);
  return book;
}
export async function updateBookMetadata(input: {
  bookId: string; title?: string; author?: string; expectedRevision: number;
}): Promise<BookRecord> {
  const book = await loadBook(input.bookId);
  if (book.revision !== input.expectedRevision) throw new Error('Revision conflict: read the latest outline before retrying.');
  if (input.title !== undefined && (!input.title.trim() || input.title.length > 180)) throw new Error('Book title must be 1–180 characters.');
  if (input.author !== undefined && input.author.length > 180) throw new Error('Author must be no longer than 180 characters.');
  await createRevision(book, 'Before updating book metadata');
  if (input.title !== undefined) book.title = input.title.trim();
  if (input.author !== undefined) book.author = input.author.trim();
  book.revision += 1;
  book.updatedAt = new Date().toISOString();
  await atomicJson(join(bookDir(input.bookId), 'book.json'), book);
  return book;
}

/**
 * Export the current manuscript in the native Book Studio .djbook format.
 * The editor's revision counter is intentionally omitted; Book Studio owns
 * its own browser-local revision history after import.
 */
export async function exportBookStudio(bookId: string): Promise<{ filename: string; content: string }> {
  const book = await loadBook(bookId);
  const compatibleBook = {
    id: book.id,
    title: book.title,
    author: book.author,
    template: book.template,
    sections: book.sections.map(section => ({
      id: section.id,
      type: section.type,
      title: section.title,
      content: section.content,
      order: section.order,
      notes: section.notes,
      sourcePages: section.sourcePages,
    })),
    coverImage: book.coverImage,
    paragraphIndent: book.paragraphIndent,
    chapterNumbers: book.chapterNumbers,
    dailyGoal: book.dailyGoal,
    wordCountGoal: book.wordCountGoal,
    goalHistory: book.goalHistory,
    sourceDocument: {
      ...book.sourceDocument,
      extraction: 'selectable-text' as const,
    },
    createdAt: book.createdAt,
    updatedAt: book.updatedAt,
  };
  const safeName = book.title.replace(/[^a-z0-9-_]+/gi, '-').replace(/^-|-$/g, '') || 'manuscript';
  return { filename: safeName + '.djbook', content: JSON.stringify(compatibleBook, null, 2) };
}

export async function exportMarkdown(bookId: string): Promise<{ filename: string; content: string }> {
  const book = await loadBook(bookId);
  const lines = ['# ' + book.title, book.author ? '\n' + book.author : '', ''];
  for (const section of book.sections) {
    lines.push(section.type === 'chapter' ? '\n## ' + section.title + '\n' : '\n# ' + section.title + '\n');
    try {
      const doc = JSON.parse(section.content) as { content?: Array<{ type?: string; attrs?: { src?: string; alt?: string }; content?: Array<{ text?: string }> }> };
      for (const node of doc.content ?? []) {
        if (node.type === 'image' && node.attrs?.src) lines.push('![' + (node.attrs.alt ?? '') + '](' + node.attrs.src + ')\n');
        else {
          const text = (node.content ?? []).map(item => item.text ?? '').join('');
          if (text) lines.push(text + '\n');
        }
      }
    } catch { lines.push(section.content + '\n'); }
  }
  return { filename: book.title.replace(/[^a-z0-9-_]+/gi, '-').replace(/^-|-$/g, '') + '.md', content: lines.join('\n') };
}
export function countWords(book: BookRecord): number {
  return book.sections.reduce((sum, section) => sum + wordCount(sectionText(section)), 0);
}
