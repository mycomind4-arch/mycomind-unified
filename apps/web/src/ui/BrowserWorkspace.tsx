import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, Globe, MousePointer2, RefreshCw, Search, X, Send, MessageCircle } from 'lucide-react';

type BrowserStatus = { open: boolean; url: string; title: string; loading?: boolean };
type BrowserTab = { index: number; url: string; title: string; active: boolean };
type ChatGPTStatus = { supported: boolean; signedIn: boolean; canSend: boolean; reason?: string };
type BrowserInspection = { url: string; title: string; text: string; links: { text: string; href: string; downloadable: boolean }[]; inputs: { tag: string; type: string; name: string; placeholder: string; text: string; selector: string }[] };

export function BrowserWorkspace() {
  const [status, setStatus] = useState<BrowserStatus>({ open: false, url: '', title: '' });
  const [tabs, setTabs] = useState<BrowserTab[]>([]);
  const [address, setAddress] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [tick, setTick] = useState(0);
  const [inspection, setInspection] = useState<BrowserInspection | null>(null);
  const [showInspector, setShowInspector] = useState(false);
  const [downloadRoots, setDownloadRoots] = useState<{ id: string; path: string }[]>([]);
  const [downloadRootId, setDownloadRootId] = useState('');
  const [notice, setNotice] = useState('');
  const [chatMessage, setChatMessage] = useState('');
  const [chatGPTStatus, setChatGPTStatus] = useState<ChatGPTStatus>({ supported: false, signedIn: false, canSend: false });
  const viewportRef = useRef<HTMLDivElement>(null);

  const refreshStatus = useCallback(async () => {
    try {
      const response = await fetch('/api/browser/status');
      const data = await response.json();
      if (response.ok) {
        setStatus(data);
        if (data.url && data.url !== 'about:blank') setAddress(data.url);
      }
    } catch { /* server may still be starting */ }
  }, []);

  const refreshTabs = useCallback(async () => {
    try {
      const response = await fetch('/api/browser/tabs');
      const data = await response.json();
      if (response.ok) setTabs(data.tabs || []);
    } catch { /* server may still be starting */ }
  }, []);

  const act = useCallback(async (path: string, body?: Record<string, unknown>) => {
    setBusy(true);
    setError('');
    try {
      setNotice('');
      const response = await fetch('/api/browser/' + path, {
        method: path === 'status' || path === 'tabs' || path === 'inspect' || path === 'screenshot' ? 'GET' : 'POST',
        headers: body ? { 'content-type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined
      });
      const data = path === 'screenshot' ? null : await response.json();
      if (!response.ok) throw new Error(data?.error || 'Browser action failed.');
      if (data?.open !== undefined) setStatus(data);
      if (path === 'inspect') { setInspection(data); setShowInspector(true); }
      if (path === 'download' && data?.downloaded) setNotice('Saved ' + data.filename + ' (' + data.bytes + ' bytes).');
      setTick(value => value + 1);
      void refreshStatus();
      void refreshTabs();
      return data;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Browser action failed.');
      return null;
    } finally { setBusy(false); }
  }, [refreshStatus, refreshTabs]);

  useEffect(() => {
    void refreshStatus();
    void refreshTabs();
    void fetch('/api/filesystem/roots').then(response => response.json()).then(data => {
      const roots = (data.roots || []).filter((root: { id: string; path: string; access: string }) => root.access === 'read-write');
      setDownloadRoots(roots);
      setDownloadRootId(current => current || roots[0]?.id || '');
    }).catch(() => undefined);
  }, [refreshStatus, refreshTabs]);
  const isChatGPT = /^https?:\/\/(chatgpt\.com|www\.chatgpt\.com|chat\.openai\.com)(\/|$)/i.test(status.url);
  useEffect(() => {
    if (!isChatGPT) {
      setChatGPTStatus({ supported: false, signedIn: false, canSend: false });
      return;
    }
    let active = true;
    const check = () => fetch('/api/browser/chatgpt/status').then(response => response.json()).then(data => {
      if (active) setChatGPTStatus(data);
    }).catch(() => undefined);
    void check();
    const timer = window.setInterval(() => { void check(); }, 5000);
    return () => { active = false; window.clearInterval(timer); };
  }, [isChatGPT, tick]);

  async function openChatGPT() {
    setAddress('https://chatgpt.com');
    await act('open', { url: 'https://chatgpt.com' });
  }

  async function sendToChatGPT(event: React.FormEvent) {
    event.preventDefault();
    if (!chatMessage.trim() || !chatGPTStatus.canSend || busy) return;
    const message = chatMessage;
    const result = await act('chatgpt/send', { message });
    if (result?.sent && result?.confirmed) {
      setChatMessage('');
      setNotice('Message submitted to ChatGPT.');
      void refreshStatus();
    }
  }

  useEffect(() => {
    if (!status.open) return;
    const timer = window.setInterval(() => setTick(value => value + 1), 1400);
    const statusTimer = window.setInterval(() => { void refreshStatus(); void refreshTabs(); }, 5000);
    return () => { window.clearInterval(timer); window.clearInterval(statusTimer); };
  }, [status.open, refreshStatus, refreshTabs]);

  async function navigate(event?: React.FormEvent) {
    event?.preventDefault();
    const result = await act(status.open ? 'navigate' : 'open', { url: address });
    if (result?.url) setAddress(result.url);
  }

  function clickViewport(event: React.MouseEvent<HTMLImageElement>) {
    const image = event.currentTarget;
    viewportRef.current?.focus();
    const rect = image.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = Math.round((event.clientX - rect.left) * 1360 / rect.width);
    const y = Math.round((event.clientY - rect.top) * 820 / rect.height);
    void act('action', { action: 'click', x, y });
  }

  function scrollViewport(event: React.WheelEvent<HTMLDivElement>) {
    event.preventDefault();
    void act('action', { action: 'scroll', deltaX: event.deltaX, deltaY: event.deltaY });
  }

  function keyViewport(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key.length === 1) {
      event.preventDefault();
      void act('action', { action: 'type', text: event.key });
    } else if (['Enter','Backspace','Tab','Escape','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','PageUp','PageDown','Home','End'].includes(event.key)) {
      event.preventDefault();
      void act('action', { action: 'press', key: event.key });
    }
  }

  return <section className="embedded-browser">
    <header className="embedded-browser-head">
      <div><div className="embedded-browser-kicker"><Globe size={13}/> MYCOMIND BROWSER</div><h1>Browser</h1><p>A browser session MycoMind can see and control, right inside its workspace.</p></div>
      <div className={'embedded-browser-state ' + (status.open ? 'online' : '')}><i/>{status.open ? 'Session active' : 'No active session'}</div>
    </header>
    <div className="embedded-browser-toolbar">
      <button title="Back" disabled={!status.open || busy} onClick={() => void act('action', { action: 'back' })}><ArrowLeft size={16}/></button>
      <button title="Forward" disabled={!status.open || busy} onClick={() => void act('action', { action: 'forward' })}><ArrowRight size={16}/></button>
      <button title="Reload" disabled={!status.open || busy} onClick={() => void act('action', { action: 'reload' })}><RefreshCw size={15}/></button>
      <form onSubmit={navigate}><Globe size={15}/><input aria-label="Browser address" value={address} onChange={event => setAddress(event.target.value)} placeholder="Search or enter a website address"/><button type="submit" disabled={busy || !address.trim()}><ArrowUpRight size={15}/></button></form>
      <button title="Open ChatGPT" onClick={() => void openChatGPT()} disabled={busy}><MessageCircle size={15}/> ChatGPT</button>
      <button title="Inspect page for MycoMind" disabled={!status.open || busy} onClick={() => void act('inspect')}><Search size={15}/></button>
      <button title="Close browser session" disabled={!status.open || busy} onClick={() => void act('close')}><X size={15}/></button>
    </div>
    {isChatGPT ? <form className="embedded-browser-chatgpt-compose" onSubmit={sendToChatGPT}>
      <textarea aria-label="Message ChatGPT" value={chatMessage} onChange={event => setChatMessage(event.target.value)} placeholder={chatGPTStatus.canSend ? "Write a message to ChatGPT…" : (chatGPTStatus.reason || "Sign in to ChatGPT in this browser session…")} maxLength={20000} rows={2} disabled={!chatGPTStatus.canSend || busy}/>
      <div className="embedded-browser-chatgpt-actions"><span>{chatGPTStatus.canSend ? "Signed in · messages are sent through ChatGPT" : (chatGPTStatus.reason || "Checking ChatGPT session…")}</span><button type="submit" disabled={!chatGPTStatus.canSend || !chatMessage.trim() || busy}><Send size={14}/> Send</button></div>
    </form> : null}
    <div className="embedded-browser-tabs">{tabs.length ? tabs.map(tab => <div className={'embedded-browser-tab ' + (tab.active ? 'active' : '')} key={tab.index}><button className="embedded-browser-tab-select" onClick={() => void act('switch-tab', { index: tab.index })}><span className="embedded-browser-tab-dot"/><span>{tab.title || 'New tab'}</span></button><button className="embedded-browser-tab-close" title="Close tab" onClick={() => void act('close-tab', { index: tab.index })}>×</button></div>) : <span className="embedded-browser-no-tabs">No tabs open</span>}<button className="embedded-browser-new-tab" title="New tab" onClick={() => void act('new-tab')}><span>+</span></button></div>
    {error ? <div className="embedded-browser-error">{error}</div> : null}
    {notice ? <div className="embedded-browser-notice" role="status">{notice}</div> : null}
    <div className="embedded-browser-layout">
      <div className="embedded-browser-screen" ref={viewportRef} tabIndex={0} onWheel={scrollViewport} onKeyDown={keyViewport}>
        {status.open ? <img key={tick} src={'/api/browser/screenshot?v=' + tick} alt="Live embedded browser viewport. Click the page to interact; scroll to move through it." onClick={clickViewport} draggable={false}/> : <div className="embedded-browser-empty"><Globe size={34}/><b>Your browser is ready</b><span>Enter a website above, or ask MycoMind to open one.</span><button onClick={() => { setAddress('https://www.google.com'); void act('open', { url: 'https://www.google.com' }); }}>Open web search</button></div>}
        {busy ? <div className="embedded-browser-working">Working…</div> : null}
      </div>
      {showInspector && inspection ? <aside className="embedded-browser-inspector"><div><b>Page inspection</b><button onClick={() => setShowInspector(false)}><X size={14}/></button></div><h3>{inspection.title}</h3><p>{inspection.url}</p><label className="embedded-browser-download-target">Save downloads to <select aria-label="Download destination" value={downloadRootId} onChange={event => setDownloadRootId(event.target.value)}><option value="">Choose approved folder</option>{downloadRoots.map(root => <option key={root.id} value={root.id}>{root.path.split('/').filter(Boolean).slice(-2).join('/')}</option>)}</select></label>{downloadRoots.length===0?<small>Approve a read-write folder in Workspace settings to enable downloads.</small>:null}<details open><summary>Page text</summary><pre>{inspection.text}</pre></details><details><summary>Links ({inspection.links.length})</summary>{inspection.links.map((link, index) => <div className="embedded-browser-inspected-link" key={index}><a href={link.href} target="_blank" rel="noreferrer">{link.text || link.href}</a>{link.downloadable?<button disabled={!downloadRootId || busy} onClick={() => void act('download', { url: link.href, rootId: downloadRootId })}>Download</button>:null}</div>)}</details><details><summary>Form controls ({inspection.inputs.length})</summary>{inspection.inputs.map((input,index)=><div className="embedded-browser-control" key={index}><b>{input.tag} · {input.type}</b><small>{input.selector || input.name || input.placeholder || input.text || 'No selector available'}</small></div>)}</details></aside> : null}
    </div>
    <footer className="embedded-browser-foot"><span><MousePointer2 size={13}/> Click the page to interact · scroll to move</span><span>Shared agent session · local Chrome</span></footer>
  </section>;
}
