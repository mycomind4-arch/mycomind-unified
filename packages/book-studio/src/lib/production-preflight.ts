import type { Book } from '../types';
import { analyzeManuscript } from './manuscript-analysis';

export type PreflightSeverity = 'blocker' | 'warning' | 'info';
export interface PreflightItem { id: string; severity: PreflightSeverity; title: string; detail: string; count?: number }
export interface ProductionPreflightReport {
  createdAt: string;
  bookTitle: string;
  wordCount: number;
  chapterCount: number;
  imageCount: number;
  blockers: number;
  warnings: number;
  items: PreflightItem[];
  disclaimer: string;
}

function collectImages(value: unknown, images: Array<{ src: string; alt: string }>): void {
  if (!value || typeof value !== 'object') return;
  const node = value as { type?: unknown; attrs?: Record<string, unknown>; content?: unknown[] };
  if (node.type === 'image') images.push({ src: typeof node.attrs?.src === 'string' ? node.attrs.src : '', alt: typeof node.attrs?.alt === 'string' ? node.attrs.alt : '' });
  if (Array.isArray(node.content)) node.content.forEach((child) => collectImages(child, images));
}

export function buildProductionPreflight(book: Book): ProductionPreflightReport {
  const items: PreflightItem[] = [];
  const analysis = analyzeManuscript(book);
  const chapters = book.sections.filter((section) => section.type === 'chapter');
  const images: Array<{ src: string; alt: string }> = [];
  const ids = new Set<string>();
  let duplicateIds = 0;
  let emptySections = 0;
  let placeholders = 0;
  let malformedDocs = 0;
  for (const section of book.sections) {
    if (ids.has(section.id)) duplicateIds += 1;
    ids.add(section.id);
    if (!section.content.trim()) emptySections += 1;
    try { collectImages(JSON.parse(section.content), images); }
    catch { if (section.content.trim().startsWith('{')) malformedDocs += 1; }
  }
  placeholders = analysis.diagnostics.filter((item) => item.category === 'placeholder').length;
  const externalImages = images.filter((image) => /^https?:\/\//i.test(image.src));
  const missingAlt = images.filter((image) => !image.alt.trim()).length;
  const missingImageSource = images.filter((image) => !image.src.trim()).length;
  const brokenDataImages = images.filter((image) => image.src.startsWith('data:') && !/^data:image\/(png|jpe?g|gif|webp);base64,/i.test(image.src));
  const add = (id: string, severity: PreflightSeverity, title: string, detail: string, count?: number) => items.push({ id, severity, title, detail, ...(count === undefined ? {} : { count }) });

  add('identity', book.title.trim() && book.title !== 'Untitled Book' && book.author.trim() ? 'info' : 'blocker', 'Title and author', book.title.trim() && book.title !== 'Untitled Book' && book.author.trim() ? 'Title and author are present.' : 'Set a final title and author before release.');
  add('manuscript', analysis.wordCount > 0 && chapters.length > 0 ? 'info' : 'blocker', 'Manuscript content', `${analysis.wordCount.toLocaleString()} words across ${chapters.length} chapters.`, analysis.wordCount);
  add('sections', duplicateIds || emptySections || malformedDocs ? 'blocker' : 'info', 'Section integrity', `${duplicateIds} duplicate IDs, ${emptySections} empty sections, ${malformedDocs} malformed structured documents.`, duplicateIds + emptySections + malformedDocs);
  add('placeholders', placeholders ? 'warning' : 'info', 'Draft placeholders', placeholders ? `${placeholders} possible placeholder(s) need human review.` : 'No common draft placeholders detected.', placeholders);
  add('cover', book.coverImage ? 'warning' : 'warning', 'Cover asset', book.coverImage ? 'A cover is attached, but pixel dimensions, resolution, bleed, spine width, and print color profile are not measured here.' : 'No cover is attached. A print cover needs a separate full-wrap layout based on final page count and paper stock.');
  add('images', missingImageSource || brokenDataImages.length ? 'blocker' : externalImages.length || missingAlt ? 'warning' : 'info', 'Interior images', `${images.length} images; ${externalImages.length} external URLs, ${missingAlt} missing alt descriptions, ${missingImageSource} missing sources, ${brokenDataImages.length} unsupported or malformed embedded data URLs.`, images.length);
  add('metadata', 'warning', 'Publishing metadata', 'The current Book record has no dedicated ISBN, edition, publisher, publication date, language, description, or keyword fields. Complete metadata in the retailer or distribution workflow.');
  add('rights', 'warning', 'Rights and permissions', 'Copyright ownership, quotations, image licences, permissions, and factual references require author verification.');
  add('epub', 'warning', 'EPUB validation', 'The exporter creates an EPUB 3 archive. This preflight does not run EPUBCheck, test assistive technology, or open the file in retailer reading systems.');
  add('print', 'warning', 'Print interior', 'The PDF exporter opens a browser print dialog. Inspect the saved PDF for trim, gutter, pagination, font embedding, image resolution, bleed, and blank pages.');
  add('retailer', 'warning', 'Retailer compliance', 'No current KDP, IngramSpark, or other retailer-specific acceptance test has been run. Requirements vary by format, trim size, marketplace, and edition.');

  const blockers = items.filter((item) => item.severity === 'blocker').length;
  const warnings = items.filter((item) => item.severity === 'warning').length;
  return { createdAt: new Date().toISOString(), bookTitle: book.title, wordCount: analysis.wordCount, chapterCount: chapters.length, imageCount: images.length, blockers, warnings, items, disclaimer: 'This is a local technical and editorial preparation scan, not a professional certification, legal review, EPUBCheck report, print proof, or retailer acceptance guarantee.' };
}

export function productionPreflightJSON(report: ProductionPreflightReport): string {
  return JSON.stringify(report, null, 2);
}
