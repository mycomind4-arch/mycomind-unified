import { describe, expect, it } from 'vitest';
import { bookEditorProjectStoragePath, canExposePluginToProject, isBookEditorReadOnlyTool } from './book-editor-policy';

describe('Book Editor pilot capability policy', () => {
  it('allows only the reviewed read-only manuscript tools', () => {
    expect(isBookEditorReadOnlyTool('book.list')).toBe(true);
    expect(isBookEditorReadOnlyTool('book.get_outline')).toBe(true);
    expect(isBookEditorReadOnlyTool('book.read_section')).toBe(true);
    expect(isBookEditorReadOnlyTool('book.list_revisions')).toBe(true);
    expect(isBookEditorReadOnlyTool('book.export_djbook')).toBe(true);
    expect(isBookEditorReadOnlyTool('book.export_markdown')).toBe(true);
  });

  it('denies all manuscript mutations and unrecognized tools', () => {
    for (const name of [
      'book.import_chat_pdf', 'book.open_pdf', 'book.apply_section_edit',
      'book.add_section', 'book.remove_section', 'book.reorder_section',
      'book.update_metadata', 'book.insert_illustration', 'book.restore_revision',
      'unknown.tool',
    ]) expect(isBookEditorReadOnlyTool(name)).toBe(false);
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
