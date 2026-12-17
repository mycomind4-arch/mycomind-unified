import { resolve } from 'node:path';

export const BOOK_EDITOR_READ_ONLY_TOOLS = new Set([
  'book.list',
  'book.get_outline',
  'book.read_section',
  'book.list_revisions',
  'book.export_djbook',
  'book.export_markdown',
]);

export function isBookEditorReadOnlyTool(name: string): boolean {
  return BOOK_EDITOR_READ_ONLY_TOOLS.has(name);
}

export function canExposePluginToProject(pluginId: string, projectId: string | undefined, granted: boolean): boolean {
  return pluginId !== 'book-editor' || Boolean(projectId && granted);
}

export function bookEditorProjectStoragePath(homeDir: string, projectId: string): string {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(projectId)) throw new Error('Invalid MycoMind project ID.');
  return resolve(homeDir, 'project-books', projectId);
}
