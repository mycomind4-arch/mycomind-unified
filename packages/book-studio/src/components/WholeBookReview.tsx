import { useState } from 'react';
import { BookOpen, Loader2 } from 'lucide-react';
import { useBookStore } from '../store/bookStore';
import { buildEditorialPrompt } from '../lib/manuscript-analysis';

function plain(value: unknown): string {
  if (!value || typeof value !== 'object') return '';
  const n = value as { text?: unknown; content?: unknown };
  return [typeof n.text === 'string' ? n.text : '', ...(Array.isArray(n.content) ? n.content.map(plain) : [])].filter(Boolean).join(' ');
}

export default function WholeBookReview({ onOpenChapter }: { onOpenChapter: (id: string) => void }) {
  const { book } = useBookStore();
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<Array<{id: string; title: string; text: string; error?: boolean}>>([]);
  const [progress, setProgress] = useState('');
  const [synthesis, setSynthesis] = useState('');
  const [error, setError] = useState('');
  const [mode, setMode] = useState<'developmental' | 'continuity'>('developmental');

  async function ask(prompt: string) {
    const response = await fetch('/api/ai/text', {
      method: 'POST', headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({model: window.localStorage.getItem('mycomind.chatModel') || '', prompt, includeImagePrompt: false, maxTokens: 2500}),
    });
    const data = await response.json() as {text?: string; error?: string};
    if (!response.ok || !data.text) throw new Error(data.error || 'No review returned.');
    return data.text;
  }

  async function run() {
    const chapters = book.sections.filter(s => s.type === 'chapter');
    if (!chapters.length) { setError('No chapters to review.'); return; }
    setRunning(true); setResults([]); setSynthesis(''); setError('');
    const notes: Array<{title: string; text: string}> = [];
    try {
      for (let i = 0; i < chapters.length; i++) {
        const s = chapters[i];
        setProgress('Chapter ' + (i + 1) + ' of ' + chapters.length + ': ' + s.title);
        let content: string;
        try { content = plain(JSON.parse(s.content)); } catch { content = s.content; }
        if (!content.trim()) {
          setResults(r => [...r, {id: s.id, title: s.title, text: 'Empty chapter; not reviewed.', error: true}]);
          continue;
        }
        try {
          // Chunk long chapters rather than silently truncating manuscript text.
          const parts = content.match(/[\s\S]{1,8000}/g) || [];
          const reviews: string[] = [];
          for (let j = 0; j < parts.length; j++) {
            const prompt = buildEditorialPrompt({pass: mode, bookTitle: book.title, sectionTitle: s.title + ' (part ' + (j + 1) + '/' + parts.length + ')', sectionText: parts[j], bookContext: book.bookBible ? JSON.stringify(book.bookBible).slice(0, 5000) : undefined});
            reviews.push(await ask(prompt));
          }
          const text = reviews.join('\n\n');
          notes.push({title: s.title, text: text.slice(0, 1800)});
          setResults(r => [...r, {id: s.id, title: s.title, text}]);
        } catch (cause) {
          setResults(r => [...r, {id: s.id, title: s.title, text: cause instanceof Error ? cause.message : 'Review failed.', error: true}]);
        }
      }
      if (notes.length) {
        setProgress('Synthesizing chapter findings…');
        const combined = notes.map(n => n.title + ': ' + n.text).join('\n');
        if (combined.length > 24000) {
          setError('Chapter reviews are available. Combined notes exceed the synthesis limit; no whole-book synthesis was run.');
        } else {
          setSynthesis(await ask('Review these chapter-level editorial notes for the book ' + book.title + '. Identify cross-chapter patterns, potential contradictions and priorities. These are notes, not the full manuscript; label uncertainty and cite chapter titles. Do not invent evidence.\n' + combined));
        }
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Review failed.'); }
    finally { setRunning(false); setProgress(''); }
  }

  return <section className="border border-stone-200 rounded-xl p-4 space-y-3">
    <div className="flex items-center gap-2"><BookOpen size={16} /><h3 className="text-sm font-semibold">Whole-book editorial review</h3></div>
    <p className="text-xs text-stone-500">Reviews chapters sequentially, then synthesizes their findings. Uses AI requests for each chapter or chunk. No manuscript text is changed.</p>
    <select value={mode} disabled={running} onChange={e => setMode(e.target.value as typeof mode)} className="border rounded-lg p-2 text-sm">
      <option value="developmental">Developmental review</option><option value="continuity">Continuity review</option>
    </select>
    <button disabled={running} onClick={run} className="px-3 py-2 rounded-lg bg-dj-prussian text-white text-xs disabled:opacity-50 inline-flex gap-2 items-center">{running && <Loader2 size={14} className="animate-spin"/>}{running ? 'Reviewing…' : 'Review all chapters'}</button>
    {progress && <p className="text-xs" role="status">{progress}</p>}
    {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
    {synthesis && <div className="rounded-lg bg-stone-50 p-3"><h4 className="font-semibold text-sm">Cross-chapter synthesis</h4><p className="text-xs whitespace-pre-wrap">{synthesis}</p></div>}
    {results.map(r => <details key={r.id} className="border rounded-lg p-3"><summary className="text-sm cursor-pointer">{r.title}{r.error ? ' — not reviewed' : ''}</summary><p className="text-xs whitespace-pre-wrap mt-2">{r.text}</p><button className="text-xs underline mt-2" onClick={() => onOpenChapter(r.id)}>Open chapter</button></details>)}
  </section>;
}
