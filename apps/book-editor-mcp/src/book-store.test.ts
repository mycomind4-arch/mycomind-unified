import { afterEach, describe, expect, it } from 'vitest';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

let temp = '';
async function setup() {
  temp = await mkdtemp(join(tmpdir(), 'mycomind-book-editor-'));
  process.env.MYCOMIND_BOOKS_DIR = temp;
}
afterEach(async () => { if (temp) await rm(temp, { recursive: true, force: true }); temp = ''; });

describe('MycoMind Book Editor store', () => {
  it('creates versioned snapshots and rejects stale edits', async () => {
    await setup();
    const store = await import('./book-store');
    const book = {
      id: 'a2c7d4b1-90f5-4a3b-8f5d-1e3a2c4b5d6e', title: 'Test Book', author: '',
      template: 'reedsy' as const,
      sections: [{ id: 'b2c7d4b1-90f5-4a3b-8f5d-1e3a2c4b5d6e', type: 'chapter' as const, title: 'Chapter 1',
        content: JSON.stringify({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Original chapter.' }] }] }),
        order: 0, notes: [], sourcePages: [1] }],
      coverImage: null, paragraphIndent: true, chapterNumbers: true, dailyGoal: 1000,
      wordCountGoal: 1000, goalHistory: [], revision: 1,
      sourceDocument: { filename: 'test.pdf', mimeType: 'application/pdf' as const, sizeBytes: 10, pageCount: 1, sha256: 'abc', extraction: 'selectable-text' as const, importedAt: new Date().toISOString() },
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    };
    await store.saveBook(book);
    await expect(store.applySectionEdit({ bookId: book.id, sectionId: book.sections[0].id, content: 'not-json', summary: 'Invalid edit', expectedRevision: 1 })).rejects.toThrow(/Tiptap JSON/);
    const updated = await store.applySectionEdit({
      bookId: book.id, sectionId: book.sections[0].id,
      content: JSON.stringify({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Revised chapter.' }] }] }),
      summary: 'Line edit', expectedRevision: 1,
    });
    expect(updated.revision).toBe(2);
    await expect(store.applySectionEdit({
      bookId: book.id, sectionId: book.sections[0].id, content: 'stale',
      summary: 'Stale edit', expectedRevision: 1,
    })).rejects.toThrow(/Revision conflict/);
    const revisions = await store.listRevisions(book.id);
    expect(revisions).toHaveLength(1);
    expect(revisions[0].revision).toBe(1);
    const restored = await store.restoreRevision(book.id, 1);
    expect(restored.revision).toBe(3);
    expect(await readFile(join(temp, book.id, 'book.json'), 'utf8')).toContain('Original chapter.');
  });

  it('inserts HTTPS illustration nodes at a text anchor and rejects non-HTTPS URLs', async () => {
    await setup();
    const store = await import('./book-store');
    const id = 'a2c7d4b1-90f5-4a3b-8f5d-1e3a2c4b5d6e';
    const sectionId = 'b2c7d4b1-90f5-4a3b-8f5d-1e3a2c4b5d6e';
    const book = {
      id, title: 'Test Book', author: '', template: 'reedsy' as const,
      sections: [{ id: sectionId, type: 'chapter' as const, title: 'Chapter 1',
        content: JSON.stringify({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'The old forest was silent.' }] }] }),
        order: 0, notes: [], sourcePages: [1] }],
      coverImage: null, paragraphIndent: true, chapterNumbers: true, dailyGoal: 1000,
      wordCountGoal: 1000, goalHistory: [], revision: 1,
      sourceDocument: { filename: 'test.pdf', mimeType: 'application/pdf' as const, sizeBytes: 10, pageCount: 1, sha256: 'abc', extraction: 'selectable-text' as const, importedAt: new Date().toISOString() },
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    };
    await store.saveBook(book);
    await expect(store.insertIllustration({ bookId: id, sectionId, imageUrl: 'http://example.com/image.png', alt: 'Forest', expectedRevision: 1 })).rejects.toThrow(/HTTPS/);
    const updated = await store.insertIllustration({ bookId: id, sectionId, imageUrl: 'https://example.com/image.png', alt: 'Old forest', afterText: 'old forest', expectedRevision: 1 });
    const doc = JSON.parse(updated.sections[0].content);
    expect(doc.content[1].type).toBe('image');
    expect(doc.content[1].attrs.alt).toBe('Old forest');
  });

  it('adds, reorders and updates book metadata with revision protection', async () => {
    await setup();
    const store = await import('./book-store');
    const id = 'a2c7d4b1-90f5-4a3b-8f5d-1e3a2c4b5d6e';
    const sectionId = 'b2c7d4b1-90f5-4a3b-8f5d-1e3a2c4b5d6e';
    const emptyDoc = JSON.stringify({ type: 'doc', content: [] });
    const book = {
      id, title: 'Test Book', author: '', template: 'reedsy' as const,
      sections: [{ id: sectionId, type: 'chapter' as const, title: 'Chapter 1', content: emptyDoc, order: 0, notes: [], sourcePages: [1] }],
      coverImage: null, paragraphIndent: true, chapterNumbers: true, dailyGoal: 1000,
      wordCountGoal: 1000, goalHistory: [], revision: 1,
      sourceDocument: { filename: 'test.pdf', mimeType: 'application/pdf' as const, sizeBytes: 10, pageCount: 1, sha256: 'abc', extraction: 'selectable-text' as const, importedAt: new Date().toISOString() },
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    };
    await store.saveBook(book);
    const added = await store.addSection({ bookId: id, title: 'New Chapter', type: 'chapter', content: emptyDoc, expectedRevision: 1 });
    expect(added.revision).toBe(2);
    expect(added.sections).toHaveLength(2);
    const newId = added.sections[1].id;
    const moved = await store.reorderSection({ bookId: id, sectionId: newId, newOrder: 0, expectedRevision: 2 });
    expect(moved.sections[0].id).toBe(newId);
    const renamed = await store.updateBookMetadata({ bookId: id, title: 'A Better Title', author: 'Author', expectedRevision: 3 });
    expect(renamed.title).toBe('A Better Title');
    expect(renamed.author).toBe('Author');
    expect(renamed.revision).toBe(4);
  });

  it('exports a Book Studio-compatible .djbook manuscript', async () => {
    await setup();
    const store = await import('./book-store');
    const id = 'a2c7d4b1-90f5-4a3b-8f5d-1e3a2c4b5d6e';
    const sectionId = 'b2c7d4b1-90f5-4a3b-8f5d-1e3a2c4b5d6e';
    const book = {
      id, title: 'Native Export Test', author: 'Test Author', template: 'reedsy' as const,
      sections: [{ id: sectionId, type: 'chapter' as const, title: 'Chapter 1',
        content: JSON.stringify({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Exported text.' }] }] }),
        order: 0, notes: [], sourcePages: [1, 2] }],
      coverImage: null, paragraphIndent: true, chapterNumbers: true, dailyGoal: 1000,
      wordCountGoal: 1000, goalHistory: [], revision: 4,
      sourceDocument: { filename: 'source.pdf', mimeType: 'application/pdf' as const, sizeBytes: 100, pageCount: 2, sha256: 'abc', extraction: 'selectable-text' as const, importedAt: new Date().toISOString() },
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    };
    await store.saveBook(book);
    const output = await store.exportBookStudio(id);
    const exported = JSON.parse(output.content);
    expect(output.filename).toBe('Native-Export-Test.djbook');
    expect(exported.title).toBe('Native Export Test');
    expect(exported.author).toBe('Test Author');
    expect(exported.sections[0].sourcePages).toEqual([1, 2]);
    expect(exported.sections[0].content).toContain('Exported text.');
    expect(exported.sourceDocument.extraction).toBe('selectable-text');
    expect(exported.revision).toBeUndefined();
  });

});
