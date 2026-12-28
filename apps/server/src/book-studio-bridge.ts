import type { Book } from '../../../packages/book-studio/src/types';
import { sqlite } from './db';

type BookRow = { id: string; title: string; author: string; updated_at: string; payload_json: string };

sqlite.exec(`
  CREATE TABLE IF NOT EXISTS book_studio_books (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    author TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    payload_json TEXT NOT NULL,
    synced_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_book_studio_books_updated ON book_studio_books(updated_at DESC);
`);

function isBook(value: unknown): value is Book {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const book = value as Record<string, unknown>;
  return typeof book.id === 'string' && /^[a-zA-Z0-9_-]{4,160}$/.test(book.id)
    && typeof book.title === 'string' && typeof book.author === 'string'
    && Array.isArray(book.sections) && typeof book.updatedAt === 'string'
    && book.sections.every(section => !!section && typeof section === 'object'
      && typeof (section as Record<string, unknown>).id === 'string'
      && typeof (section as Record<string, unknown>).title === 'string'
      && typeof (section as Record<string, unknown>).content === 'string');
}

function parseRow(row: BookRow): Book {
  return JSON.parse(row.payload_json) as Book;
}

export function listBookStudioBooks(): Book[] {
  const rows = sqlite.prepare('SELECT id,title,author,updated_at,payload_json FROM book_studio_books ORDER BY title COLLATE NOCASE').all() as BookRow[];
  return rows.map(parseRow);
}

export function getBookStudioBook(id: string): Book | undefined {
  const row = sqlite.prepare('SELECT id,title,author,updated_at,payload_json FROM book_studio_books WHERE id=?').get(id) as BookRow | undefined;
  return row ? parseRow(row) : undefined;
}

/** Browser-to-server mirror only. The agent reads this mirror and creates separate drafts; it never overwrites IndexedDB originals. */
export function syncBookStudioBooks(input: unknown, deletedInput: unknown = []): { synced: number; deleted: number; total: number } {
  if (!Array.isArray(input) || input.length > 300) throw new Error('Book sync requires an array of no more than 300 books.');
  if (!Array.isArray(deletedInput) || deletedInput.length > 300) throw new Error('Book sync deletion list is invalid.');
  const deletedIds = deletedInput.map(id => {
    if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{4,160}$/.test(id)) throw new Error('Book sync contains an invalid deletion ID.');
    return id;
  });
  const prepared = sqlite.prepare(`
    INSERT INTO book_studio_books (id,title,author,updated_at,payload_json,synced_at)
    VALUES (@id,@title,@author,@updatedAt,@payload,@syncedAt)
    ON CONFLICT(id) DO UPDATE SET
      title=excluded.title, author=excluded.author, updated_at=excluded.updated_at,
      payload_json=excluded.payload_json, synced_at=excluded.synced_at
    WHERE excluded.updated_at >= book_studio_books.updated_at
  `);
  const transaction = sqlite.transaction((books: unknown[]) => {
    let synced = 0;
    let totalBytes = 0;
    for (const candidate of books) {
      if (!isBook(candidate)) throw new Error('A synced book is missing required identity or section fields.');
      const payload = JSON.stringify(candidate);
      const bytes = Buffer.byteLength(payload, 'utf8');
      if (bytes > 30 * 1024 * 1024) throw new Error('A book exceeds the 30 MB local sync limit.');
      totalBytes += bytes;
      if (totalBytes > 120 * 1024 * 1024) throw new Error('The library exceeds the 120 MB local sync limit.');
      prepared.run({
        id: candidate.id, title: candidate.title.slice(0, 500), author: candidate.author.slice(0, 300),
        updatedAt: candidate.updatedAt, payload, syncedAt: new Date().toISOString()
      });
      synced += 1;
    }
    const remove = sqlite.prepare('DELETE FROM book_studio_books WHERE id=?');
    let deleted = 0;
    for (const id of deletedIds) deleted += remove.run(id).changes;
    return { synced, deleted };
  });
  const result = transaction(input);
  return { ...result, total: Number((sqlite.prepare('SELECT COUNT(*) AS count FROM book_studio_books').get() as { count: number }).count) };
}

function extractText(value: unknown): string {
  if (!value || typeof value !== 'object') return '';
  const node = value as Record<string, unknown>;
  if (node.type === 'text' && typeof node.text === 'string') return node.text;
  if (node.__type === 'epigraph') return [node.quote, node.attribution].filter(item => typeof item === 'string').join(' ');
  return Array.isArray(node.content) ? node.content.map(extractText).join(' ') : '';
}

function wordCount(book: Book): number {
  const text = book.sections.map(section => {
    try { return extractText(JSON.parse(section.content)); } catch { return section.content; }
  }).join(' ');
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

/** Compact catalogue context; full manuscripts are retrieved on demand through the local read API. */
export function buildBookStudioAgentContext(): string {
  const books = listBookStudioBooks();
  if (!books.length) return [
    'BOOK STUDIO LIBRARY: No Book Studio books have synced to the local agent bridge yet.',
    'Open Book Studio once and allow its local library sync to complete, or use manuscript files and exports in registered/approved workspaces.',
    'The server cannot inspect browser IndexedDB directly; never claim access to unsynced books.'
  ].join('\n');
  return [
    'BOOK STUDIO LIBRARY MIRROR',
    'The browser Book Studio library is mirrored to MyCoMind local SQLite for agent read access. This is a read-only source mirror; do not overwrite it.',
    'Retrieve the full catalogue with GET /api/book-studio/books and one manuscript with GET /api/book-studio/books/{id}. The local API listens on the MyCoMind API port (PORT or MYCOMIND_API_PORT; default 4326).',
    'Prepare separate working copies and production artifacts in the active approved project workspace. Do not POST/PUT to the sync endpoint from the agent.',
    'CATALOGUE (' + books.length + ' books):',
    ...books.map(book => '- ' + book.title + ' — ' + (book.author || 'author not set') + ' | ' + wordCount(book).toLocaleString() + ' words | ' + book.sections.filter(section => section.type === 'chapter').length + ' chapters | id=' + book.id + ' | updated=' + book.updatedAt)
  ].join('\n');
}
