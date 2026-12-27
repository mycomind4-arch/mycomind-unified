import { useEffect, useMemo, useState } from 'react';
import { Download, FileText, RefreshCw, Redo2, Undo2, X } from 'lucide-react';
import {
  createTextRuns,
  renderMcdfToPdf,
} from '@mycomind/pdf-engine';
import type { SourceDocumentMetadata } from '../types';
import {
  applyBookMcdfEdit,
  getBookMcdfEditHistory,
  loadBookMcdfDocument,
  redoBookMcdfEdit,
  undoBookMcdfEdit,
  type BookMcdfArchiveContents,
} from '../lib/mcdf-editing';

type Props = {
  source: SourceDocumentMetadata;
  onClose: () => void;
};

function fileBaseName(name: string): string {
  return name.replace(/\.pdf$/i, '').replace(/[^a-z0-9._-]+/gi, '-').replace(/^-+|-+$/g, '') || 'mycomind-edited';
}

export default function McdfPdfPanel({ source, onClose }: Props) {
  const [contents, setContents] = useState<BookMcdfArchiveContents | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [renderedBytes, setRenderedBytes] = useState<Uint8Array | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [history, setHistory] = useState({ canUndo: false, canRedo: false, undoDepth: 0, redoDepth: 0 });
  const [pageNumber, setPageNumber] = useState(1);
  const [elementId, setElementId] = useState('');
  const [textDraft, setTextDraft] = useState('');
  const [formFieldId, setFormFieldId] = useState('');
  const [formDraft, setFormDraft] = useState<string | boolean>('');
  const [whiteMask, setWhiteMask] = useState(false);
  const [refreshToken, setRefreshToken] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const textElements = useMemo(() => {
    const page = contents?.document.pages.find((item) => item.pageNumber === pageNumber);
    return page?.elements.filter((item) => item.type === 'text') ?? [];
  }, [contents, pageNumber]);
  const formElements = useMemo(() => {
    const page = contents?.document.pages.find((item) => item.pageNumber === pageNumber);
    return page?.elements.filter((item) => item.type === 'form-field') ?? [];
  }, [contents, pageNumber]);
  const selectedForm = formElements.find((item) => item.id === formFieldId);
  const selectedElement = textElements.find((item) => item.id === elementId);
  const selectedText = selectedElement?.type === 'text' ? selectedElement.runs.map((run) => run.text).join('') : '';

  useEffect(() => {
    setTextDraft(selectedText);
  }, [elementId, selectedText]);

  useEffect(() => {
    setFormDraft(selectedForm?.value ?? (selectedForm?.fieldType === 'checkbox' ? false : ''));
  }, [formFieldId, selectedForm?.value]);

  useEffect(() => {
    let cancelled = false;
    let nextUrl: string | null = null;
    async function loadAndRender() {
      setBusy(true);
      setError('');
      try {
        const loaded = await loadBookMcdfDocument(source);
        const rendered = await renderMcdfToPdf(loaded.document, loaded.assets, {
          sourceTextStrategy: whiteMask ? 'white-mask' : 'preserve-underlay',
        });
        nextUrl = URL.createObjectURL(new Blob([rendered.bytes], { type: 'application/pdf' }));
        const nextHistory = await getBookMcdfEditHistory(source);
        if (cancelled) {
          URL.revokeObjectURL(nextUrl);
          return;
        }
        setContents(loaded);
        setRenderedBytes(rendered.bytes);
        setPreviewUrl((previous) => {
          if (previous) URL.revokeObjectURL(previous);
          return nextUrl;
        });
        setWarnings(rendered.warnings);
        setHistory(nextHistory);
        const firstText = loaded.document.pages.flatMap((page) => page.elements).find((element) => element.type === 'text');
        if (firstText && !elementId) {
          const page = loaded.document.pages.find((item) => item.elements.some((element) => element.id === firstText.id));
          if (page) setPageNumber(page.pageNumber);
          setElementId(firstText.id);
        }
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : 'Could not open the MCDF document.');
      } finally {
        if (!cancelled) setBusy(false);
      }
    }
    void loadAndRender();
    return () => {
      cancelled = true;
      if (nextUrl) URL.revokeObjectURL(nextUrl);
    };
    // elementId is intentionally omitted: selection must not reload the document.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source.sha256, whiteMask, refreshToken]);

  async function runEdit(action: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await action();
      setRefreshToken((value) => value + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The MCDF edit could not be saved.');
    } finally {
      setBusy(false);
    }
  }

  async function saveText() {
    if (!selectedElement || selectedElement.type !== 'text' || textDraft === selectedText) return;
    if (selectedElement.runs.length > 1) {
      setError('This text object has mixed formatting. Editing it as one run would remove that formatting, so it has been left unchanged.');
      return;
    }
    await runEdit(() => applyBookMcdfEdit(source, {
      type: 'set-text-runs',
      elementId: selectedElement.id,
      runs: createTextRuns(textDraft, selectedElement.runs),
    }, { actor: { kind: 'user', id: 'book-studio' } }));
  }

  async function saveFormField() {
    if (!selectedForm || selectedForm.type !== 'form-field' || formDraft === (selectedForm.value ?? (selectedForm.fieldType === 'checkbox' ? false : ''))) return;
    if (selectedForm.fieldType === 'list') {
      setError('List-form editing is not supported yet. The original field remains preserved.');
      return;
    }
    await runEdit(() => applyBookMcdfEdit(source, {
      type: 'set-form-value',
      elementId: selectedForm.id,
      value: formDraft,
    }, { actor: { kind: 'user', id: 'book-studio' } }));
  }

  function downloadPdf() {
    if (!renderedBytes) return;
    const url = URL.createObjectURL(new Blob([renderedBytes], { type: 'application/pdf' }));
    const link = window.document.createElement('a');
    link.href = url;
    link.download = fileBaseName(source.filename) + '-edited.pdf';
    link.click();
    URL.revokeObjectURL(url);
  }

  const pageOptions = contents?.document.pages ?? [];

  return (
    <div className="mcdf-pdf-workspace" role="dialog" aria-modal="true" aria-label="MCDF PDF editor">
      <aside className="mcdf-pdf-inspector">
        <header className="mcdf-pdf-inspector-header">
          <div className="mcdf-pdf-brand"><FileText size={17} /><div><strong>MCDF PDF Editor</strong><span>Native document · {source.filename}</span></div></div>
          <button type="button" onClick={onClose} title="Close PDF editor" aria-label="Close PDF editor"><X size={17} /></button>
        </header>

        <section className="mcdf-pdf-section">
          <div className="mcdf-pdf-section-title">Document history</div>
          <div className="mcdf-pdf-history-row">
            <button type="button" disabled={busy || !history.canUndo} onClick={() => void runEdit(() => undoBookMcdfEdit(source, { actor: { kind: 'user', id: 'book-studio' } }))}><Undo2 size={14} /> Undo</button>
            <button type="button" disabled={busy || !history.canRedo} onClick={() => void runEdit(() => redoBookMcdfEdit(source, { actor: { kind: 'user', id: 'book-studio' } }))}><Redo2 size={14} /> Redo</button>
            <span>{history.undoDepth} undo · {history.redoDepth} redo</span>
          </div>
        </section>

        <section className="mcdf-pdf-section">
          <div className="mcdf-pdf-section-title">Page content</div>
          <label className="mcdf-pdf-label">Page</label>
          <select value={pageNumber} onChange={(event) => { setPageNumber(Number(event.target.value)); setElementId(''); setFormFieldId(''); }}>
            {pageOptions.map((page) => <option key={page.pageNumber} value={page.pageNumber}>Page {page.pageNumber}</option>)}
          </select>
          <label className="mcdf-pdf-label">Text object</label>
          <select value={elementId} onChange={(event) => setElementId(event.target.value)}>
            <option value="">Choose text object…</option>
            {textElements.map((element, index) => <option key={element.id} value={element.id}>{index + 1}. {(element.type === 'text' ? element.runs.map((run) => run.text).join('') : '').slice(0, 54) || 'Empty text'}</option>)}
          </select>
          <label className="mcdf-pdf-label" htmlFor="mcdf-text-edit">Edit selected text</label>
          <textarea id="mcdf-text-edit" value={textDraft} onChange={(event) => setTextDraft(event.target.value)} rows={6} disabled={!selectedElement || busy} />
          <button className="mcdf-pdf-primary" type="button" disabled={busy || !selectedElement || textDraft === selectedText} onClick={() => void saveText()}>{busy ? 'Working…' : 'Apply text edit'}</button>
          <p className="mcdf-pdf-help">Edits are stored in the MCDF archive with a revision and undo record. Mixed-format text objects are protected from lossy single-run edits.</p>
        </section>

        {formElements.length > 0 && <section className="mcdf-pdf-section">
          <div className="mcdf-pdf-section-title">Interactive form fields</div>
          <label className="mcdf-pdf-label">Form field</label>
          <select value={formFieldId} onChange={(event) => setFormFieldId(event.target.value)}>
            <option value="">Choose form field…</option>
            {formElements.map((field) => <option key={field.id} value={field.id}>{field.name} · {field.fieldType}</option>)}
          </select>
          {selectedForm && selectedForm.type === 'form-field' && <>
            <label className="mcdf-pdf-label">Value · {selectedForm.name}</label>
            {selectedForm.fieldType === 'checkbox' ? <label className="mcdf-pdf-check"><input type="checkbox" checked={formDraft === true} onChange={(event) => setFormDraft(event.target.checked)} /> Checked</label>
              : selectedForm.fieldType === 'dropdown' || selectedForm.fieldType === 'radio' ? <select value={String(formDraft)} onChange={(event) => setFormDraft(event.target.value)}><option value="">Select value…</option>{(selectedForm.options ?? []).map((option) => <option key={option} value={option}>{option}</option>)}</select>
              : selectedForm.fieldType === 'text' ? <input type="text" value={String(formDraft)} onChange={(event) => setFormDraft(event.target.value)} />
              : <p className="mcdf-pdf-help">List fields are preserved but not editable in this version.</p>}
            <button className="mcdf-pdf-primary" type="button" disabled={busy || selectedForm.readOnly || formDraft === (selectedForm.value ?? (selectedForm.fieldType === 'checkbox' ? false : '')) || selectedForm.fieldType === 'list'} onClick={() => void saveFormField()}>{busy ? 'Working…' : 'Apply form value'}</button>
            {selectedForm.required && <p className="mcdf-pdf-help">Required field</p>}
            {selectedForm.readOnly && <p className="mcdf-pdf-help">Read-only field</p>}
          </>}
          <p className="mcdf-pdf-help">Form values are written to the copied PDF; the source file remains unchanged.</p>
        </section>}

        <section className="mcdf-pdf-section">
          <div className="mcdf-pdf-section-title">Source preservation</div>
          <label className="mcdf-pdf-check"><input type="checkbox" checked={whiteMask} onChange={(event) => setWhiteMask(event.target.checked)} /> Cover original text with white masks</label>
          <p className="mcdf-pdf-help">Off by default: edited text is overlaid and original text remains underneath. White masks can cover artwork or colored backgrounds; review every page before export.</p>
        </section>

        {warnings.length > 0 && <section className="mcdf-pdf-warnings"><strong>Render review</strong>{warnings.map((warning, index) => <p key={index}>{warning}</p>)}</section>}
        {error && <div className="mcdf-pdf-error" role="alert">{error}</div>}

        <footer className="mcdf-pdf-actions">
          <button type="button" onClick={() => setRefreshToken((value) => value + 1)} disabled={busy}><RefreshCw size={14} /> Refresh preview</button>
          <button type="button" onClick={downloadPdf} disabled={busy || !renderedBytes}><Download size={14} /> Export edited PDF</button>
        </footer>
      </aside>
      <main className="mcdf-pdf-preview">
        <div className="mcdf-pdf-preview-toolbar"><span>{contents ? `${contents.document.pages.length} pages · ${contents.document.revisions.length} revisions` : 'Opening original PDF…'}</span><span>{busy ? 'Updating preview…' : 'Preview of the rendered PDF copy'}</span></div>
        {previewUrl ? <iframe key={previewUrl} src={previewUrl + '#toolbar=1&navpanes=0'} title="Edited PDF preview" /> : <div className="mcdf-pdf-empty">{error || 'Loading PDF preview…'}</div>}
      </main>
    </div>
  );
}
