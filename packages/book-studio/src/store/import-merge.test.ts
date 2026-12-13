import { describe, expect, it } from 'vitest';
import type { Book } from '../types';
import { mergeImportedBooks } from './import-merge';

function makeBook(id: string, content: string, title = 'Test manuscript'): Book {
  const now = '2026-12-12T12:00:00.000Z';
  return {
    id,
    title,
    author: 'Test Author',
    template: 'reedsy',
    sections: [{
      id: 'section-' + id,
      type: 'chapter',
      title: 'Chapter 1',
      content,
      order: 0,
      notes: [],
    }],
    coverImage: null,
    paragraphIndent: true,
    chapterNumbers: true,
    dailyGoal: 1000,
    wordCountGoal: 80000,
    goalHistory: [],
    createdAt: now,
    updatedAt: now,
  };
}

describe('safe manuscript library imports', () => {
  it('adds a new manuscript without changing the original list', () => {
    const original = makeBook('original', 'Existing chapter');
    const incoming = makeBook('incoming', 'New chapter');
    const result = mergeImportedBooks([original], [incoming]);
    expect(result.summary).toEqual({ added: 1, skipped: 0, conflicts: 0 });
    expect(result.books).toHaveLength(2);
    expect(result.books[0]).toBe(original);
    expect(result.addedBooks[0]).toBe(incoming);
  });

  it('skips identical manuscript content even when the imported ID differs', () => {
    const original = makeBook('original', 'Same chapter');
    const imported = { ...makeBook('different-id', 'Same chapter'), updatedAt: '2026-12-13T12:00:00.000Z' };
    const result = mergeImportedBooks([original], [imported]);
    expect(result.summary).toEqual({ added: 0, skipped: 1, conflicts: 0 });
    expect(result.books).toEqual([original]);
  });

  it('keeps conflicting IDs as separate books with fresh section IDs', () => {
    const original = makeBook('same-id', 'Original text');
    const imported = makeBook('same-id', 'Imported text');
    const result = mergeImportedBooks([original], [imported]);
    expect(result.summary).toEqual({ added: 1, skipped: 0, conflicts: 1 });
    expect(result.books[0]).toBe(original);
    expect(result.books[0].sections[0].content).toBe('Original text');
    expect(result.books[1].id).not.toBe(original.id);
    expect(result.books[1].sections[0].id).not.toBe(original.sections[0].id);
    expect(result.books[1].sections[0].content).toBe('Imported text');
  });

  it('handles repeated IDs inside one incoming batch without overwriting earlier imports', () => {
    const first = makeBook('batch-id', 'First version');
    const second = makeBook('batch-id', 'Second version');
    const result = mergeImportedBooks([], [first, second]);
    expect(result.summary).toEqual({ added: 2, skipped: 0, conflicts: 1 });
    expect(result.books[0]).toBe(first);
    expect(result.books[1].id).not.toBe(first.id);
  });
});
