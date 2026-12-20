import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, BookOpen, Boxes, CheckCircle2, ChevronRight, Code2, FileCode2, FolderOpen, Library, Loader2, Package, Puzzle, RefreshCw, Search, ShieldCheck } from 'lucide-react';

type LibraryItem = {
  type: string;
  name: string;
  package?: string;
  category?: string;
  version?: string;
  runtime?: string;
  status?: string;
  path?: string;
  license_status?: string;
  stage_allowed?: boolean;
  stage_mode?: string;
  has_dist?: boolean;
  has_types?: boolean;
};
type LibraryDetail = {
  item?: { name?: string; category?: string; path?: string; kind?: string; license_status?: string; stage_allowed?: boolean; stage_mode?: string };
  component?: { name?: string; package?: string; category?: string; import?: string; sourcePath?: string; sourceFile?: string; manifestFile?: string; runtime?: string; license?: string; status?: string; notes?: string } | null;
  files?: Record<string, string>;
  fileTree?: string[];
};
type Props = { projectName?: string; onOpenPlugins: () => void };

function itemKey(item: LibraryItem) { return [item.type, item.package || '', item.name, item.path || ''].join('::'); }
function parseToolPayload(data: any) {
  const text = data?.result?.content?.find((part: any) => part.type === 'text' && typeof part.text === 'string')?.text;
  if (!text) throw new Error(data?.error || 'The MycoMind library returned an empty response.');
  try { return JSON.parse(text); }
  catch { throw new Error('The MycoMind library returned an unreadable catalog response.'); }
}

export function LibraryWorkspace({ projectName, onOpenPlugins }: Props) {
  const [items, setItems] = useState<LibraryItem[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [selectedKey, setSelectedKey] = useState('');
  const [detail, setDetail] = useState<LibraryDetail | null>(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All categories');
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState('');
  const [detailError, setDetailError] = useState('');

  async function callLibraryTool(name: string, args: Record<string, unknown>) {
    const response = await fetch(`/api/plugins/mycomind-library/tools/${encodeURIComponent(name)}/call`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ arguments: args }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'The MycoMind library tool could not be reached.');
    return parseToolPayload(data);
  }

  async function loadCatalog() {
    setLoading(true);
    setError('');
    try {
      const result = await callLibraryTool('mycomind_library_list', { limit: 200 });
      const nextItems = Array.isArray(result.items) ? result.items as LibraryItem[] : [];
      setItems(nextItems);
      setCategories(Array.isArray(result.categories) ? result.categories : []);
      setSelectedKey(current => nextItems.some(item => itemKey(item) === current) ? current : (nextItems[0] ? itemKey(nextItems[0]) : ''));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load the MycoMind library.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void loadCatalog(); }, []);

  const filteredItems = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return items.filter(item => {
      const matchesCategory = category === 'All categories' || item.category === category;
      const searchable = [item.name, item.package, item.category, item.runtime, item.path, item.type, item.status].filter(Boolean).join(' ').toLowerCase();
      return matchesCategory && (!normalized || searchable.includes(normalized));
    });
  }, [items, query, category]);

  const selectedItem = filteredItems.find(item => itemKey(item) === selectedKey) || items.find(item => itemKey(item) === selectedKey) || null;

  useEffect(() => {
    if (!selectedItem) { setDetail(null); setDetailError(''); return; }
    let active = true;
    setDetailLoading(true);
    setDetailError('');
    setDetail(null);
    callLibraryTool('mycomind_library_inspect', { item: selectedItem.name })
      .then(result => { if (active) setDetail(result as LibraryDetail); })
      .catch(cause => { if (active) setDetailError(cause instanceof Error ? cause.message : 'Could not inspect this library item.'); })
      .finally(() => { if (active) setDetailLoading(false); });
    return () => { active = false; };
  }, [selectedKey]);

  const component = detail?.component;
  const manifest = detail?.files?.[component?.manifestFile || 'package.json'];
  const readme = detail?.files?.['README.md'];
  const selectedStageAllowed = selectedItem?.stage_allowed !== false && detail?.item?.stage_allowed !== false;

  return <main className="library-page">
    <header className="library-header">
      <div>
        <div className="library-eyebrow"><Library size={13}/> MYCOMIND / REUSABLE CAPABILITIES</div>
        <h1>Library</h1>
        <p>Search the existing components, engines and specialist integrations before building something new.</p>
      </div>
      <div className="library-header-meta"><span><Boxes size={14}/>{items.length} catalogued items</span><button className="icon-quiet" onClick={() => void loadCatalog()} disabled={loading} title="Refresh library"><RefreshCw size={15}/></button></div>
    </header>

    <section className="library-toolbar">
      <label className="library-search"><Search size={15}/><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search components, packages, engines…"/><kbd>LOCAL CATALOG</kbd></label>
      <select aria-label="Filter library category" value={category} onChange={event => setCategory(event.target.value)}>
        <option>All categories</option>
        {categories.map(value => <option key={value} value={value}>{value}</option>)}
      </select>
    </section>

    {error ? <section className="library-message error"><AlertCircle size={16}/><span>{error}</span><button className="preview-button" onClick={onOpenPlugins}>Open Plugins</button><button className="text-button" onClick={() => void loadCatalog()}>Retry</button></section> : null}

    <div className="library-layout">
      <section className="library-results">
        <div className="library-results-head"><span>{loading ? 'Loading catalog…' : `${filteredItems.length} matching capabilities`}</span><small>Components · engines · adapters · templates</small></div>
        {loading ? <div className="library-loading"><Loader2 size={18}/> Connecting to the local component library…</div> : filteredItems.length ? <div className="library-item-list">
          {filteredItems.map(item => {
            const active = selectedKey === itemKey(item);
            const Icon = item.type === 'component' ? Puzzle : item.type.toLowerCase().includes('engine') ? Code2 : Package;
            return <button key={itemKey(item)} className={'library-item ' + (active ? 'active' : '')} onClick={() => setSelectedKey(itemKey(item))}>
              <span className="library-item-icon"><Icon size={15}/></span>
              <span className="library-item-copy"><b>{item.name}</b><small>{item.package || item.path || item.type}</small><em>{item.category || 'Other'}</em></span>
              <ChevronRight size={14}/>
            </button>;
          })}
        </div> : <div className="library-empty"><Search size={20}/><b>No matching capabilities</b><span>Try another search term or category.</span><button className="text-button" onClick={() => { setQuery(''); setCategory('All categories'); }}>Clear filters</button></div>}
      </section>

      <aside className="library-detail">
        {!selectedItem ? <div className="library-detail-empty"><FolderOpen size={22}/><b>Select a library item</b><span>Its source, runtime, license and implementation notes will appear here.</span></div> : <>
          <div className="library-detail-top"><div><span className="library-detail-kicker">{selectedItem.type === 'component' ? 'COMPONENT' : (selectedItem.type || 'LIBRARY ITEM').toUpperCase()}</span><h2>{selectedItem.name}</h2><p>{selectedItem.package || selectedItem.path}</p></div><span className="library-status"><CheckCircle2 size={12}/>{selectedItem.status || selectedItem.license_status || 'Catalogued'}</span></div>
          {detailLoading ? <div className="library-loading"><Loader2 size={16}/> Inspecting package details…</div> : detailError ? <div className="library-message error"><AlertCircle size={15}/>{detailError}</div> : detail ? <>
            <div className="library-facts">
              <div><small>Category</small><b>{component?.category || detail.item?.category || selectedItem.category || 'Other'}</b></div>
              <div><small>Runtime</small><b>{component?.runtime || selectedItem.runtime || 'See package details'}</b></div>
              <div><small>License</small><b>{component?.license || detail.item?.license_status || selectedItem.license_status || 'Review required'}</b></div>
              <div><small>Reuse status</small><b>{component?.status || selectedItem.stage_mode || selectedItem.status || 'Inspect before reuse'}</b></div>
            </div>
            {component?.notes ? <div className="library-note"><ShieldCheck size={14}/><span>{component.notes}</span></div> : null}
            {component?.import ? <div className="library-code-block"><div><span>IMPORT</span><button className="text-button" onClick={() => void navigator.clipboard?.writeText(component.import || '')}>Copy</button></div><code>{component.import}</code></div> : null}
            {component?.sourceFile ? <div className="library-code-block"><div><span>SOURCE</span></div><code>{component.sourcePath}/{component.sourceFile}</code></div> : null}
            {manifest ? <details className="library-source-details"><summary><FileCode2 size={13}/> Package manifest</summary><pre>{manifest.slice(0, 9000)}</pre></details> : null}
            {readme ? <details className="library-source-details"><summary><BookOpen size={13}/> README / usage guide</summary><pre>{readme.slice(0, 12000)}</pre></details> : null}
            {detail.fileTree?.length ? <details className="library-source-details"><summary><FolderOpen size={13}/> Source files ({detail.fileTree.length})</summary><div className="library-file-tree">{detail.fileTree.map(file => <code key={file}>{file}</code>)}</div></details> : null}
            <div className="library-stage-note"><ShieldCheck size={15}/><span>{selectedStageAllowed ? 'Catalog inspection is available. Project staging will be enabled after the project-scoped MCP gateway is in place.' : 'This item is marked as pending source or licensing review and cannot be staged automatically.'}</span></div>
          </> : null}
        </>}
      </aside>
    </div>
    <footer className="library-footer"><span>Connected to the local MycoMind Component & Engine Library.</span><span>{projectName ? `Selected project: ${projectName}` : 'No project selected — browsing only'}</span></footer>
  </main>;
}
