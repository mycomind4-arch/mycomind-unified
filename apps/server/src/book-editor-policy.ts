import { resolve } from 'node:path';

export const BOOK_EDITOR_READ_ONLY_TOOLS = new Set([
  'book.list',
  'book.get_outline',
  'book.read_section',
  'book.list_revisions',
  'book.export_djbook',
  'book.export_markdown',
]);

export const BOOK_EDITOR_PROJECT_TOOLS = new Set([
  ...BOOK_EDITOR_READ_ONLY_TOOLS,
  'book.import_chat_pdf',
  'book.open_pdf',
  'book.apply_section_edit',
  'book.add_section',
  'book.remove_section',
  'book.reorder_section',
  'book.update_metadata',
  'book.insert_illustration',
  'book.restore_revision',
]);

export function isBookEditorReadOnlyTool(name: string): boolean {
  return BOOK_EDITOR_READ_ONLY_TOOLS.has(name);
}

export function isBookEditorProjectTool(name: string): boolean {
  return BOOK_EDITOR_PROJECT_TOOLS.has(name);
}

export function canExposePluginToProject(pluginId: string, projectId: string | undefined, granted: boolean): boolean {
  return pluginId !== 'book-editor' || Boolean(projectId && granted);
}

export function bookEditorProjectStoragePath(homeDir: string, projectId: string): string {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(projectId)) throw new Error('Invalid MycoMind project ID.');
  return resolve(homeDir, 'project-books', projectId);
}
