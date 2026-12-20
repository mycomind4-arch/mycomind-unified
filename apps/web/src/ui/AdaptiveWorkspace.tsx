import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
const BookStudio = lazy(() => import('./BookStudio').then(module => ({ default: module.BookStudio })));
import { MarketingWorkspace } from './MarketingWorkspace';
import { SoundscapeStudio } from './SoundscapeStudio';
import { BookOpen, Boxes, Clapperboard, Code2, Image, LayoutDashboard, PanelLeftClose, PanelRightClose, Plus, Sparkles, Upload, X } from 'lucide-react';

type Mode = 'writing' | 'image' | 'video' | 'development' | 'marketing' | 'soundscape';
type Asset = { file: File; url: string; kind: 'video' | 'audio' | 'image' };

type Props = {
  compact?: boolean;
  projectName?: string;
  hasProject: boolean;
  onOpenBookStudio: () => void;
  onOpenProjectBuilder: () => void;
  projectId?: string;
  model?: string;
  connected?: boolean;
  onOpenPlugins?: () => void;
  taskPrompt?: string;
  workspaceSignal?: string;
  preview?: { status: 'installing'|'starting'|'ready'|'failed'|'stopping'|'stopped'; url: string | null; error: string | null; logs: string[] } | null;
  previewBusy?: boolean;
  onStartPreview?: () => void;
  onStopPreview?: () => void;
};

const modeInfo: Record<Mode, { label: string; title: string; subtitle: string; icon: typeof BookOpen; panels: string[] }> = {
  writing: { label: 'Writing', title: 'Writing studio', subtitle: 'Plan, draft, research and refine long-form work.', icon: BookOpen, panels: ['Manuscript', 'Outline', 'Research', 'Notes'] },
  image: { label: 'Image creation', title: 'Image studio', subtitle: 'Organize prompts, visual references and generated assets.', icon: Image, panels: ['Prompt studio', 'Reference board', 'Gallery', 'Settings'] },
  video: { label: 'Video editing', title: 'Video studio', subtitle: 'Bring footage, audio, preview and timeline planning into one workspace.', icon: Clapperboard, panels: ['Preview', 'Timeline', 'Media bin', 'Audio', 'Export'] },
  development: { label: 'App development', title: 'Development studio', subtitle: 'Keep your project, files, preview and build workflow together.', icon: Code2, panels: ['Project', 'Files', 'Preview', 'Agent activity'] },
  marketing: { label: 'Marketing', title: 'Marketing studio', subtitle: 'Research markets, shape positioning and build campaigns.', icon: Sparkles, panels: ['Strategy', 'Research', 'Campaigns'] },
  soundscape: { label: 'Soundscape', title: 'Soundscape studio', subtitle: 'Plan, produce and quality-check long-form video and audio.', icon: Clapperboard, panels: ['Production brief', 'Pipeline', 'Render test'] },
};

const defaults: Record<Mode, string[]> = {
  writing: ['Manuscript', 'Outline', 'Research', 'Notes'],
  image: ['Prompt studio', 'Reference board', 'Gallery', 'Settings'],
  video: ['Preview', 'Timeline', 'Media bin', 'Audio', 'Export'],
  development: ['Project', 'Files', 'Preview', 'Agent activity'],
  marketing: ['Strategy', 'Research', 'Campaigns'],
  soundscape: ['Production brief', 'Pipeline', 'Render test'],
};

export function AdaptiveWorkspace({ compact = false, projectName, hasProject, onOpenBookStudio, onOpenProjectBuilder, projectId = 'global', model = '', connected = false, onOpenPlugins = () => {}, taskPrompt = '', workspaceSignal = '', preview = null, previewBusy = false, onStartPreview = () => {}, onStopPreview = () => {} }: Props) {
  const [mode, setMode] = useState<Mode>(() => {
    const saved = window.localStorage.getItem('mycomind.adaptive.mode');
    return saved && saved in modeInfo ? saved as Mode : 'writing';
  });
  const [railCollapsed, setRailCollapsed] = useState(() => window.localStorage.getItem('mycomind.adaptive.rail') === '1');
  const [contextOpen, setContextOpen] = useState(() => !compact && window.localStorage.getItem('mycomind.adaptive.context') !== '0');
  const [visible, setVisible] = useState<string[]>(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem('mycomind.adaptive.panels.' + mode) || 'null');
      return Array.isArray(saved) ? saved.filter((panel: string) => defaults[mode].includes(panel)) : defaults[mode];
    } catch { return defaults[mode]; }
  });
  const [task, setTask] = useState('');
  const [bookStudioOpen, setBookStudioOpen] = useState(false);
  const [notes, setNotes] = useState(() => window.localStorage.getItem('mycomind.adaptive.notes') || '');
  const [prompt, setPrompt] = useState('');
  const [videoAssets, setVideoAssets] = useState<Asset[]>([]);
  const [imageAssets, setImageAssets] = useState<Asset[]>([]);
  const assetUrls = useRef<string[]>([]);
  const videoPreview = useMemo(() => videoAssets.find(asset => asset.kind === 'video'), [videoAssets]);

  useEffect(() => { window.localStorage.setItem('mycomind.adaptive.mode', mode); }, [mode]);
  useEffect(() => {
    const value = taskPrompt.toLowerCase();
    if (!value) return;
    if (/soundscape|ambience|ambient|rainforest|relaxation audio/.test(value)) changeMode('soundscape');
    else if (/marketing|campaign|seo|keywords|lead generation|brand strategy/.test(value)) changeMode('marketing');
    else if (/video|film|footage|clip|timeline|montage|reel/.test(value)) changeMode('video');
    else if (/image|picture|illustration|graphic|visual|logo/.test(value)) changeMode('image');
    else if (/book|write|chapter|manuscript|novel|article|kdp/.test(value)) { changeMode('writing'); if (compact) setBookStudioOpen(true); }
    else if (/app|website|code|software|build|develop/.test(value)) changeMode('development');
  }, [taskPrompt]);
  useEffect(() => {
    const value = workspaceSignal.toLowerCase();
    if (!value) return;
    if (/soundscape|audio production|ambience/.test(value)) changeMode('soundscape');
    else if (/marketing|campaign|seo specialist/.test(value)) changeMode('marketing');
    else if (/video|film|timeline|media/.test(value)) changeMode('video');
    else if (/image|visual|illustration|graphic/.test(value)) changeMode('image');
    else if (/writer|manuscript|book|editorial/.test(value)) changeMode('writing');
    else if (/developer|command_execution|file_change|frontend|software|code/.test(value)) changeMode('development');
  }, [workspaceSignal]);
  useEffect(() => { window.localStorage.setItem('mycomind.adaptive.rail', railCollapsed ? '1' : '0'); }, [railCollapsed]);
  useEffect(() => { window.localStorage.setItem('mycomind.adaptive.context', contextOpen ? '1' : '0'); }, [contextOpen]);
  useEffect(() => { window.localStorage.setItem('mycomind.adaptive.panels.' + mode, JSON.stringify(visible)); }, [mode, visible]);
  useEffect(() => { window.localStorage.setItem('mycomind.adaptive.notes', notes); }, [notes]);
  useEffect(() => () => { assetUrls.current.forEach(url => URL.revokeObjectURL(url)); }, []);

  function changeMode(next: Mode) {
    setMode(next);
    try {
      const saved = JSON.parse(window.localStorage.getItem('mycomind.adaptive.panels.' + next) || 'null');
      setVisible(Array.isArray(saved) ? saved.filter((panel: string) => defaults[next].includes(panel)) : defaults[next]);
    } catch { setVisible(defaults[next]); }
  }

  function adaptFromTask() {
    const value = task.toLowerCase();
    if (/soundscape|ambience|ambient|rainforest|relaxation audio/.test(value)) changeMode('soundscape');
    else if (/marketing|campaign|seo|keywords|lead generation|brand strategy/.test(value)) changeMode('marketing');
    else if (/video|film|footage|clip|timeline|montage|reel/.test(value)) changeMode('video');
    else if (/image|picture|illustration|graphic|visual|logo/.test(value)) changeMode('image');
    else if (/book|write|chapter|manuscript|novel|article/.test(value)) changeMode('writing');
    else if (/app|website|code|software|build|develop/.test(value)) changeMode('development');
  }

  function addAssets(files: FileList | null, kind: 'video' | 'image') {
    if (!files) return;
    const next = Array.from(files).slice(0, 20).map(file => ({
      file,
      url: URL.createObjectURL(file),
      kind: kind === 'image' ? 'image' : file.type.startsWith('video/') ? 'video' : file.type.startsWith('audio/') ? 'audio' : 'image',
    } as Asset));
    assetUrls.current.push(...next.map(asset => asset.url));
    if (kind === 'video') setVideoAssets(current => [...current, ...next].slice(0, 40));
    else setImageAssets(current => [...current, ...next].slice(0, 40));
  }

  function panelVisible(name: string) { return visible.includes(name); }
  function togglePanel(name: string) { setVisible(current => current.includes(name) ? current.filter(item => item !== name) : [...current, name]); }
  const info = modeInfo[mode];

  return <section className={"adaptive-workspace-page" + (compact ? " adaptive-compact" : "")}>
    <header className="adaptive-head">
      <div><div className="adaptive-eyebrow"><Sparkles size={12}/> MYCOMIND / ADAPTIVE WORKSPACE</div><h1>{info.title}</h1><p>{info.subtitle}</p></div>
      <div className="adaptive-head-controls">
        <label className="adaptive-mode-label" htmlFor="adaptive-mode-select">WORKSPACE</label>
        <select id="adaptive-mode-select" value={mode} onChange={event => changeMode(event.target.value as Mode)}>
          {Object.entries(modeInfo).map(([key, value]) => <option key={key} value={key}>{value.label}</option>)}
        </select>
        <button className="adaptive-icon-control" onClick={() => setContextOpen(value => !value)} title="Toggle workspace panels"><PanelRightClose size={15}/></button>
      </div>
    </header>
    {!compact && <div className={'adaptive-taskbar' + (railCollapsed ? ' rail-is-collapsed' : '')}>
      <input value={task} onChange={event => setTask(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') adaptFromTask(); }} placeholder="Describe what you're working on…" aria-label="Describe your task"/>
      <button onClick={adaptFromTask}><Sparkles size={14}/> Adapt workspace</button>
    </div>}
    <div className={'adaptive-workspace-layout' + (railCollapsed ? ' rail-is-collapsed' : '') + (!contextOpen ? ' context-is-hidden' : '')}>
      <nav className="adaptive-workspace-rail" aria-label="Workspace navigation">
        <button className="adaptive-icon-control rail-toggle" onClick={() => setRailCollapsed(value => !value)} title={railCollapsed ? 'Expand navigation' : 'Collapse navigation'}><PanelLeftClose size={15}/></button>
        {Object.entries(modeInfo).map(([key, value]) => { const Icon = value.icon; return <button key={key} className={'adaptive-mode-item' + (mode === key ? ' active' : '')} onClick={() => changeMode(key as Mode)} title={value.label}><Icon size={16}/><span>{value.label}</span></button>; })}
        <div className="adaptive-rail-foot"><i/> LOCAL WORKSPACE</div>
      </nav>
      <main className="adaptive-workspace-main">
        {mode === 'writing' ? (bookStudioOpen ? <section className="adaptive-book-studio"><div className="adaptive-book-studio-head"><div><b>Book Studio</b><span>Manuscript editor · chat stays open beside this workspace</span></div><button className="adaptive-icon-control" onClick={() => setBookStudioOpen(false)} aria-label="Close Book Studio"><X size={14}/></button></div><Suspense fallback={<div className="adaptive-card">Loading Book Studio…</div>}><BookStudio/></Suspense></section> : <div className="adaptive-card-grid">
          {panelVisible('Manuscript') && <section className="adaptive-card adaptive-card-feature"><div className="adaptive-card-heading"><BookOpen size={16}/><h2>Manuscript workspace</h2></div><p>Open the integrated Book Studio for chapter editing, manuscript structure and publishing preparation without leaving this conversation.</p><button className="adaptive-primary-action" onClick={() => setBookStudioOpen(true)}>Open Book Studio</button></section>}
          {panelVisible('Outline') && <section className="adaptive-card"><div className="adaptive-card-heading"><Boxes size={16}/><h2>Outline</h2></div><p>Manage chapters and manuscript structure in the integrated editor.</p></section>}
          {panelVisible('Research') && <section className="adaptive-card"><div className="adaptive-card-heading"><Sparkles size={16}/><h2>Research desk</h2></div><p>Research tools and source-linked notes can be added here as connected capabilities.</p></section>}
          {panelVisible('Notes') && <section className="adaptive-card"><div className="adaptive-card-heading"><BookOpen size={16}/><h2>Workspace notes</h2></div><textarea value={notes} onChange={event => setNotes(event.target.value)} placeholder="Capture ideas, questions and next steps…"/></section>}
        </div>) : null}
        {mode === 'image' ? <div className="adaptive-card-grid">
          {panelVisible('Prompt studio') && <section className="adaptive-card adaptive-card-feature"><div className="adaptive-card-heading"><Image size={16}/><h2>Prompt studio</h2></div><textarea value={prompt} onChange={event => setPrompt(event.target.value)} placeholder="Describe the image you want to create…"/><p className="adaptive-muted">Prompt workspace only. Image generation is not connected in this local editor yet.</p></section>}
          {panelVisible('Reference board') && <section className="adaptive-card"><div className="adaptive-card-heading"><Upload size={16}/><h2>Reference board</h2></div><label className="adaptive-upload"><input type="file" accept="image/*" multiple onChange={event => addAssets(event.target.files, 'image')}/><Upload size={15}/> Add reference images</label><div className="adaptive-asset-grid">{imageAssets.map((asset, index) => <img key={asset.url} src={asset.url} alt={asset.file.name} title={asset.file.name}/>)}</div></section>}
          {panelVisible('Gallery') && <section className="adaptive-card"><div className="adaptive-card-heading"><Image size={16}/><h2>Gallery</h2></div><p>{imageAssets.length ? imageAssets.length + ' local reference image(s) loaded.' : 'Your reference and generated images will appear here.'}</p></section>}
          {panelVisible('Settings') && <section className="adaptive-card"><div className="adaptive-card-heading"><Boxes size={16}/><h2>Generation settings</h2></div><p className="adaptive-muted">Provider, model and output controls will appear when an image provider is connected.</p></section>}
        </div> : null}
        {mode === 'video' ? <div className="adaptive-card-grid video-workspace-grid">
          {panelVisible('Preview') && <section className="adaptive-card adaptive-card-feature adaptive-video-card"><div className="adaptive-card-heading"><Clapperboard size={16}/><h2>Preview monitor</h2></div>{videoPreview ? <video controls preload="metadata" src={videoPreview.url}/> : <div className="adaptive-video-placeholder">Import a video to preview it here.</div>}</section>}
          {panelVisible('Media bin') && <section className="adaptive-card"><div className="adaptive-card-heading"><Upload size={16}/><h2>Media bin</h2></div><label className="adaptive-upload"><input type="file" accept="video/*,audio/*,image/*" multiple onChange={event => addAssets(event.target.files, 'video')}/><Upload size={15}/> Import media</label><div className="adaptive-asset-list">{videoAssets.map(asset => <div key={asset.url}><span>{asset.kind === 'video' ? '▶' : asset.kind === 'audio' ? '♫' : '▧'}</span><b>{asset.file.name}</b><small>{Math.max(1, Math.round(asset.file.size / 1024))} KB</small></div>)}</div></section>}
          {panelVisible('Timeline') && <section className="adaptive-card adaptive-card-wide"><div className="adaptive-card-heading"><Boxes size={16}/><h2>Timeline overview</h2></div><div className="adaptive-timeline-ruler"><span>00:00</span><span>00:15</span><span>00:30</span><span>00:45</span><span>01:00</span></div>{['VIDEO 1','VIDEO 2','AUDIO 1','AUDIO 2'].map((track, index) => <div className="adaptive-track" key={track}><span>{track}</span><div>{videoAssets[index] ? <b>{videoAssets[index].file.name}</b> : <small>Drop media into this track (editing engine not connected)</small>}</div></div>)}</section>}
          {panelVisible('Audio') && <section className="adaptive-card"><div className="adaptive-card-heading"><Boxes size={16}/><h2>Audio</h2></div><p>Audio assets can be imported and previewed from the media bin. Mixing and effects are not connected yet.</p></section>}
          {panelVisible('Export') && <section className="adaptive-card"><div className="adaptive-card-heading"><Boxes size={16}/><h2>Export</h2></div><p>Rendering/export is not connected yet. The editor will not claim to export until a render engine is integrated and verified.</p></section>}
        </div> : null}
        {mode === 'development' ? <div className="adaptive-card-grid">
          {panelVisible('Project') && <section className="adaptive-card adaptive-card-feature"><div className="adaptive-card-heading"><Code2 size={16}/><h2>Active project</h2></div><h3>{projectName || 'No project selected'}</h3><p>{hasProject ? 'Continue building in the existing Unified project workspace.' : 'Choose a project from the sidebar to connect the development workspace.'}</p><button className="adaptive-primary-action" onClick={onOpenProjectBuilder} disabled={!hasProject}>Open project workspace</button></section>}
          {panelVisible('Files') && <section className="adaptive-card"><div className="adaptive-card-heading"><Boxes size={16}/><h2>Project files</h2></div><p>Use the integrated file browser and editor inside the project workspace.</p></section>}
          {panelVisible('Preview') && <section className="adaptive-card adaptive-card-feature adaptive-live-preview"><div className="adaptive-card-heading"><LayoutDashboard size={16}/><h2>Live app preview</h2><span className={'preview-state ' + (preview?.status || 'stopped')}>{preview?.status || 'not started'}</span></div>{preview?.status === 'ready' && preview.url ? <><iframe className="adaptive-preview-frame" title={(projectName || 'MycoMind project') + ' live preview'} src={preview.url} sandbox="allow-scripts allow-forms allow-same-origin"/><div className="adaptive-preview-actions"><a className="preview-link" href={preview.url} target="_blank" rel="noreferrer">Open in browser ↗</a><button className="preview-button" onClick={onStopPreview}>Stop preview</button></div></> : <><p>{preview?.error || (preview?.status === 'installing' || preview?.status === 'starting' ? 'Starting the local development server. The preview will appear here when it is ready.' : 'Start the project’s local development server to see changes alongside this conversation.')}</p><button className="adaptive-primary-action" onClick={onStartPreview} disabled={previewBusy || ['installing','starting','stopping'].includes(preview?.status || '')}>{previewBusy || ['installing','starting','stopping'].includes(preview?.status || '') ? 'Starting preview…' : 'Start live preview'}</button>{preview?.logs?.length ? <details className="preview-logs"><summary>Startup logs</summary><pre>{preview.logs.slice(-12).join('\n')}</pre></details> : null}</>}</section>}
          {panelVisible('Agent activity') && <section className="adaptive-card"><div className="adaptive-card-heading"><Sparkles size={16}/><h2>Agent activity</h2></div><p>Agent runs, approvals, checkpoints and verification remain managed by Unified's existing run system.</p></section>}
        </div> : null}
        {mode === 'marketing' ? <MarketingWorkspace projectId={projectId} projectName={projectName || 'MycoMind'} model={model} connected={connected} onOpenPlugins={onOpenPlugins}/> : null}
        {mode === 'soundscape' ? <SoundscapeStudio/> : null}
      </main>
      {contextOpen && <aside className="adaptive-workspace-context"><div className="adaptive-context-heading"><b>Workspace panels</b><button className="adaptive-icon-control" onClick={() => setContextOpen(false)} aria-label="Hide panel controls"><X size={14}/></button></div><p>Show or hide panels in this workspace.</p>{info.panels.map(panel => <label key={panel}><input type="checkbox" checked={panelVisible(panel)} onChange={() => togglePanel(panel)}/><span>{panel}</span></label>)}<button className="adaptive-reset" onClick={() => setVisible(defaults[mode])}><Plus size={13}/> Reset panels</button></aside>}
    </div>
  </section>;
}
