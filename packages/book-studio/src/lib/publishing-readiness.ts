import type { Book } from '../types';
import { analyzeManuscript } from './manuscript-analysis';

export type ReadinessStatus = 'ready' | 'review' | 'not-verified';

export interface ReadinessCheck {
  id: string;
  label: string;
  status: ReadinessStatus;
  detail: string;
}

export interface PublishingReadinessReport {
  wordCount: number;
  chapterCount: number;
  checks: ReadinessCheck[];
  readyCount: number;
  reviewCount: number;
  notVerifiedCount: number;
  overall: 'early-review' | 'needs-work' | 'preflight-not-verified';
}

/**
 * Conservative, local-only checks using fields already stored in Book Studio.
 * This is a preparation checklist, not a KDP compliance certification.
 */
export function buildPublishingReadinessReport(book: Book): PublishingReadinessReport {
  const analysis = analyzeManuscript(book);
  const hasTitlePage = book.sections.some((section) =>
    section.type === 'frontmatter' && /title page|half title/i.test(section.title),
  );
  const hasCopyrightPage = book.sections.some((section) =>
    section.type === 'frontmatter' && /copyright/i.test(section.title),
  );
  const hasBackMatter = book.sections.some((section) => section.type === 'backmatter');
  const placeholderCount = analysis.diagnostics.filter((item) => item.category === 'placeholder').length;
  const emptyCount = analysis.diagnostics.filter((item) => item.category === 'structure').length;

  const checks: ReadinessCheck[] = [
    {
      id: 'identity',
      label: 'Book identity',
      status: book.title.trim() && book.title.trim() !== 'Untitled Book' && book.author.trim() ? 'ready' : 'review',
      detail: book.title.trim() && book.title.trim() !== 'Untitled Book' && book.author.trim()
        ? 'Title and author are present.'
        : 'Add a final title and author name.',
    },
    {
      id: 'manuscript',
      label: 'Manuscript content',
      status: analysis.wordCount > 0 ? 'ready' : 'review',
      detail: analysis.wordCount > 0
        ? `${analysis.wordCount.toLocaleString()} words across ${analysis.chapterCount} chapters.`
        : 'No manuscript text was detected yet.',
    },
    {
      id: 'structure',
      label: 'Section structure',
      status: emptyCount === 0 && analysis.chapterCount > 0 ? 'ready' : 'review',
      detail: emptyCount > 0
        ? `${emptyCount} empty section(s) need review.`
        : analysis.chapterCount > 0
          ? 'No empty sections detected by the basic structural scan.'
          : 'Add at least one chapter.',
    },
    {
      id: 'placeholders',
      label: 'Draft placeholders',
      status: placeholderCount === 0 ? 'ready' : 'review',
      detail: placeholderCount > 0
        ? `${placeholderCount} possible placeholder(s) found; confirm or resolve them.`
        : 'No common draft placeholders detected.',
    },
    {
      id: 'cover',
      label: 'Cover asset',
      status: book.coverImage ? 'not-verified' : 'review',
      detail: book.coverImage
        ? 'A cover image is attached. Dimensions, resolution, spine width, and bleed have not been checked.'
        : 'No cover image is attached.',
    },
    {
      id: 'frontmatter',
      label: 'Front matter',
      status: hasTitlePage && hasCopyrightPage ? 'ready' : 'review',
      detail: hasTitlePage && hasCopyrightPage
        ? 'Title and copyright sections are present.'
        : 'Check whether the title page and copyright page are needed for this edition.',
    },
    {
      id: 'backmatter',
      label: 'Back matter',
      status: hasBackMatter ? 'not-verified' : 'review',
      detail: hasBackMatter
        ? 'Back matter exists; its contents have not been checked.'
        : 'Consider whether acknowledgments, author bio, references, or other back matter apply.',
    },
    {
      id: 'production',
      label: 'Production specifications',
      status: 'not-verified',
      detail: 'Trim size, page count, margins, fonts, embedded assets, metadata, and retailer-specific rules are not yet validated.',
    },
  ];

  const readyCount = checks.filter((item) => item.status === 'ready').length;
  const reviewCount = checks.filter((item) => item.status === 'review').length;
  const notVerifiedCount = checks.filter((item) => item.status === 'not-verified').length;

  return {
    wordCount: analysis.wordCount,
    chapterCount: analysis.chapterCount,
    checks,
    readyCount,
    reviewCount,
    notVerifiedCount,
    overall: reviewCount > 0 ? 'needs-work' : 'preflight-not-verified',
  };
}
