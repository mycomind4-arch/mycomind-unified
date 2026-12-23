import { describe, expect, it } from 'vitest';
import { importBookFiles } from './book-import';

function file(name: string, body: string): File {
  return new File([body], name, { type: 'application/octet-stream' });
}

const bookFixture = {
  id: 'fixture-book',
  title: 'Fixture Book',
  author: 'Test Author',
  template: 'reedsy',
  sections: [{
    id: 'fixture-section',
    type: 'chapter',
    title: 'Chapter One',
    content: JSON.stringify({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Fixture manuscript text.' }] }] }),
    order: 0,
    notes: [],
  }],
  coverImage: null,
  paragraphIndent: true,
  chapterNumbers: true,
  dailyGoal: 1000,
  wordCountGoal: 80000,
  goalHistory: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('book file import routing', () => {
  it('imports plain-text manuscripts', async () => {
    const [book] = await importBookFiles([file('sample.txt', 'Chapter 1: Start\nA complete paragraph from the manuscript.')]);
    expect(book.title).toBe('sample');
    expect(book.sections[0].title).toBe('Chapter 1: Start');
    expect(book.sections[0].content).toContain('A complete paragraph');
  });

  it('imports Markdown manuscripts and splits headings', async () => {
    const [book] = await importBookFiles([file('sample.md', '# Opening\nFirst chapter text.\n\n## Second\nSecond chapter text.')]);
    expect(book.sections.map(section => section.title)).toEqual(['Opening', 'Second']);
  });

  it('imports a single-book JSON backup', async () => {
    const [book] = await importBookFiles([file('sample.djbook', JSON.stringify(bookFixture))]);
    expect(book.title).toBe('Fixture Book');
    expect(book.sections[0].title).toBe('Chapter One');
  });

  it('imports every book in a library backup', async () => {
    const library = { version: 1, books: [bookFixture, { ...bookFixture, id: 'fixture-book-2', title: 'Second Book' }] };
    const books = await importBookFiles([file('library.djlib', JSON.stringify(library))]);
    expect(books.map(book => book.title)).toEqual(['Fixture Book', 'Second Book']);
  });

  it('rejects unsupported formats with a useful message', async () => {
    await expect(importBookFiles([file('sample.pages', 'not supported')]))
      .rejects.toThrow('Unsupported book format: .pages');
  });

  it('does not silently return an empty import', async () => {
    await expect(importBookFiles([file('empty.djlib', JSON.stringify({ version: 1, books: [] }))]))
      .rejects.toThrow('No books were found');
  });
});
