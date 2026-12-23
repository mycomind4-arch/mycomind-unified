import type { Book } from '../types';
import type { OcrLanguage, PdfImportProgress } from './pdf-import';
import { importFromFile } from '../utils/export/json';

export type BookImportOptions = {
  ocrLanguage?: OcrLanguage;
  onProgress?: (progress: PdfImportProgress) => void;
};

/** Route supported manuscript files through their format-specific parsers. */
export async function importBookFiles(files: File[], options: BookImportOptions = {}): Promise<Book[]> {
  if (!files.length) return [];
  const imported: Book[] = [];
  for (const file of files) {
    const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
    let result: Book | Book[];
    if (extension === 'epub') {
      const { importEpubFile } = await import('./epub-import');
      result = await importEpubFile(file);
    } else if (extension === 'pdf') {
      const { importPdfFile } = await import('./pdf-import');
      result = await importPdfFile(file, {
        language: options.ocrLanguage ?? 'eng',
        onProgress: options.onProgress,
      });
    } else if (extension === 'docx') {
      const { importDocxFile } = await import('./docx-import');
      result = await importDocxFile(file);
    } else if (['txt', 'md', 'markdown'].includes(extension)) {
      const { importManuscriptFile } = await import('./manuscript-import');
      result = await importManuscriptFile(file);
    } else if (['djbook', 'djlib', 'json'].includes(extension)) {
      result = await importFromFile(file);
    } else {
      throw new Error(
        'Unsupported book format: .' + (extension || 'unknown') +
        '. Supported formats: EPUB, PDF, DOCX, TXT, Markdown, .djbook and .djlib.',
      );
    }
    imported.push(...(Array.isArray(result) ? result : [result]));
  }
  if (!imported.length) throw new Error('No books were found in the selected files.');
  return imported;
}
