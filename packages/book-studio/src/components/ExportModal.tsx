import { useState } from 'react';
import { X, Download, BookOpen, FileText, Loader2, FileJson, Layers } from 'lucide-react';
import { useBookStore } from '../store/bookStore';
import { exportEPUB } from '../utils/export/epub';
import { exportPDF } from '../utils/export/pdf';
import { exportBookJSON, exportLibraryJSON } from '../utils/export/json';
import { buildProductionPreflight, productionPreflightJSON } from '../lib/production-preflight';
import type { PrintExportOptions } from '../utils/export/pdf';

export default function ExportModal() {
  const { book, allBooks, closeExportModal } = useBookStore();
  const [exporting, setExporting] = useState<'epub' | 'pdf' | 'json' | 'lib' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [trimSize, setTrimSize] = useState<NonNullable<PrintExportOptions['trimSize']>>('6x9');
  const [marginPreset, setMarginPreset] = useState<NonNullable<PrintExportOptions['marginPreset']>>('standard');
  const preflight = buildProductionPreflight(book);

  const templateLabels: Record<string, string> = {
    reedsy: 'Standard',
    classic: 'Classic',
    romance: 'Romance',
  };

  const handleEPUB = async () => {
    setExporting('epub'); setError(null);
    try { await exportEPUB(book); }
    catch (e) { setError('Export failed. Please try again.'); console.error(e); }
    finally { setExporting(null); }
  };

  const handlePDF = () => {
    setExporting('pdf'); setError(null);
    try { exportPDF(book, { trimSize, marginPreset }); }
    catch (e) { setError('Export failed. Please try again.'); console.error(e); }
    finally { setExporting(null); }
  };

  const handlePreflight = () => {
    setExporting('json'); setError(null);
    try {
      const blob = new Blob([productionPreflightJSON(preflight)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a'); anchor.href = url; anchor.download = `${book.title.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'book'}-production-preflight.json`; anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) { setError('Could not create the preflight report.'); console.error(e); }
    finally { setExporting(null); }
  };

  const handleJSON = () => {
    setExporting('json'); setError(null);
    try { exportBookJSON(book); }
    catch (e) { setError('Export failed. Please try again.'); console.error(e); }
    finally { setExporting(null); }
  };

  const handleLibrary = () => {
    setExporting('lib'); setError(null);
    try { exportLibraryJSON(allBooks); }
    catch (e) { setError('Export failed. Please try again.'); console.error(e); }
    finally { setExporting(null); }
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={closeExportModal}>
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-100">
          <div className="flex items-center gap-2">
            <Download size={18} className="text-dj-prussian" />
            <h2 className="text-base font-semibold text-stone-800">Export</h2>
          </div>
          <button onClick={closeExportModal} className="p-1 hover:bg-stone-100 rounded-lg transition-colors">
            <X size={16} className="text-stone-500" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {/* Book summary */}
          <div className="bg-stone-50 rounded-xl p-4 text-sm">
            <div className="font-medium text-stone-600 mb-1">{book.title}</div>
            <div className="text-stone-400 text-xs space-y-0.5">
              {book.author && <div>by {book.author}</div>}
              <div>{book.sections.length} sections · Template: {templateLabels[book.template]}</div>
            </div>
          </div>

          <div className="rounded-xl border border-stone-200 bg-stone-50 p-4 space-y-3">
            <div className="flex items-center justify-between gap-3"><div><div className="text-sm font-semibold text-stone-700">Production preflight</div><div className="text-xs text-stone-500">{preflight.wordCount.toLocaleString()} words · {preflight.chapterCount} chapters · {preflight.imageCount} images</div></div><div className="text-right"><div className="text-sm font-semibold text-red-700">{preflight.blockers} blockers</div><div className="text-xs text-amber-700">{preflight.warnings} warnings</div></div></div>
            <div className="max-h-36 overflow-y-auto space-y-1.5">{preflight.items.map((item) => <div key={item.id} className="flex items-start gap-2 text-xs"><span className={item.severity === 'blocker' ? 'text-red-600' : item.severity === 'warning' ? 'text-amber-600' : 'text-emerald-600'}>{item.severity === 'blocker' ? '●' : item.severity === 'warning' ? '!' : '✓'}</span><span className="min-w-0"><span className="font-medium text-stone-700">{item.title}: </span><span className="text-stone-500">{item.detail}</span></span></div>)}</div>
            <button onClick={handlePreflight} disabled={exporting !== null} className="text-xs font-medium text-dj-prussian hover:underline">Download production preflight report (.json)</button>
            <p className="text-[10px] text-stone-400">Preparation scan only; it is not EPUBCheck, a print proof, legal review, or retailer acceptance certification.</p>
          </div>

          {error && (
            <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>
          )}

          {/* Single-book formats */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-stone-400 mb-2">Current book</p>
            <div className="mb-3 grid grid-cols-2 gap-3 rounded-lg bg-stone-50 p-3">
              <label className="text-xs text-stone-500">Print trim size<select value={trimSize} onChange={(event) => setTrimSize(event.target.value as NonNullable<PrintExportOptions['trimSize']>)} className="mt-1 w-full rounded-lg border border-stone-200 bg-white px-2 py-2 text-sm text-stone-700"><option value="5x8">5 × 8 in</option><option value="5.5x8.5">5.5 × 8.5 in</option><option value="6x9">6 × 9 in</option><option value="8.5x11">8.5 × 11 in</option></select></label>
              <label className="text-xs text-stone-500">Interior margins<select value={marginPreset} onChange={(event) => setMarginPreset(event.target.value as NonNullable<PrintExportOptions['marginPreset']>)} className="mt-1 w-full rounded-lg border border-stone-200 bg-white px-2 py-2 text-sm text-stone-700"><option value="standard">Standard</option><option value="wide">Wide</option></select></label>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <button
                onClick={handleEPUB}
                disabled={exporting !== null}
                className="flex flex-col items-center gap-3 p-4 border-2 border-stone-200 rounded-xl hover:border-dj-prussian hover:bg-dj-prussian/5 transition-all disabled:opacity-60 group"
              >
                {exporting === 'epub'
                  ? <Loader2 size={26} className="text-dj-prussian animate-spin" />
                  : <BookOpen size={26} className="text-dj-prussian group-hover:scale-110 transition-transform" />}
                <div className="text-center">
                  <div className="font-semibold text-stone-800 text-sm">ePUB</div>
                  <div className="text-xs text-stone-400 mt-0.5">For e-readers</div>
                </div>
              </button>

              <button
                onClick={handlePDF}
                disabled={exporting !== null}
                className="flex flex-col items-center gap-3 p-4 border-2 border-stone-200 rounded-xl hover:border-dj-red hover:bg-dj-red/5 transition-all disabled:opacity-60 group"
              >
                {exporting === 'pdf'
                  ? <Loader2 size={26} className="text-dj-red animate-spin" />
                  : <FileText size={26} className="text-dj-red group-hover:scale-110 transition-transform" />}
                <div className="text-center">
                  <div className="font-semibold text-stone-800 text-sm">PDF</div>
                  <div className="text-xs text-stone-400 mt-0.5">Print preview</div>
                </div>
              </button>

              <button
                onClick={handleJSON}
                disabled={exporting !== null}
                className="flex flex-col items-center gap-3 p-4 border-2 border-stone-200 rounded-xl hover:border-dj-teal hover:bg-dj-teal/5 transition-all disabled:opacity-60 group"
              >
                {exporting === 'json'
                  ? <Loader2 size={26} className="text-dj-teal animate-spin" />
                  : <FileJson size={26} className="text-dj-teal group-hover:scale-110 transition-transform" />}
                <div className="text-center">
                  <div className="font-semibold text-stone-800 text-sm">.djbook</div>
                  <div className="text-xs text-stone-400 mt-0.5">Project file</div>
                </div>
              </button>
            </div>
          </div>

          {/* Library export */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-stone-400 mb-2">Full library</p>
            <button
              onClick={handleLibrary}
              disabled={exporting !== null}
              className="w-full flex items-center gap-4 px-4 py-3 border-2 border-stone-200 rounded-xl hover:border-dj-maroon hover:bg-dj-maroon/5 transition-all disabled:opacity-60 group"
            >
              {exporting === 'lib'
                ? <Loader2 size={22} className="text-dj-maroon animate-spin flex-shrink-0" />
                : <Layers size={22} className="text-dj-maroon flex-shrink-0 group-hover:scale-110 transition-transform" />}
              <div className="text-left flex-1">
                <div className="font-semibold text-stone-800 text-sm">.djlib — Library backup</div>
                <div className="text-xs text-stone-400 mt-0.5">All {allBooks.length} book{allBooks.length !== 1 ? 's' : ''} in one file</div>
              </div>
              <Download size={14} className="text-stone-300 group-hover:text-dj-maroon transition-colors flex-shrink-0" />
            </button>
          </div>

          <p className="text-xs text-stone-400 text-center">
            PDF opens a print dialog. .djbook/.djlib can be reimported via Library.
          </p>
        </div>
      </div>
    </div>
  );
}
