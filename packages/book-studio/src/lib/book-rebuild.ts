import type { Book, Section } from '../types';

export const REBUILD_PASSES = [
  { id: 'developmental', label: 'Developmental edit', description: 'Structure, pacing, argument, scenes, stakes, and reader comprehension.' },
  { id: 'continuity', label: 'Continuity audit', description: 'Names, facts, chronology, settings, terminology, and internal consistency.' },
  { id: 'line-edit', label: 'Line edit', description: 'Voice, rhythm, clarity, transitions, dialogue, and sentence-level craft.' },
  { id: 'copyedit', label: 'Copyedit', description: 'Grammar, usage, punctuation, style consistency, and correctness.' },
  { id: 'proofread', label: 'Proofread', description: 'Final typographical, spelling, punctuation, and formatting errors.' },
] as const;

export type RebuildPass = typeof REBUILD_PASSES[number]['id'];
export type RebuildFinding = { severity: string; category: string; explanation: string; quotedText?: string };
export type RebuildProposal = { originalText: string; replacementText: string; rationale: string; status: 'pending' | 'accepted' | 'dismissed' };
export type RebuildSectionResult = {
  sectionId: string;
  sectionTitle: string;
  pass: RebuildPass;
  status: 'complete' | 'error' | 'skipped';
  summary: string;
  findings: RebuildFinding[];
  proposals: RebuildProposal[];
  error?: string;
  completedAt: string;
};
export type RebuildReport = {
  bookId: string;
  bookTitle: string;
  sourceUpdatedAt: string;
  createdAt: string;
  updatedAt: string;
  results: RebuildSectionResult[];
  releaseChecks?: Record<string, boolean>;
  originalBackupId?: string;
};

export function buildRebuildPrompt(book: Book, section: Section, pass: RebuildPass, text: string, chunkIndex: number, chunkCount: number): string {
  const instructions: Record<RebuildPass, string> = {
    developmental: 'Diagnose structure, pacing, scene purpose, stakes, argument flow, character motivation, reader comprehension, and missing transitions. Do not rewrite. Make actionable findings.',
    continuity: 'Audit continuity against the supplied Book Bible and this passage. Identify contradictions in names, dates, facts, descriptions, locations, terminology, and chronology. Quote exact evidence. Mark uncertain items as questions, not facts.',
    'line-edit': 'Improve sentence-level rhythm, precision, flow, dialogue, transitions, and readability while preserving the author’s distinctive voice and meaning. Suggest only changes that materially improve the text.',
    copyedit: 'Correct grammar, spelling, punctuation, usage, consistency, and sentence construction while preserving voice and meaning.',
    proofread: 'Perform a conservative final proofread. Catch only clear spelling, punctuation, typographical, and formatting errors. Do not stylistically rewrite acceptable prose.',
  };
  return [
    'You are an experienced professional book editor working on an author-owned manuscript. The author retains final control.',
    'Return valid JSON only: {"summary":"...","findings":[{"severity":"blocking|warning|note","category":"...","explanation":"...","quotedText":"exact quote"}],"proposedChanges":[{"originalText":"exact contiguous wording from this supplied passage","replacementText":"...","rationale":"..."}]}.',
    'Every proposed originalText must be copied exactly and be a contiguous substring of the supplied passage. Do not create a proposal without exact source wording. For developmental or continuity findings, use findings rather than replacement proposals.',
    'Never invent facts, scenes, sources, dialogue, or author intent. If evidence is insufficient, say so. Do not claim that a pass proves the whole book is error-free.',
    'PASS: ' + pass,
    'TASK: ' + instructions[pass],
    'BOOK: ' + book.title,
    'AUTHOR: ' + book.author,
    'SECTION: ' + section.title,
    'CHUNK: ' + (chunkIndex + 1) + ' of ' + chunkCount,
    book.bookBible ? 'BOOK BIBLE: ' + JSON.stringify(book.bookBible).slice(0, 7000) : 'BOOK BIBLE: Not supplied; do not infer continuity facts.',
    'MANUSCRIPT PASSAGE:',
    text,
  ].join('\n\n');
}

export function splitForEditorialReview(text: string, maxChars = 7800): string[] {
  const normalized = text.trim();
  if (!normalized) return [];
  if (normalized.length <= maxChars) return [normalized];
  const paragraphs = normalized.split(/\n\s*\n/);
  const chunks: string[] = [];
  let current = '';
  for (const paragraph of paragraphs) {
    if (paragraph.length > maxChars) {
      if (current) { chunks.push(current); current = ''; }
      for (let start = 0; start < paragraph.length; start += maxChars) chunks.push(paragraph.slice(start, start + maxChars));
      continue;
    }
    const candidate = current ? current + '\n\n' + paragraph : paragraph;
    if (candidate.length > maxChars && current) { chunks.push(current); current = paragraph; }
    else current = candidate;
  }
  if (current) chunks.push(current);
  return chunks;
}

function collectText(node: unknown): string {
  if (!node || typeof node !== 'object') return '';
  const value = node as { __type?: unknown; text?: unknown; content?: unknown; quote?: unknown; attribution?: unknown };
  if (value.__type === 'epigraph') return [value.quote, value.attribution].filter((item) => typeof item === 'string').join(' ');
  const own = typeof value.text === 'string' ? value.text : '';
  const children = Array.isArray(value.content) ? value.content.map(collectText).filter(Boolean).join(' ') : '';
  return [own, children].filter(Boolean).join(' ');
}

export function extractSectionPlainText(section: Section): string {
  try { return collectText(JSON.parse(section.content)); } catch { return section.content; }
}

export function parseEditorialJSON(raw: string, sourceText: string): { summary: string; findings: RebuildFinding[]; proposals: RebuildProposal[] } {
  const cleaned = raw.replace(/^\s*```(?:json)?/i, '').replace(/```\s*$/, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('The model did not return the required structured editorial report.');
  let parsed: unknown;
  try { parsed = JSON.parse(cleaned.slice(start, end + 1)); }
  catch { throw new Error('The editorial report was not valid JSON. No manuscript changes were made.'); }
  const value = parsed as { summary?: unknown; findings?: unknown; proposedChanges?: unknown };
  const findings = Array.isArray(value.findings) ? value.findings.map((item) => {
    const f = item as Record<string, unknown>;
    return { severity: String(f.severity || 'note'), category: String(f.category || 'Editorial'), explanation: String(f.explanation || ''), quotedText: typeof f.quotedText === 'string' ? f.quotedText : undefined };
  }).filter((f) => f.explanation) : [];
  const proposals = Array.isArray(value.proposedChanges) ? value.proposedChanges.map((item) => {
    const p = item as Record<string, unknown>;
    return { originalText: String(p.originalText || ''), replacementText: String(p.replacementText || ''), rationale: String(p.rationale || ''), status: 'pending' as const };
  }).filter((p) => p.originalText && p.replacementText && p.originalText !== p.replacementText && sourceText.includes(p.originalText)) : [];
  return { summary: typeof value.summary === 'string' ? value.summary : '', findings, proposals };
}

export function buildRebuildCoverage(book: Book, report: RebuildReport | null) {
  const sections = book.sections.filter((section) => section.type === 'chapter');
  const results = report?.results ?? [];
  const complete = results.filter((result) => result.status === 'complete').length;
  const errors = results.filter((result) => result.status === 'error').length;
  const pending = results.reduce((sum, result) => sum + result.proposals.filter((proposal) => proposal.status === 'pending').length, 0);
  const accepted = results.reduce((sum, result) => sum + result.proposals.filter((proposal) => proposal.status === 'accepted').length, 0);
  const dismissed = results.reduce((sum, result) => sum + result.proposals.filter((proposal) => proposal.status === 'dismissed').length, 0);
  return { chapterCount: sections.length, completedPasses: complete, errors, pending, accepted, dismissed, findings: results.reduce((sum, result) => sum + result.findings.length, 0) };
}
