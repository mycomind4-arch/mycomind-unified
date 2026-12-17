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
