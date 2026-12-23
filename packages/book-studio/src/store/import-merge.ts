import type { Book } from '../types';

export type BookImportSummary = { added: number; skipped: number; conflicts: number };
export type BookImportMerge = { books: Book[]; addedBooks: Book[]; summary: BookImportSummary };

function newId(): string {
  return Math.random().toString(36).slice(2, 11) + Date.now().toString(36);
}

/** Compare manuscript content without treating IDs or save timestamps as content. */
function contentSignature(book: Book): string {
  return JSON.stringify({
    title: book.title,
    author: book.author,
    template: book.template,
    sections: book.sections.map(section => ({
      type: section.type,
      title: section.title,
      subtitle: section.subtitle,
      content: section.content,
      sourcePages: section.sourcePages,
      notes: (section.notes ?? []).map(note => ({ content: note.content, pinned: note.pinned, color: note.color })),
    })),
    coverImage: book.coverImage,
    paragraphIndent: book.paragraphIndent,
    chapterNumbers: book.chapterNumbers,
    dailyGoal: book.dailyGoal,
    wordCountGoal: book.wordCountGoal,
    goalHistory: book.goalHistory ?? [],
    bookBible: book.bookBible ? { ...book.bookBible, sectionSummaries: (book.bookBible.sectionSummaries ?? []).map(({ sectionTitle, summary }) => ({ sectionTitle, summary })) } : undefined,
    sourceDocument: book.sourceDocument ? { ...book.sourceDocument, importedAt: undefined } : undefined,
  });
}

/**
 * Merge imported manuscripts without ever replacing an existing book.
 * Identical content is skipped. A conflicting book ID is preserved as a new
 * book with fresh section IDs so revision-history keys cannot collide.
 */
export function mergeImportedBooks(existingBooks: Book[], incomingBooks: Book[]): BookImportMerge {
  const books = [...existingBooks];
  const addedBooks: Book[] = [];
  const summary: BookImportSummary = { added: 0, skipped: 0, conflicts: 0 };

  for (const candidate of incomingBooks) {
    const signature = contentSignature(candidate);
    if (books.some(existing => contentSignature(existing) === signature)) {
      summary.skipped += 1;
      continue;
    }

    const idConflict = books.some(existing => existing.id === candidate.id);
    const safeBook: Book = idConflict
      ? {
          ...candidate,
          id: newId(),
          sections: candidate.sections.map(section => ({ ...section, id: newId() })),
        }
      : candidate;

    if (idConflict) summary.conflicts += 1;
    books.push(safeBook);
    addedBooks.push(safeBook);
    summary.added += 1;
  }

  return { books, addedBooks, summary };
}
