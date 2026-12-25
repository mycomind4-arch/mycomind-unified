import { useCallback, useEffect, useState } from 'react';
import { Activity, Globe, Laptop, Network, Radar, RefreshCw, ShieldCheck, Terminal, Wifi } from 'lucide-react';

type SecurityStatus = {
  status?: string;
  host?: { hostname?: string; platform?: string; release?: string; architecture?: string };
  tools?: Record<string, { installed?: boolean; version?: string; path?: string }>;
  browser?: { chromeInstalled?: boolean; isolatedProfile?: string; running?: boolean };
  capabilities?: Record<string, boolean>;
};

export function SecurityWorkbench() {
  const [status,setStatus] = useState<SecurityStatus|null>(null);
  const [busy,setBusy] = useState('');
  const [output,setOutput] = useState<unknown>(null);
  const [site,setSite] = useState('https://example.com');
  const [scanPath,setScanPath] = useState('~/Projects/MyCoMind-Unified');
  const [host,setHost] = useState('');
  const [browserUrl,setBrowserUrl] = useState('https://example.com');
  const [iface,setIface] = useState('en0');
  const [duration,setDuration] = useState(5);
  const [error,setError] = useState('');

  const refresh = useCallback(async () => {
    try {
      const response = await fetch('/api/security/status');
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load security status.');
      setStatus(data);
      setError('');
    } catch (e) { setError(e instanceof Error ? e.message : 'Security status unavailable.'); }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  async function run(action:string,args:Record<string,unknown>={}) {
    setBusy(action); setError(''); setOutput(null);
    try {
      const response = await fetch('/api/security/'+action,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(args)});
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Security action failed.');
      setOutput(data);
      await refresh();
    } catch(e) { setError(e instanceof Error ? e.message : 'Security action failed.'); }
    finally { setBusy(''); }
  }

  const toolEntries = Object.entries(status?.tools || {});
  const readyCount = toolEntries.filter(([,tool])=>tool.installed).length;
  return <section className="security-workbench">
    <header className="security-head">
      <div><div className="security-eyebrow"><ShieldCheck size={14}/> SYSTEMS & CYBERSECURITY</div><h1>Security Workbench</h1><p>Local-first security operations, browser inspection and evidence collection.</p></div>
      <button className="security-quiet" onClick={()=>void refresh()} disabled={!!busy}><RefreshCw size={14}/> Refresh status</button>
    </header>
    <div className="security-summary">
      <div><span>Host</span><b>{status?.host?.hostname || 'Checking…'}</b><small>{status?.host?.platform || 'macOS'} · {status?.host?.release || '—'}</small></div>
      <div><span>Security tools</span><b>{readyCount} / {toolEntries.length || 6}</b><small>Installed and detected locally</small></div>
      <div><span>Security Browser</span><b>{status?.browser?.running ? 'Running' : 'Ready to launch'}</b><small>Isolated Chromium profile</small></div>
    </div>
    <div className="security-grid">
      <article className="security-card">
        <div className="security-card-title"><Laptop size={16}/><b>Local host audit</b></div>
        <p>Read-only system, network-interface, routing-table and listening-port inventory.</p>
        <button onClick={()=>void run('inventory')} disabled={!!busy}>{busy==='inventory'?'Collecting…':'Collect host inventory'}</button>
      </article>
      <article className="security-card">
        <div className="security-card-title"><Terminal size={16}/><b>Code & secret scanning</b></div>
        <p>Gitleaks and Trivy scan local project files without changing source code.</p>
        <input value={scanPath} onChange={e=>setScanPath(e.target.value)} aria-label="Project path"/>
        <button onClick={()=>void run('scan',{path:scanPath})} disabled={!!busy || !scanPath.trim()}>{busy==='scan'?'Scanning…':'Scan project'}</button>
      </article>
      <article className="security-card">
        <div className="security-card-title"><Globe size={16}/><b>Website & TLS inspection</b></div>
        <p>Passive DNS, certificate, response-header and HTTPS configuration checks.</p>
        <input value={site} onChange={e=>setSite(e.target.value)} aria-label="Website URL"/>
        <button onClick={()=>void run('site',{url:site})} disabled={!!busy || !site.trim()}>{busy==='site'?'Inspecting…':'Inspect website'}</button>
      </article>
      <article className="security-card">
        <div className="security-card-title"><Radar size={16}/><b>Network port assessment</b></div>
        <p>Bounded Nmap TCP connect scan of one host. Only assess systems you own or are authorized to test.</p>
        <input value={host} onChange={e=>setHost(e.target.value)} placeholder="example.com or public IP" aria-label="Authorized host"/>
        <button onClick={()=>void run('nmap',{host})} disabled={!!busy || !host.trim()}>{busy==='nmap'?'Scanning…':'Scan top 100 ports'}</button>
      </article>
      <article className="security-card">
        <div className="security-card-title"><Wifi size={16}/><b>Packet capture</b></div>
        <p>Short TShark capture saved to the local Security Workbench folder.</p>
        <div className="security-inline-fields"><input value={iface} onChange={e=>setIface(e.target.value)} aria-label="Network interface"/><select value={duration} onChange={e=>setDuration(Number(e.target.value))}><option value={3}>3 sec</option><option value={5}>5 sec</option><option value={10}>10 sec</option><option value={15}>15 sec</option></select></div>
        <button onClick={()=>void run('capture',{interface:iface,durationSeconds:duration})} disabled={!!busy}>{busy==='capture'?'Capturing…':'Capture packets'}</button>
      </article>
      <article className="security-card">
        <div className="security-card-title"><Activity size={16}/><b>Dedicated Security Browser</b></div>
        <p>Separate visible Chrome/Chromium session. Its cookies, profile and storage are isolated from normal browsing.</p>
        <input value={browserUrl} onChange={e=>setBrowserUrl(e.target.value)} aria-label="Security Browser URL"/>
        <div className="security-actions">
          <button onClick={()=>void run('browserOpen',{url:browserUrl})} disabled={!!busy}>{busy==='browserOpen'?'Opening…':'Open browser'}</button>
          <button className="secondary" onClick={()=>void run('browserInspect')} disabled={!!busy}>Inspect page</button>
          <button className="secondary" onClick={()=>void run('browserScreenshot')} disabled={!!busy}>Screenshot</button>
          <button className="secondary" onClick={()=>void run('browserClose')} disabled={!!busy}>Close</button>
        </div>
      </article>
    </div>
    <div className="security-tool-list"><div className="security-section-heading"><b>Installed toolchain</b><span>{status?.status || 'Checking'}</span></div>
      {toolEntries.length ? toolEntries.map(([name,tool])=><div className="security-tool-row" key={name}><span className={tool.installed?'present':'missing'}>{tool.installed?'●':'○'}</span><b>{name}</b><span>{tool.version || (tool.installed?'Installed':'Not installed')}</span></div>) : <div className="security-empty">Checking local tool availability…</div>}
      <small>Installed tools are not automatically elevated. Privileged capture and host-level operations may require macOS permissions.</small>
    </div>
    {error ? <div className="security-error">{error}</div> : null}
    {output ? <div className="security-output"><div className="security-section-heading"><b>Latest result</b><button className="security-quiet" onClick={()=>setOutput(null)}>Clear</button></div><pre>{JSON.stringify(output,null,2)}</pre></div> : null}
  </section>;
}
