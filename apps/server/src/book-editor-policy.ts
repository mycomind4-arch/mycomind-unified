const BOOK_EDITOR_READ_ONLY_TOOLS = new Set([
  'book.list',
  'book.get_outline',
  'book.read_section',
  'book.list_revisions',
  'book.export_djbook',
  'book.export_markdown',
]);

/** The Book Editor pilot exposes manuscript inspection/export tools only. */
export function isBookEditorReadOnlyTool(name: string): boolean {
  return BOOK_EDITOR_READ_ONLY_TOOLS.has(name);
}

/** Keep the Book Editor isolated to its explicitly granted project. */
export function canExposePluginToProject(
  pluginId: string,
  projectId: string | undefined,
  explicitlyGranted: boolean,
): boolean {
  if (pluginId !== 'book-editor') return true;
  return projectId === 'book-studio' && explicitlyGranted;
}
