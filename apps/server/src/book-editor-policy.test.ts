import { describe, expect, it } from 'vitest';
import {
  BOOK_EDITOR_PROJECT_TOOLS,
  bookEditorProjectStoragePath,
  canExposePluginToProject,
  isBookEditorProjectTool,
  isBookEditorReadOnlyTool,
} from './book-editor-policy';

describe('Book Editor capability policy', () => {
  it('keeps the global plugin surface read-only', () => {
    for (const name of [
      'book.list', 'book.get_outline', 'book.read_section', 'book.list_revisions',
      'book.export_djbook', 'book.export_markdown',
    ]) expect(isBookEditorReadOnlyTool(name)).toBe(true);

    for (const name of [
      'book.import_chat_pdf', 'book.open_pdf', 'book.apply_section_edit',
      'book.add_section', 'book.remove_section', 'book.reorder_section',
      'book.update_metadata', 'book.insert_illustration', 'book.restore_revision',
      'unknown.tool',
    ]) expect(isBookEditorReadOnlyTool(name)).toBe(false);
  });

  it('allows the full reviewed tool set only through a project gateway', () => {
    expect(BOOK_EDITOR_PROJECT_TOOLS.has('book.import_chat_pdf')).toBe(true);
    expect(BOOK_EDITOR_PROJECT_TOOLS.has('book.apply_section_edit')).toBe(true);
    expect(BOOK_EDITOR_PROJECT_TOOLS.has('book.insert_illustration')).toBe(true);
    expect(isBookEditorProjectTool('book.restore_revision')).toBe(true);
    expect(isBookEditorProjectTool('unknown.tool')).toBe(false);
  });
});

describe('Book Editor project access policy', () => {
  it('denies access without a project or explicit grant', () => {
    expect(canExposePluginToProject('book-editor', undefined, true)).toBe(false);
    expect(canExposePluginToProject('book-editor', 'project-a', false)).toBe(false);
  });

  it('allows access only to the explicitly granted project', () => {
    expect(canExposePluginToProject('book-editor', 'book-studio', true)).toBe(true);
    expect(canExposePluginToProject('book-editor', 'mailapdf', false)).toBe(false);
  });

  it('leaves legacy integrations unchanged during the pilot', () => {
    expect(canExposePluginToProject('github', undefined, false)).toBe(true);
  });
});

describe('Book Editor project storage isolation', () => {
  it('assigns a distinct directory to each project', () => {
    expect(bookEditorProjectStoragePath('/home/test/.mycomind', 'project-a')).toBe('/home/test/.mycomind/project-books/project-a');
    expect(bookEditorProjectStoragePath('/home/test/.mycomind', 'project-b')).not.toBe(bookEditorProjectStoragePath('/home/test/.mycomind', 'project-a'));
  });

  it('rejects unsafe project identifiers before building a storage path', () => {
    expect(() => bookEditorProjectStoragePath('/home/test/.mycomind', '../shared')).toThrow('Invalid MycoMind project ID.');
  });
});
