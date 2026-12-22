import { useEffect, useMemo, useState } from 'react';
import { del as idbDel, get as idbGet, set as idbSet } from 'idb-keyval';
import { AlertTriangle, BookOpenCheck, Check, ChevronDown, CircleHelp, Loader2, Play, RotateCcw, ShieldCheck, X } from 'lucide-react';
import { useBookStore } from '../store/bookStore';
import {
  REBUILD_PASSES, buildRebuildCoverage, buildRebuildPrompt, extractSectionPlainText,
  parseEditorialJSON, splitForEditorialReview,
  type RebuildPass, type RebuildReport, type RebuildSectionResult,
} from '../lib/book-rebuild';

const storageKey = (bookId: string) => 'mycomind-book-rebuild:' + bookId;

function applyExactReplacement(content: string, original: string, replacement: string): string | null {
  try {
    const root = JSON.parse(content) as Record<string, unknown>;
    let changed = false;
    const walk = (node: unknown): unknown => {
      if (!node || typeof node !== 'object') return node;
      const value = node as Record<string, unknown>;
      if (typeof value.text === 'string' && !changed && value.text.includes(original)) {
        changed = true;
        return { ...value, text: value.text.replace(original, replacement) };
      }
      if (Array.isArray(value.content)) return { ...value, content: value.content.map(walk) };
      return value;
    };
    const updated = walk(root);
    return changed ? JSON.stringify(updated) : null;
  } catch { return null; }
}

export default function BookRebuildPanel({ onClose }: { onClose: () => void }) {
  const { book, updateSectionContent, duplicateBook } = useBookStore();
  const [pass, setPass] = useState<RebuildPass>('developmental');
  const [report, setReport] = useState<RebuildReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [current, setCurrent] = useState('');
  const [error, setError] = useState('');
  const [model, setModel] = useState(() => window.localStorage.getItem('mycomind.chatModel') || '');
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => { let active = true; void idbGet<RebuildReport>(storageKey(book.id)).then((value) => { if (active && value) setReport(value); }); return () => { active = false; }; }, [book.id]);
  const coverage = useMemo(() => buildRebuildCoverage(book, report), [book, report]);
  const chapters = book.sections.filter((section) => section.type === 'chapter');
  const saveReport = async (next: RebuildReport) => { setReport(next); await idbSet(storageKey(book.id), next); };

  const runPass = async () => {
    if (!model.trim()) { setError('Choose an OpenRouter model in MycoMind settings before running the editorial pipeline.'); return; }
    if (!chapters.length) { setError('Import or add at least one chapter before rebuilding.'); return; }
    setLoading(true); setError('');
    const now = new Date().toISOString();
    let next: RebuildReport = report?.bookId === book.id && report.sourceUpdatedAt === book.updatedAt
      ? { ...report, bookTitle: book.title, updatedAt: now }
      : { bookId: book.id, bookTitle: book.title, sourceUpdatedAt: book.updatedAt, createdAt: now, updatedAt: now, results: [] };
    await saveReport(next);
    try {
      for (const section of chapters) {
        const already = next.results.some((item) => item.sectionId === section.id && item.pass === pass && item.status === 'complete');
        if (already) continue;
        const plainText = extractSectionPlainText(section);
        if (!plainText.trim()) {
          const skipped: RebuildSectionResult = { sectionId: section.id, sectionTitle: section.title, pass, status: 'skipped', summary: 'No text in this chapter.', findings: [], proposals: [], completedAt: new Date().toISOString() };
          next = { ...next, results: [...next.results.filter((item) => !(item.sectionId === section.id && item.pass === pass)), skipped], updatedAt: new Date().toISOString() };
          await saveReport(next); continue;
        }
        const chunks = splitForEditorialReview(plainText);
        const combined: RebuildSectionResult = { sectionId: section.id, sectionTitle: section.title, pass, status: 'complete', summary: '', findings: [], proposals: [], completedAt: new Date().toISOString() };
        setCurrent(section.title);
        try {
          for (let index = 0; index < chunks.length; index += 1) {
            const prompt = buildRebuildPrompt(book, section, pass, chunks[index], index, chunks.length);
            const response = await fetch('/api/ai/text', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model, prompt, maxTokens: 5000 }) });
            const data = await response.json() as { text?: string; error?: string };
            if (!response.ok || !data.text) throw new Error(data.error || 'Editorial service returned no result.');
            const parsed = parseEditorialJSON(data.text, chunks[index]);
            if (parsed.summary) combined.summary += (combined.summary ? '\n\n' : '') + (chunks.length > 1 ? '[Part ' + (index + 1) + '] ' : '') + parsed.summary;
            combined.findings.push(...parsed.findings);
            combined.proposals.push(...parsed.proposals);
          }
        } catch (cause) {
          combined.status = 'error'; combined.error = cause instanceof Error ? cause.message : 'Editorial pass failed.';
        }
        combined.completedAt = new Date().toISOString();
        next = { ...next, results: [...next.results.filter((item) => !(item.sectionId === section.id && item.pass === pass)), combined], updatedAt: new Date().toISOString() };
        await saveReport(next);
      }
    } finally { setLoading(false); setCurrent(''); }
  };

  const updateProposal = async (resultIndex: number, proposalIndex: number, action: 'accepted' | 'dismissed') => {
    if (!report) return;
    const result = report.results[resultIndex];
    const proposal = result.proposals[proposalIndex];
    if (action === 'accepted') {
      if (!report.originalBackupId) { setError('Create a protected original backup before applying any editorial changes.'); return; }
      const section = book.sections.find((item) => item.id === result.sectionId);
      if (!section) { setError('The source chapter no longer exists.'); return; }
      const updated = applyExactReplacement(section.content, proposal.originalText, proposal.replacementText);
      if (!updated) { setError('The exact source wording could not be located in one editable text run. Nothing changed; make this edit manually if you want to use it.'); return; }
      updateSectionContent(section.id, updated);
    }
    const results = [...report.results];
    results[resultIndex] = { ...result, proposals: result.proposals.map((item, index) => index === proposalIndex ? { ...item, status: action } : item) };
    await saveReport({ ...report, results, sourceUpdatedAt: useBookStore.getState().book.updatedAt, updatedAt: new Date().toISOString() });
    setError('');
  };

  const releaseItems = [
    ['author-approval', 'Author approved final manuscript text'],
    ['fact-check', 'Names, dates, quotations, citations, and factual claims checked'],
    ['rights', 'Rights, permissions, and third-party material cleared'],
    ['metadata', 'Title, subtitle, author, description, keywords, and categories finalized'],
    ['isbn', 'ISBN / edition identifiers confirmed where required'],
    ['cover', 'Cover artwork, dimensions, spine, bleed, and resolution checked'],
    ['interior', 'Trim size, margins, page breaks, headers, and typography checked'],
    ['epub', 'EPUB opened and validated in target reading systems'],
    ['print-pdf', 'Print PDF inspected for pagination, fonts, images, and production specifications'],
    ['retailer', 'Target retailer submission requirements checked against current rules'],
  ] as const;

  const createOriginalBackup = async () => {
    if (report?.originalBackupId) return;
    const backupId = duplicateBook(book.id);
    if (!backupId) { setError('Could not create the original manuscript backup.'); return; }
    const base: RebuildReport = report ?? { bookId: book.id, bookTitle: book.title, sourceUpdatedAt: book.updatedAt, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), results: [] };
    await saveReport({ ...base, originalBackupId: backupId, updatedAt: new Date().toISOString() });
    setError('');
  };

  const toggleReleaseCheck = async (id: string) => {
    const base: RebuildReport = report ?? { bookId: book.id, bookTitle: book.title, sourceUpdatedAt: book.updatedAt, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), results: [] };
    await saveReport({ ...base, releaseChecks: { ...(base.releaseChecks ?? {}), [id]: !(base.releaseChecks ?? {})[id] }, updatedAt: new Date().toISOString() });
  };

  const resetReport = async () => {
    if (!window.confirm('Clear this book’s editorial report? The manuscript itself will not be changed.')) return;
    await idbDel(storageKey(book.id)); setReport(null); setError('');
  };

  return (
    <div className="fixed inset-0 z-[100] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6" role="dialog" aria-modal="true" aria-labelledby="book-rebuild-title">
      <div className="w-full max-w-5xl max-h-[94vh] overflow-hidden rounded-2xl border border-slate-700 bg-slate-950 text-slate-100 shadow-2xl flex flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-3 min-w-0"><div className="rounded-xl bg-violet-500/15 p-2 text-violet-300"><BookOpenCheck size={20}/></div><div className="min-w-0"><h2 id="book-rebuild-title" className="font-semibold">Book Rebuild & Production</h2><p className="text-xs text-slate-400 truncate">{book.title} · {chapters.length} chapters</p></div></div>
          <button onClick={onClose} className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white" aria-label="Close"><X size={18}/></button>
        </header>
        <div className="overflow-y-auto p-5 space-y-5">
          <div className="grid gap-3 sm:grid-cols-4">
            {[['Chapters', coverage.chapterCount], ['Editorial passes', coverage.completedPasses], ['Pending approvals', coverage.pending], ['Findings', coverage.findings]].map(([label, value]) => <div key={label} className="rounded-xl border border-slate-800 bg-slate-900/70 p-3"><div className="text-xs text-slate-400">{label}</div><div className="mt-1 text-2xl font-semibold tabular-nums">{value}</div></div>)}
          </div>
          <div className="rounded-xl border border-violet-400/20 bg-violet-400/5 p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-medium"><ShieldCheck size={16} className="text-violet-300"/> Controlled editorial pipeline</div>
            <p className="text-xs leading-relaxed text-slate-400">Run one editorial pass across every chapter. Long chapters are split into reviewable chunks. Findings and changes are saved locally in IndexedDB. Nothing is changed in the manuscript unless you explicitly accept an exact-match proposal.</p>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-700 bg-slate-950/70 p-3"><div className="min-w-0"><div className="text-xs font-medium text-slate-200">Original manuscript protection</div><p className="mt-1 text-[11px] text-slate-500">{report?.originalBackupId ? 'A separate original backup is saved in your Book Library. Editorial changes require this backup.' : 'Create a separate library copy before applying any AI-suggested changes.'}</p></div><button onClick={() => void createOriginalBackup()} disabled={Boolean(report?.originalBackupId) || loading} className="rounded-lg border border-violet-400/40 px-3 py-2 text-xs font-medium text-violet-200 hover:bg-violet-400/10 disabled:opacity-50">{report?.originalBackupId ? 'Original protected' : 'Create original backup'}</button></div>
            <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
              <label className="text-xs text-slate-400">Editorial stage<select value={pass} onChange={(event) => setPass(event.target.value as RebuildPass)} disabled={loading} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white">{REBUILD_PASSES.map((item) => <option key={item.id} value={item.id}>{item.label} — {item.description}</option>)}</select></label>
              <button onClick={runPass} disabled={loading || chapters.length === 0} className="self-end inline-flex items-center justify-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-violet-500 disabled:opacity-50">{loading ? <Loader2 size={15} className="animate-spin"/> : <Play size={15}/>} {loading ? 'Running…' : 'Run across all chapters'}</button>
            </div>
            {loading && <div className="text-xs text-violet-200">Reviewing: {current || 'Preparing…'} · Keep this window open until the current pass finishes.</div>}
            <div className="flex flex-wrap gap-2">{REBUILD_PASSES.map((item) => <span key={item.id} className={'rounded-full px-2.5 py-1 text-[11px] ' + (report?.results.some((r) => r.pass === item.id && r.status === 'complete') ? 'bg-emerald-400/10 text-emerald-300' : 'bg-slate-800 text-slate-400')}>{item.label}</span>)}</div>
          </div>
          {error && <div role="alert" className="rounded-lg border border-rose-400/30 bg-rose-400/10 p-3 text-sm text-rose-200">{error}</div>}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-3"><h3 className="text-sm font-semibold">Editorial results & approvals</h3><span className="text-[11px] text-slate-500">Accepted {coverage.accepted} · Dismissed {coverage.dismissed}</span></div>
            {!report?.results.length && <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-sm text-slate-500">No editorial passes have been run for this book yet.</div>}
            {report?.results.map((result, resultIndex) => {
              const isExpanded = expanded === result.sectionId + ':' + result.pass;
              return <article key={result.sectionId + ':' + result.pass} className="rounded-xl border border-slate-800 bg-slate-900/50">
                <button onClick={() => setExpanded(isExpanded ? null : result.sectionId + ':' + result.pass)} className="flex w-full items-center gap-3 p-4 text-left"><span className={result.status === 'complete' ? 'text-emerald-300' : 'text-amber-300'}>{result.status === 'complete' ? <Check size={17}/> : <AlertTriangle size={17}/>}</span><span className="min-w-0 flex-1"><span className="block text-sm font-medium">{result.sectionTitle}</span><span className="block text-xs text-slate-400">{REBUILD_PASSES.find((item) => item.id === result.pass)?.label} · {result.findings.length} findings · {result.proposals.filter((p) => p.status === 'pending').length} awaiting approval</span></span><ChevronDown size={16} className={'text-slate-500 transition-transform ' + (isExpanded ? 'rotate-180' : '')}/></button>
                {isExpanded && <div className="space-y-3 border-t border-slate-800 p-4">
                  {result.error && <p className="text-sm text-rose-300">{result.error}</p>}
                  {result.summary && <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-300">{result.summary}</p>}
                  {!!result.findings.length && <div className="space-y-2"><h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Findings</h4>{result.findings.map((finding, index) => <div key={index} className="rounded-lg bg-slate-950 p-3"><div className="text-xs font-semibold text-amber-200">{finding.severity} · {finding.category}</div><p className="mt-1 text-sm text-slate-300">{finding.explanation}</p>{finding.quotedText && <p className="mt-1 text-xs text-slate-500">“{finding.quotedText}”</p>}</div>)}</div>}
                  {!!result.proposals.length && <div className="space-y-2"><h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Proposed changes</h4>{result.proposals.map((proposal, proposalIndex) => <div key={proposalIndex} className="rounded-lg border border-slate-800 p-3 space-y-2"><div className="text-[10px] uppercase tracking-wider text-slate-500">Original wording</div><p className="whitespace-pre-wrap text-xs text-slate-400">{proposal.originalText}</p><div className="text-[10px] uppercase tracking-wider text-violet-300">Suggested replacement</div><p className="whitespace-pre-wrap text-sm text-slate-100">{proposal.replacementText}</p>{proposal.rationale && <p className="text-xs text-slate-400">{proposal.rationale}</p>}{proposal.status === 'pending' ? <div className="flex gap-2"><button onClick={() => void updateProposal(resultIndex, proposalIndex, 'accepted')} className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white"><Check size={13}/> Accept & apply</button><button onClick={() => void updateProposal(resultIndex, proposalIndex, 'dismissed')} className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300">Dismiss</button></div> : <span className="text-xs text-emerald-300">{proposal.status === 'accepted' ? 'Applied to manuscript' : 'Dismissed'}</span>}</div>)}</div>}
                  {!result.findings.length && !result.proposals.length && <p className="text-xs text-slate-500">No findings or changes were returned for this chapter and pass.</p>}
                </div>}
              </article>;
            })}
          </section>
          <section className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 space-y-3">
            <div className="flex items-center justify-between gap-3"><h3 className="text-sm font-semibold">Publishing release checklist</h3><span className="text-xs text-slate-400">{releaseItems.filter(([id]) => report?.releaseChecks?.[id]).length}/{releaseItems.length} manually confirmed</span></div>
            <p className="text-xs text-slate-500">Check an item only after you have personally verified it. These are author/production confirmations, not automated certification.</p>
            <div className="grid gap-2 sm:grid-cols-2">{releaseItems.map(([id, label]) => <label key={id} className="flex items-start gap-2 rounded-lg bg-slate-950/70 p-3 text-xs text-slate-300"><input type="checkbox" checked={Boolean(report?.releaseChecks?.[id])} onChange={() => void toggleReleaseCheck(id)} className="mt-0.5 accent-violet-500"/><span>{label}</span></label>)}</div>
          </section>
          <section className="rounded-xl border border-amber-400/20 bg-amber-400/5 p-4 space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-amber-100"><CircleHelp size={16}/> Production gate — not yet certification</div>
            <p className="text-xs leading-relaxed text-slate-400">A professionally edited manuscript still needs author review, cover and interior design, trim-size and margin validation, font and image checks, EPUB accessibility/validation, print-PDF preflight, metadata, and retailer-specific checks. Current export formats are working outputs, not proof of KDP or IngramSpark acceptance. This pipeline reports editorial coverage; it does not falsely mark the book production-ready.</p>
            <p className="text-xs text-slate-500">Editorial report is stored in this browser’s IndexedDB. Export a .djbook backup before major changes to preserve an independent manuscript copy.</p>
          </section>
          <div className="flex justify-end"><button onClick={() => void resetReport()} disabled={loading || !report} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-slate-400 hover:bg-slate-800 disabled:opacity-40"><RotateCcw size={13}/> Clear editorial report</button></div>
        </div>
      </div>
    </div>
  );
}
