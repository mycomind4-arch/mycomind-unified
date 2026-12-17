import { describe, expect, it } from 'vitest';
import { isBookEditorReadOnlyTool } from './book-editor-policy';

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
