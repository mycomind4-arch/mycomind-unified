import { describe, expect, it } from 'vitest';
import { buildProductionPreflight } from './production-preflight';
import type { Book } from '../types';

const book: Book = {
  id: 'book-1', title: 'A Test Book', author: 'A. Writer', template: 'reedsy', sections: [
    { id: 'chapter-1', type: 'chapter', title: 'Chapter One', content: JSON.stringify({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'A short chapter.' }] }, { type: 'image', attrs: { src: 'https://example.com/image.jpg', alt: '' } }] }), order: 0, notes: [] },
  ], coverImage: null, paragraphIndent: true, dailyGoal: 500, wordCountGoal: 50000, goalHistory: [], createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('production preflight', () => {
  it('flags external images and missing alt text without claiming certification', () => {
    const report = buildProductionPreflight(book);
    expect(report.imageCount).toBe(1);
    expect(report.items.find((item) => item.id === 'images')?.severity).toBe('warning');
    expect(report.items.find((item) => item.id === 'epub')?.severity).toBe('warning');
    expect(report.disclaimer).toMatch(/not a professional certification/);
  });
  it('blocks images with missing sources while treating external images as warnings', () => {
    const sections = [{ ...book.sections[0], content: JSON.stringify({ type: 'doc', content: [{ type: 'image', attrs: { src: '', alt: 'Illustration' } }] }) }];
    const report = buildProductionPreflight({ ...book, sections });
    expect(report.items.find((item) => item.id === 'images')?.severity).toBe('blocker');
    expect(report.items.find((item) => item.id === 'images')?.detail).toMatch(/1 missing sources/);
  });
  it('blocks missing identity and empty manuscript content', () => {
    const report = buildProductionPreflight({ ...book, title: 'Untitled Book', author: '', sections: [] });
    expect(report.blockers).toBeGreaterThanOrEqual(2);
  });
});
