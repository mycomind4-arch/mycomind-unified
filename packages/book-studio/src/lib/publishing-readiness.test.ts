import { describe, expect, it } from 'vitest';
import type { Book } from '../types';
import { buildPublishingReadinessReport } from './publishing-readiness';

function makeBook(overrides: Partial<Book> = {}): Book {
  const now = '2026-12-13T00:00:00.000Z';
  return {
    id: 'book-1',
    title: 'A Finished Book',
    author: 'A. Author',
    template: 'reedsy',
    sections: [
      { id: 'title', type: 'frontmatter', title: 'Title Page', content: 'Title', order: 0, notes: [] },
      { id: 'copyright', type: 'frontmatter', title: 'Copyright', content: 'Copyright ©', order: 1, notes: [] },
      { id: 'chapter-1', type: 'chapter', title: 'Chapter 1', content: JSON.stringify({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'A manuscript with some real words.' }] }] }), order: 2, notes: [] },
      { id: 'back', type: 'backmatter', title: 'About the Author', content: 'Author biography', order: 3, notes: [] },
    ],
    coverImage: null,
    paragraphIndent: true,
    chapterNumbers: true,
    dailyGoal: 1000,
    wordCountGoal: 80000,
    goalHistory: [],
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe('BookForge publishing readiness baseline', () => {
  it('recognizes basic manuscript, identity, and front-matter completeness', () => {
    const report = buildPublishingReadinessReport(makeBook());
    expect(report.wordCount).toBeGreaterThan(0);
    expect(report.checks.find((item) => item.id === 'identity')?.status).toBe('ready');
    expect(report.checks.find((item) => item.id === 'frontmatter')?.status).toBe('ready');
    expect(report.checks.find((item) => item.id === 'production')?.status).toBe('not-verified');
  });

  it('flags missing title, author, cover, and manuscript text without modifying the book', () => {
    const book = makeBook({ title: 'Untitled Book', author: '', coverImage: null, sections: [] });
    const before = JSON.stringify(book);
    const report = buildPublishingReadinessReport(book);
    expect(report.checks.find((item) => item.id === 'identity')?.status).toBe('review');
    expect(report.checks.find((item) => item.id === 'manuscript')?.status).toBe('review');
    expect(report.checks.find((item) => item.id === 'cover')?.status).toBe('review');
    expect(JSON.stringify(book)).toBe(before);
  });

  it('does not claim that an attached cover passed production checks', () => {
    const report = buildPublishingReadinessReport(makeBook({ coverImage: 'data:image/png;base64,AA==' }));
    expect(report.checks.find((item) => item.id === 'cover')?.status).toBe('not-verified');
  });

  it('flags possible placeholders for author review', () => {
    const book = makeBook({
      sections: [{ id: 'chapter', type: 'chapter', title: 'Chapter 1', content: 'TODO: add final text', order: 0, notes: [] }],
    });
    expect(buildPublishingReadinessReport(book).checks.find((item) => item.id === 'placeholders')?.status).toBe('review');
  });
});
