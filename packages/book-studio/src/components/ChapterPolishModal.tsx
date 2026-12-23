import { useMemo, useState } from 'react';
import { LoaderCircle, Sparkles, X, Check, RotateCcw } from 'lucide-react';
import { extractTextFromJSON, countWords, useBookStore } from '../store/bookStore';
import { pushSnapshot } from '../store/history';
import type { Section } from '../types';
import { extractPolishSource, buildPolishedDocument } from '../lib/chapter-polish';

interface Props {
  bookTitle: string;
  section: Section;
  onClose: () => void;
  onApply: (content: string) => Promise<void>;
}

export default function ChapterPolishModal({ bookTitle, section, onClose, onApply }: Props) {
  const source = useMemo(() => extractPolishSource(section.content), [section.id, section.content]);
  const [revised, setRevised] = useState('');
  const [sourceSnapshot, setSourceSnapshot] = useState<{ content: string; text: string; images: typeof source.images } | null>(null);
  const activeSource = sourceSnapshot ?? { content: section.content, text: source.text, images: source.images };
  const [busy, setBusy] = useState(false);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState('');
  const [model, setModel] = useState('');
  const [chunks, setChunks] = useState(0);
  const [showOriginal, setShowOriginal] = useState(false);
  const originalText = activeSource.text.replace(/\[\[MYCOMIND_IMAGE_\d+\]\]/g, '[Illustration]');
  const revisedText = revised.replace(/\[\[MYCOMIND_IMAGE_\d+\]\]/g, '[Illustration]');

  async function runPolish() {
    setBusy(true); setError(''); setRevised('');
    try {
      window.dispatchEvent(new CustomEvent('perchreedsy:flush-section', { detail: { sectionId: section.id } }));
      const latest = useBookStore.getState().book.sections.find(item => item.id === section.id);
      if (!latest) throw new Error('This chapter is no longer available.');
      const latestSource = extractPolishSource(latest.content);
      setSourceSnapshot({ content: latest.content, text: latestSource.text, images: latestSource.images });
      const response = await fetch('/api/ai/book-polish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: latestSource.text, sectionTitle: section.title, bookTitle })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'The local editing request failed.');
      if (typeof data.text !== 'string' || !data.text.trim()) throw new Error('The local model returned an empty revision.');
      setRevised(data.text);
      setModel(typeof data.model === 'string' ? data.model : 'Local model');
      setChunks(Number(data.chunks) || 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not polish this chapter.');
    } finally { setBusy(false); }
  }

  async function applyRevision() {
    if (!revised.trim()) return;
    setApplying(true); setError('');
    try {
      const next = buildPolishedDocument(revised, activeSource.images);
      await pushSnapshot(section.id, activeSource.content, countWords(extractTextFromJSON(activeSource.content)));
      await onApply(next);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not apply the revision.');
    } finally { setApplying(false); }
  }

  return (
    <div className="fixed inset-0 z-[70] bg-black/60 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="chapter-polish-title">
      <div className="w-full max-w-4xl max-h-[88vh] bg-white rounded-xl shadow-2xl flex flex-col overflow-hidden">
        <header className="flex items-center justify-between px-5 py-4 border-b border-stone-200">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-violet-100 text-violet-700 flex items-center justify-center"><Sparkles size={17}/></div>
            <div><h2 id="chapter-polish-title" className="text-sm font-semibold text-stone-800">Polish chapter</h2><p className="text-xs text-stone-500">{section.title} · Local Qwen · no API charges</p></div>
          </div>
          <button onClick={onClose} className="p-2 text-stone-400 hover:text-stone-700" aria-label="Close"><X size={17}/></button>
        </header>
        <div className="px-5 py-3 bg-stone-50 border-b border-stone-100 text-xs text-stone-600">
          Improves grammar, punctuation, clarity and paragraph flow while aiming to preserve your voice and meaning. Existing images are anchored and checked before applying.
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto p-5">
          {!revised && !busy && <div className="rounded-lg border border-stone-200 p-5"><div className="text-sm font-medium text-stone-800">{countWords(extractTextFromJSON(activeSource.content)).toLocaleString()} words in this section</div><p className="mt-2 text-xs text-stone-500">The original stays unchanged until you review and apply the result. Longer chapters are processed in smaller passages.</p><button onClick={runPolish} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-violet-700 text-white px-4 py-2.5 text-sm font-medium hover:bg-violet-800"><Sparkles size={15}/> Polish with local Qwen</button></div>}
          {busy && <div className="py-16 flex flex-col items-center gap-3 text-stone-500"><LoaderCircle size={26} className="animate-spin text-violet-700"/><p className="text-sm font-medium">Qwen is reviewing the chapter…</p><p className="text-xs">This runs locally. Longer chapters may take several minutes or more on this Mac; start with a shorter section if you want a quicker first test.</p></div>}
          {revised && <div className="space-y-3">
            <div className="flex items-center justify-between gap-3"><div className="text-xs text-stone-500">Revised by {model} · {chunks} passage{chunks === 1 ? '' : 's'}</div><button onClick={() => setShowOriginal(value => !value)} className="text-xs text-violet-700 hover:underline">{showOriginal ? 'Show revision' : 'Compare with original'}</button></div>
            <article className="rounded-lg border border-stone-200 bg-stone-50 p-5 max-h-[48vh] overflow-y-auto whitespace-pre-wrap font-serif text-sm leading-7 text-stone-800">{showOriginal ? originalText : revisedText}</article>
            <div className="text-[11px] text-stone-500">Images will remain in the chapter. Applying standardizes the revised body into clean paragraphs; existing inline text styling is not retained in this first pass. Your previous version is saved before replacement.</div>
            <div className="flex flex-wrap gap-2"><button onClick={runPolish} disabled={busy || applying} className="inline-flex items-center gap-2 rounded-lg border border-stone-300 px-3 py-2 text-xs text-stone-700 hover:bg-stone-50"><RotateCcw size={13}/> Regenerate</button><button onClick={applyRevision} disabled={applying} className="inline-flex items-center gap-2 rounded-lg bg-violet-700 text-white px-4 py-2 text-sm font-medium hover:bg-violet-800 disabled:opacity-50">{applying ? <LoaderCircle size={14} className="animate-spin"/> : <Check size={14}/>} Apply revised chapter</button></div>
          </div>}
          {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-xs text-red-700">{error}</p>}
        </div>
        <footer className="px-5 py-3 border-t border-stone-200 flex items-center justify-between"><span className="text-[10px] text-stone-400">Nothing is changed unless you apply the revision.</span><button onClick={onClose} className="text-xs text-stone-600 hover:text-stone-900">Cancel</button></footer>
      </div>
    </div>
  );
}
