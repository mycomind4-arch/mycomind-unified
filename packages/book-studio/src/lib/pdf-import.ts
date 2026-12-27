import { importPdfToMcdf, type PdfImportTextItem } from '@mycomind/pdf-engine';
import type { Book, Section } from '../types';
import { saveMcdfArchive } from './mcdf-storage';

export type OcrLanguage = 'eng' | 'spa' | 'fra' | 'deu';
export type PdfImportProgress = {
  stage: 'loading' | 'extracting' | 'ocr' | 'finalizing';
  page?: number;
  totalPages?: number;
  ocrProgress?: number;
  detail?: string;
};
type PdfImportOptions = {
  language?: OcrLanguage;
  onProgress?: (progress: PdfImportProgress) => void;
};

type PdfLine = { text: string; y: number; fontSize: number; endX: number };
type PdfParagraph = { text: string; page: number; fontSize: number; y: number; pageHeight: number; imageDataUrl?: string };

function makeId(): string {
  return globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function titleFromFilename(name: string): string {
  return name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Imported PDF manuscript';
}

function isChapterHeading(text: string): boolean {
  const value = text.trim();
  return /^(chapter|part)\s+(?:(?:[0-9]+|[ivxlcdm]+|one|two|three|four|five|six|seven|eight|nine|ten)(?:\b|\s|[:.\-—–])?.*)$/i.test(value)
    || /^(prologue|epilogue|introduction|foreword|preface|afterword|acknowledgements?|appendix(?:\s+[a-z0-9]+)?)$/i.test(value)
    || /^conclusion\b.*$/i.test(value)
    || (/^(?=.*[A-Z])[A-Z0-9][A-Z0-9 \u2019'’:—–-]{2,64}$/.test(value) && value.split(/\s+/).length <= 8);
}

function makeParagraphNode(text: string) {
  return { type: 'paragraph', content: [{ type: 'text', text }] };
}

function makeBook(title: string, author: string, coverImage: string | null, sections: Section[], sourceDocument: NonNullable<Book['sourceDocument']>): Book {
  const now = new Date().toISOString();
  return {
    id: makeId(),
    title,
    author,
    template: 'reedsy',
    sections,
    coverImage,
    paragraphIndent: true,
    chapterNumbers: true,
    dailyGoal: 1000,
    wordCountGoal: 80000,
    goalHistory: [],
    sourceDocument,
    createdAt: now,
    updatedAt: now,
  };
}

function lineItemsToParagraphs(items: PdfImportTextItem[], pageNumber: number, pageHeight: number): PdfParagraph[] {
  const lines: PdfLine[] = [];
  let forceNewLine = true;
  for (const item of items) {
    const text = item.str?.replace(/\s+/g, ' ');
    if (!text?.trim()) {
      if (item.hasEOL) forceNewLine = true;
      continue;
    }
    const x = item.transform?.[4] ?? 0;
    const y = item.transform?.[5] ?? 0;
    const fontSize = Math.max(1, Math.hypot(item.transform?.[2] ?? 0, item.transform?.[3] ?? 0) || item.height || 10);
    const current = lines[lines.length - 1];
    const sameLine = current && !forceNewLine && Math.abs(current.y - y) <= Math.max(2, fontSize * 0.35);
    if (!sameLine) {
      lines.push({ text: text.trim(), y, fontSize, endX: x + (item.width || 0) });
    } else {
      const gap = x - current.endX;
      const needsSpace = gap > fontSize * 0.18 && !current.text.endsWith(' ') && !text.startsWith(' ');
      current.text += (needsSpace ? ' ' : '') + text.trim();
      current.endX = x + (item.width || 0);
      current.fontSize = Math.max(current.fontSize, fontSize);
    }
    forceNewLine = Boolean(item.hasEOL);
  }

  const paragraphs: PdfParagraph[] = [];
  let currentText = '';
  let previousY: number | null = null;
  let currentFontSize = 10;
  let currentY = 0;
  const flush = () => {
    const text = currentText.replace(/\s+/g, ' ').trim();
    if (text) paragraphs.push({ text, page: pageNumber, fontSize: currentFontSize, y: currentY, pageHeight });
    currentText = '';
    currentY = 0;
  };
  for (const line of lines) {
    const text = line.text.replace(/\s+/g, ' ').trim();
    if (!text) continue;
    const verticalGap = previousY === null ? 0 : previousY - line.y;
    if (currentText && verticalGap > Math.max(18, line.fontSize * 1.6)) flush();
    if (!currentText) currentY = line.y;
    currentText += (currentText ? ' ' : '') + text;
    currentFontSize = line.fontSize;
    previousY = line.y;
  }
  flush();
  return paragraphs;
}

function ocrTextToParagraphs(text: string, pageNumber: number): PdfParagraph[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .map((line) => ({ text: line, page: pageNumber, fontSize: 10, y: 0, pageHeight: 0 }));
}

function inferBookIdentity(metadata: { title?: string; author?: string }, candidates: PdfParagraph[], fallbackTitle: string): { title: string; author: string } {
  let title = metadata.title?.trim() || '';
  let author = metadata.author?.trim() || '';
  if (!title || !author) {
    for (let index = 0; index < candidates.length; index += 1) {
      const paragraph = candidates[index];
      const value = paragraph.text.replace(/\s+/g, ' ').trim();
      const combinedIdentity = value.match(/^([A-Z][A-Z .’'\-]{2,48})\s+([A-Z][a-z].{6,})$/);
      if (combinedIdentity) {
        author ||= combinedIdentity[1].trim();
        title ||= combinedIdentity[2].trim();
        break;
      }
      const firstLowercase = value.search(/[a-z]/);
      if (firstLowercase >= 3) {
        const possibleAuthor = value.slice(0, firstLowercase).trim().replace(/[,:;—–-]+$/, '');
        const possibleTitle = value.slice(firstLowercase).trim();
        if (/^[A-Z][A-Z .’'\-]{2,48}$/.test(possibleAuthor) && possibleTitle.length >= 8) {
          author ||= possibleAuthor;
          title ||= possibleTitle;
          break;
        }
      }
      if (!isChapterHeading(value) && /^[A-Z][A-Z .’'\-]{2,48}$/.test(value)) {
        const next = candidates[index + 1];
        if (next?.page === paragraph.page && next.text.trim().length >= 8 && /[a-z]/.test(next.text)) {
          author ||= value;
          title ||= next.text.replace(/\s+/g, ' ').trim();
          break;
        }
      }
    }
  }
  return { title: title || fallbackTitle, author };
}

function toSections(paragraphs: PdfParagraph[], fallbackTitle: string): Section[] {
  const groups: Array<{ title: string; paragraphs: PdfParagraph[] }> = [];
  let current = { title: fallbackTitle, paragraphs: [] as PdfParagraph[] };
  for (let paragraphIndex = 0; paragraphIndex < paragraphs.length; paragraphIndex += 1) {
    const paragraph = paragraphs[paragraphIndex];
    const isTopMarginHeader = paragraph.pageHeight > 0
      && paragraph.y >= paragraph.pageHeight - 60
      && isChapterHeading(paragraph.text);
    const isPageNumberFooter = paragraph.pageHeight > 0
      && paragraph.y <= 60
      && /^\d{1,4}$/.test(paragraph.text.trim());
    const nextParagraph = paragraphs[paragraphIndex + 1];
    const isChapterNumber = /^\d{1,3}$/.test(paragraph.text.trim())
      && nextParagraph?.page === paragraph.page
      && isChapterHeading(nextParagraph.text);
    if (isTopMarginHeader || isPageNumberFooter || isChapterNumber) continue;
    if (paragraph.imageDataUrl) {
      current.paragraphs.push(paragraph);
      continue;
    }
    if (isChapterHeading(paragraph.text)) {
      if (current.paragraphs.length) groups.push(current);
      current = { title: paragraph.text, paragraphs: [] };
      continue;
    }
    current.paragraphs.push(paragraph);
  }
  if (current.paragraphs.length) groups.push(current);
  if (!groups.length) {
    throw new Error('The PDF contains no readable manuscript text. Check the scan quality or try a clearer PDF.');
  }
  return groups.map((group, index) => ({
    id: makeId(),
    type: 'chapter',
    title: group.title,
    content: JSON.stringify({ type: 'doc', content: group.paragraphs.map((paragraph) => paragraph.imageDataUrl
      ? { type: 'image', attrs: { src: paragraph.imageDataUrl, alt: 'Original PDF illustration, page ' + paragraph.page } }
      : makeParagraphNode(paragraph.text)) }),
    order: index,
    notes: [],
    sourcePages: Array.from(new Set(group.paragraphs.map((paragraph) => paragraph.page))).sort((a, b) => a - b),
  }));
}

/**
 * Import PDF pages through the shared PDF engine. Book Studio owns only the
 * manuscript-specific chapter detection and Tiptap conversion; parsing, OCR,
 * image extraction, provenance, MCDF construction and archive integrity are shared.
 */
export async function importPdfFile(file: File, options: PdfImportOptions = {}): Promise<Book> {
  const language = options.language ?? 'eng';
  const report = options.onProgress ?? (() => undefined);
  if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
    throw new Error('Choose a PDF file to import.');
  }
  if (file.size === 0) throw new Error('The PDF file is empty.');
  if (file.size > 100 * 1024 * 1024) throw new Error('PDF files must be smaller than 100 MB.');

  const [workerModule, bytes] = await Promise.all([
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
    file.arrayBuffer(),
  ]);
  const imported = await importPdfToMcdf(new Uint8Array(bytes), file.name, {
    workerSrc: workerModule.default,
    language,
    maxBytes: 100 * 1024 * 1024,
    onProgress: report,
  });

  const paragraphs: PdfParagraph[] = [];
  const identityCandidates: PdfParagraph[] = [];
  let coverImage: string | null = null;
  let embeddedImageCount = imported.embeddedImageCount;
  for (const page of imported.pages) {
    const pageNumber = page.pageNumber;
    const extracted = lineItemsToParagraphs(page.textItems, pageNumber, page.heightPt);
    if (pageNumber <= 6) identityCandidates.push(...extracted);
    const pageImages = page.images.map((image) => image.dataUrl);
    if (pageNumber === 1 && pageImages.length && !coverImage) {
      coverImage = pageImages.shift() ?? null;
      embeddedImageCount = Math.max(0, embeddedImageCount - 1);
    }
    if (pageImages.length) {
      const headingIndex = extracted.findIndex((paragraph) => isChapterHeading(paragraph.text));
      const insertAt = headingIndex >= 0 ? headingIndex + 1 : 0;
      extracted.splice(insertAt, 0, ...pageImages.map((imageDataUrl) => ({
        text: '',
        page: pageNumber,
        fontSize: 10,
        y: 0,
        pageHeight: 0,
        imageDataUrl,
      })));
    }

    const rawPageText = extracted.map((paragraph) => paragraph.text).join(' ').trim();
    const isEarlyFrontMatter = pageNumber <= 6 && /copyright|all rights reserved|first edition|typeset on reedsy|^contents\b/i.test(rawPageText);
    const hasAuthorTitlePair = extracted.some((paragraph, index) =>
      !isChapterHeading(paragraph.text) && /^[A-Z][A-Z .’'\-]{2,48}$/.test(paragraph.text.trim())
      && extracted[index + 1]?.page === paragraph.page
      && extracted[index + 1].text.trim().length >= 8
      && /[a-z]/.test(extracted[index + 1].text),
    );
    const hasCombinedAuthorTitle = extracted.some((paragraph) =>
      /^([A-Z][A-Z .’'\-]{2,48})\s+([A-Z][a-z].{6,})$/.test(paragraph.text.replace(/\s+/g, ' ').trim()),
    );
    const isTitlePage = pageNumber <= 6 && (hasAuthorTitlePair || hasCombinedAuthorTitle);
    const selectableText = extracted.map((paragraph) => paragraph.text).join(' ').trim();
    if (isEarlyFrontMatter || isTitlePage) extracted.length = 0;
    const recognizedText = page.ocrText?.trim() ?? '';
    const isCoverOnlyText = pageNumber === 1 && Boolean(coverImage) && recognizedText.length < 100;
    if (recognizedText.length > selectableText.length && !isCoverOnlyText && !isEarlyFrontMatter && !isTitlePage) {
      paragraphs.push(...ocrTextToParagraphs(recognizedText, pageNumber));
    } else {
      paragraphs.push(...extracted);
    }
  }

  const totalText = paragraphs.map((paragraph) => paragraph.text).join(' ').trim();
  if (totalText.length < 20) {
    throw new Error('No readable text could be extracted. Try a clearer scan or a PDF with selectable text.');
  }
  report({ stage: 'finalizing', page: imported.pageCount, totalPages: imported.pageCount, detail: 'Saving editable MCDF source and preparing manuscript chapters' });
  await saveMcdfArchive(imported.sha256, imported.archiveBytes);

  const identity = inferBookIdentity(imported.metadata, identityCandidates, titleFromFilename(file.name));
  const sections = toSections(paragraphs, identity.title);
  return makeBook(identity.title, identity.author, coverImage, sections, {
    filename: file.name,
    mimeType: 'application/pdf',
    sizeBytes: file.size,
    pageCount: imported.pageCount,
    sha256: imported.sha256,
    extraction: imported.ocrPageCount > 0 ? 'ocr' : 'selectable-text',
    embeddedImageCount: embeddedImageCount || undefined,
    ocrPageCount: imported.ocrPageCount || undefined,
    ocrLanguage: imported.ocrPageCount > 0 ? language : undefined,
    mcdfArchiveKey: imported.sha256,
    mcdfSchemaVersion: 1,
    importedAt: new Date().toISOString(),
  });
}
