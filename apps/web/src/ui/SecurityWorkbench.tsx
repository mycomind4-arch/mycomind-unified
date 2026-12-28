import { useCallback, useEffect, useState } from 'react';
import { Activity, Globe, Laptop, Network, Radar, RefreshCw, ShieldCheck, Terminal, Wifi } from 'lucide-react';

type SecurityStatus = {
  status?: string;
  host?: { hostname?: string; platform?: string; release?: string; architecture?: string };
  tools?: Record<string, { installed?: boolean; integrated?: boolean; versionVerified?: boolean; executionTest?: string; version?: string; path?: string }>;
  browser?: { chromeInstalled?: boolean; isolatedProfile?: string; running?: boolean };
  capabilities?: Record<string, boolean>;
};

export function SecurityWorkbench() {
  const [status,setStatus] = useState<SecurityStatus|null>(null);
  const [busy,setBusy] = useState('');
  const [output,setOutput] = useState<unknown>(null);
  const [site,setSite] = useState('http://127.0.0.1:18080');
  const [scanPath,setScanPath] = useState('~/Projects/MyCoMind-Unified');
  const [host,setHost] = useState('127.0.0.1');
  const [authorizations,setAuthorizations] = useState<Array<{id:string;target:string;ports:number[];tools:string[];activeScanApproved:boolean;expiresAt:string;revokedAt:string|null}>>([]);
  const [events,setEvents] = useState<Array<{id:string;tool:string;target:string;status:string;started_at:string;detail_json:string}>>([]);
  const [approveActiveLabScans,setApproveActiveLabScans] = useState(false);
  const [browserUrl,setBrowserUrl] = useState('http://127.0.0.1:18080');
  const [iface,setIface] = useState('en0');
  const [duration,setDuration] = useState(5);
  const [error,setError] = useState('');

  const refresh = useCallback(async () => {
    try {
      const [response, authorizationResponse, eventResponse] = await Promise.all([fetch('/api/security/status'), fetch('/api/security/authorizations'), fetch('/api/security/events')]);
      const data = await response.json();
      const authorizationData = await authorizationResponse.json();
      const eventData = await eventResponse.json();
      if (!response.ok) throw new Error(data.error || 'Could not load security status.');
      if (!authorizationResponse.ok) throw new Error(authorizationData.error || 'Could not load security authorizations.');
      if (!eventResponse.ok) throw new Error(eventData.error || 'Could not load execution history.');
      setStatus(data);
      setAuthorizations(authorizationData.authorizations || []);
      setEvents(eventData.events || []);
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

  async function approveLabScope() {
    setBusy('authorize'); setError(''); setOutput(null);
    try {
      const response = await fetch('/api/security/authorizations',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({target:'127.0.0.1',ports:[18080,18443,18081,18444],tools:['nmap','site','browser','testssl'],activeScanApproved:true,confirmation:'APPROVE MYCOMIND LAB SCANS'})});
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Authorization was rejected.');
      setOutput(data);
      setApproveActiveLabScans(false);
      await refresh();
    } catch(e) { setError(e instanceof Error ? e.message : 'Could not authorize lab scope.'); }
    finally { setBusy(''); }
  }

  async function revokeLabScope(id:string) {
    setBusy('revoke'); setError('');
    try {
      const response = await fetch('/api/security/authorizations/'+encodeURIComponent(id)+'/revoke',{method:'POST'});
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not revoke authorization.');
      setOutput(data);
      await refresh();
    } catch(e) { setError(e instanceof Error ? e.message : 'Could not revoke authorization.'); }
    finally { setBusy(''); }
  }

  const toolEntries = Object.entries(status?.tools || {});
  const readyCount = toolEntries.filter(([,tool])=>tool.installed).length;
  const integratedCount = toolEntries.filter(([,tool])=>tool.integrated).length;
  const testedCount = toolEntries.filter(([,tool])=>tool.executionTest==='passed').length;
  return <section className="security-workbench">
    <header className="security-head">
      <div><div className="security-eyebrow"><ShieldCheck size={14}/> SYSTEMS & CYBERSECURITY</div><h1>Security Workbench</h1><p>Local-first security operations, browser inspection and evidence collection.</p></div>
      <button className="security-quiet" onClick={()=>void refresh()} disabled={!!busy}><RefreshCw size={14}/> Refresh status</button>
    </header>
    <div className="security-summary">
      <div><span>Host</span><b>{status?.host?.hostname || 'Checking…'}</b><small>{status?.host?.platform || 'macOS'} · {status?.host?.release || '—'}</small></div>
      <div><span>Installed / integrated</span><b>{readyCount} / {integratedCount}</b><small>{toolEntries.length} catalogued · {testedCount} execution-tested</small></div>
      <div><span>Security Browser</span><b>{status?.browser?.running ? 'Running' : 'Ready to launch'}</b><small>Isolated Chromium profile</small></div>
    </div>
    <section className="security-authorization">
      <div className="security-section-heading"><b>Target authorization & active-scan approval</b><span>Local lab only</span></div>
      <p>Network operations are blocked until you explicitly approve this exact scope. Approval expires automatically after two hours and can be revoked at any time.</p>
      <div className="security-auth-scope"><b>127.0.0.1</b><span>TCP 18080 · 18443 · 18081 · 18444</span><span>Nmap · passive HTTP/TLS · testssl · isolated browser</span><small>Loopback-only; no hostnames, CIDR ranges, public destinations or cross-scope redirects.</small></div>
      <label className="security-auth-confirm"><input type="checkbox" checked={approveActiveLabScans} onChange={e=>setApproveActiveLabScans(e.target.checked)}/> I explicitly approve active, non-destructive Nmap scans of these four local lab ports for the next two hours.</label>
      <button onClick={()=>void approveLabScope()} disabled={!!busy || !approveActiveLabScans}>{busy==='authorize'?'Saving approval…':'Approve exact lab scope'}</button>
      {authorizations.length ? <div className="security-auth-list">{authorizations.map(auth=><div className="security-auth-row" key={auth.id}><span><b>{auth.target}</b><small>{auth.ports.join(', ')} · expires {new Date(auth.expiresAt).toLocaleString()}</small></span><span className={auth.revokedAt?'missing':'present'}>{auth.revokedAt?'Revoked':new Date(auth.expiresAt)>new Date()?'Approved':'Expired'}</span>{!auth.revokedAt && new Date(auth.expiresAt)>new Date() ? <button className="secondary" onClick={()=>void revokeLabScope(auth.id)} disabled={!!busy}>Revoke</button> : null}</div>)}</div> : <small>No approved targets. Network operations remain blocked.</small>}
    </section>
    <div className="security-grid">
      <article className="security-card">
        <div className="security-card-title"><Laptop size={16}/><b>Local host audit</b></div>
        <p>Read-only system, network-interface, routing-table and listening-port inventory.</p>
        <div className="security-actions"><button onClick={()=>void run('inventory')} disabled={!!busy}>{busy==='inventory'?'Collecting…':'Collect host inventory'}</button><button className="secondary" onClick={()=>void run('host_audit')} disabled={!!busy}>{busy==='host_audit'?'Auditing…':'Run Lynis host audit'}</button></div>
      </article>
      <article className="security-card">
        <div className="security-card-title"><Terminal size={16}/><b>Code & secret scanning</b></div>
        <p>Gitleaks and Trivy scan local project files without changing source code.</p>
        <input value={scanPath} onChange={e=>setScanPath(e.target.value)} aria-label="Project path"/>
        <div className="security-actions"><button onClick={()=>void run('scan',{path:scanPath})} disabled={!!busy || !scanPath.trim()}>{busy==='scan'?'Scanning…':'Scan project'}</button><button className="secondary" onClick={()=>void run('dependency_scan',{path:scanPath})} disabled={!!busy || !scanPath.trim()}>{busy==='dependency_scan'?'Checking…':'Grype CVE scan'}</button></div>
      </article>
      <article className="security-card">
        <div className="security-card-title"><Globe size={16}/><b>Website & TLS inspection</b></div>
        <p>Passive TLS and HTTP header checks against an explicitly approved IP-literal lab target.</p>
        <input value={site} onChange={e=>setSite(e.target.value)} aria-label="Website URL"/>
        <div className="security-actions"><button onClick={()=>void run('site',{url:site})} disabled={!!busy || !site.trim()}>{busy==='site'?'Inspecting…':'Inspect website'}</button><button className="secondary" onClick={()=>void run('testssl',{host:'127.0.0.1',port:18443})} disabled={!!busy}>{busy==='testssl'?'Testing TLS…':'Run testssl on vulnerable TLS fixture'}</button></div>
      </article>
      <article className="security-card">
        <div className="security-card-title"><Radar size={16}/><b>Network port assessment</b></div>
        <p>Bounded Nmap TCP connect scan of one host. Only assess systems you own or are authorized to test.</p>
        <input value={host} onChange={e=>setHost(e.target.value)} placeholder="127.0.0.1 (approved lab only)" aria-label="Authorized host"/>
        <button onClick={()=>void run('nmap',{host,ports:[18080,18443,18081,18444]})} disabled={!!busy || !host.trim()}>{busy==='nmap'?'Scanning…':'Scan top 100 ports'}</button>
      </article>
      <article className="security-card">
        <div className="security-card-title"><Wifi size={16}/><b>Packet capture</b></div>
        <p>Packet capture remains disabled until a separate interface-specific approval workflow is implemented.</p>
        <div className="security-inline-fields"><input value={iface} onChange={e=>setIface(e.target.value)} aria-label="Network interface"/><select value={duration} onChange={e=>setDuration(Number(e.target.value))}><option value={3}>3 sec</option><option value={5}>5 sec</option><option value={10}>10 sec</option><option value={15}>15 sec</option></select></div>
        <button onClick={()=>void run('capture',{interface:iface,durationSeconds:duration})} disabled>Requires separate approval</button>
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
      {toolEntries.length ? toolEntries.map(([name,tool])=><div className="security-tool-row" key={name}><span className={tool.installed?'present':'missing'}>{tool.installed?'●':'○'}</span><b>{name}</b><span>{tool.version || (tool.installed?'Installed':'Not installed')} · {tool.integrated?'Integrated':'No adapter'} · {tool.executionTest || 'Not tested'}</span></div>) : <div className="security-empty">Checking local tool availability…</div>}
      <small>Installed tools are not automatically elevated. Privileged capture and host-level operations may require macOS permissions.</small>
    </div>
    <div className="security-tool-list"><div className="security-section-heading"><b>Execution history</b><span>{events.length} recent events</span></div>
      {events.length ? events.slice(0,12).map(event=><div className="security-event-row" key={event.id}><span className={event.status==='succeeded'?'present':event.status==='blocked'||event.status==='failed'?'missing':event.status==='partial'?'warning':''}>{event.status}</span><b>{event.tool}</b><span>{event.target}</span><small>{event.started_at ? new Date(event.started_at).toLocaleString() : '—'}</small></div>) : <div className="security-empty">No network execution events recorded yet.</div>}
    </div>
    {error ? <div className="security-error">{error}</div> : null}
    {output ? <div className="security-output"><div className="security-section-heading"><b>Latest result</b><button className="security-quiet" onClick={()=>setOutput(null)}>Clear</button></div><pre>{JSON.stringify(output,null,2)}</pre></div> : null}
  </section>;
}
