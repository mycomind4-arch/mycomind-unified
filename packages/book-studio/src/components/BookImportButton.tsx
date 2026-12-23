import { useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { useBookStore } from '../store/bookStore';
import { importBookFiles } from '../lib/book-import';
import type { PdfImportProgress } from '../lib/pdf-import';

export default function BookImportButton() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<PdfImportProgress | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const { importBook, importBooks } = useBookStore();

  const handleChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    if (!files.length || busy) return;
    setBusy(true);
    setProgress({ stage: 'loading', detail: 'Starting import' });
    setFeedback(null);
    try {
      const books = await importBookFiles(files, { onProgress: setProgress });
      const summary = books.length === 1
        ? importBook(books[0])
        : importBooks(books);
      if (!summary.added) {
        setFeedback({ kind: 'success', text: 'No new books added — the selected book(s) are already in your library.' });
      } else {
        setFeedback({ kind: 'success', text: 'Imported ' + summary.added + ' book' + (summary.added === 1 ? '' : 's') + '.' });
      }
    } catch (cause) {
      setFeedback({
        kind: 'error',
        text: cause instanceof Error ? cause.message : 'The selected book could not be imported.',
      });
    } finally {
      setBusy(false);
      setProgress(null);
      event.target.value = '';
    }
  };

  const percent = !progress ? 0
    : progress.stage === 'finalizing' ? 99
      : progress.stage === 'ocr' && progress.page && progress.totalPages
        ? Math.round(((progress.page - 1 + (progress.ocrProgress ?? 0) / 100) / progress.totalPages) * 96)
        : progress.stage === 'extracting' && progress.page && progress.totalPages
          ? Math.round((progress.page / progress.totalPages) * 96)
          : 3;

  return (
    <span className="relative inline-flex flex-col items-stretch">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={busy}
        className="flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white rounded-lg transition-colors shadow-sm disabled:opacity-60"
        style={{ background: 'linear-gradient(110deg,#6947b5,#3d63b7)', border: '1px solid rgba(167,139,250,.42)' }}
        title="Import an EPUB, PDF, Word document, text or Markdown manuscript, or a MycoMind book backup"
      >
        <Upload size={14} />
        {busy ? 'Importing…' : 'Import Book'}
      </button>
      {busy && progress && (
        <span className="absolute left-0 right-0 top-full z-40 mt-2 w-64 rounded-md border border-yellow-500/30 bg-[#15151b] px-2.5 py-2 shadow-xl" role="status" aria-live="polite">
          <span className="flex items-center justify-between gap-2 text-[10px] text-yellow-100">
            <span className="min-w-0 truncate">{progress.detail ?? 'Importing book'}{progress.page && progress.totalPages ? ` · ${progress.page}/${progress.totalPages} pages` : ''}</span>
            <span className="shrink-0 tabular-nums">{percent}%</span>
          </span>
          <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-white/10">
            <span className="block h-full rounded-full bg-yellow-400 transition-all duration-300" style={{ width: percent + '%' }} />
          </span>
          {progress.stage === 'ocr' && <span className="mt-1 block text-[9px] text-white/50">Scanned pages take longer while text is recognized.</span>}
        </span>
      )}
      <input
        ref={inputRef}
        type="file"
        aria-label="Import book files"
        accept=".epub,.djbook,.djlib,.json,.pdf,.docx,.txt,.md,.markdown"
        multiple
        onChange={handleChange}
        disabled={busy}
        className="hidden"
      />
      {feedback && (
        <span
          role="status"
          className="absolute right-0 top-full z-50 mt-2 w-72 rounded-lg border px-3 py-2 text-xs shadow-xl"
          style={{
            color: feedback.kind === 'error' ? '#fecaca' : '#bbf7d0',
            background: '#11121b',
            borderColor: feedback.kind === 'error' ? 'rgba(248,113,113,.35)' : 'rgba(74,222,128,.25)',
          }}
        >
          {feedback.text}
          <button type="button" onClick={() => setFeedback(null)} className="ml-2 underline opacity-70">Dismiss</button>
        </span>
      )}
    </span>
  );
}
