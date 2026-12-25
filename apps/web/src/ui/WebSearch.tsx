import { useState, useEffect, useRef } from 'react';
type Hit = {title:string;url:string;snippet?:string;preview?:string;source:string;duration?:string;published?:string};
type Provider = {name:string;count:number;status:string};
type Kind = 'web'|'images'|'videos';
type SearchSnapshot = {results:Hit[]; providers:Provider[]; page:number; searchedQuery:string; searched:boolean; query:string};
type MediaJob = {id:string;status:string;progress:number;message:string;error?:string;outputPath?:string};
type SearchState = {kind:Kind; snapshots:Partial<Record<Kind,SearchSnapshot>>};
function readSearchState(projectId:string):SearchState {
  try {
    const saved=JSON.parse(localStorage.getItem('mycomind.search.session.'+projectId)||'null');
    if(saved && ['web','images','videos'].includes(saved.kind) && saved.snapshots && typeof saved.snapshots==='object') return saved;
  } catch {}
  return {kind:'web',snapshots:{}};
}
function readFilters(projectId:string) { try { return JSON.parse(localStorage.getItem('mycomind.video.filters.'+projectId) || '{}'); } catch { return {}; } }
function getVideoEmbed(raw:string): {src:string;kind:'embed'|'file'} | null {
  try {
    const u=new URL(raw); if(u.protocol!=='https:' && u.protocol!=='http:') return null;
    const host=u.hostname.toLowerCase().replace(/^www\./,'');
    if(host==='youtube.com' || host==='m.youtube.com' || host==='youtube-nocookie.com') { const id=u.pathname==='/watch'?u.searchParams.get('v'):u.pathname.match(/^\/(?:shorts|live|embed)\/([\w-]{6,})/)?.[1]; return id && /^[\w-]{6,20}$/.test(id)?{src:`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`,kind:'embed'}:null; }
    if(host==='youtu.be') { const id=u.pathname.slice(1).split('/')[0]; return /^[\w-]{6,20}$/.test(id)?{src:`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`,kind:'embed'}:null; }
    if(host==='vimeo.com' || host==='player.vimeo.com') { const id=u.pathname.match(/(?:video\/)?(\d+)/)?.[1]; return id?{src:`https://player.vimeo.com/video/${id}?autoplay=1`,kind:'embed'}:null; }
    if(host==='dailymotion.com' || host==='dai.ly') { const id=u.pathname.match(/^\/video\/([a-zA-Z0-9]+)/)?.[1] || (host==='dai.ly'?u.pathname.slice(1):null); return id?{src:`https://www.dailymotion.com/embed/video/${id}?autoplay=1`,kind:'embed'}:null; }
    if(host==='archive.org') { const id=u.pathname.match(/^\/(?:details|embed)\/([^/?#]+)/)?.[1]; return id?{src:`https://archive.org/embed/${encodeURIComponent(id)}`,kind:'embed'}:null; }
    if(host==='cdn.videodelivery.net' || host.endsWith('.cloudflarestream.com')) { const id=u.pathname.split('/').filter(Boolean)[0]; return id?{src:`https://iframe.videodelivery.net/${encodeURIComponent(id)}`,kind:'embed'}:null; }
    if(/\.(mp4|webm|ogg|ogv)(?:$|\?)/i.test(u.pathname+u.search)) return {src:u.toString(),kind:'file'};
    return null;
  } catch { return null; }
}
export function WebSearch({projectId,onOpenEditor}:{projectId:string;onOpenEditor?:(assetId:string)=>void}) {
  const savedSearch=readSearchState(projectId); const initialFilters=readFilters(projectId);
  const initial=savedSearch.snapshots[savedSearch.kind];
  const [query,setQuery] = useState(initial?.query||''); const [kind,setKind] = useState<Kind>(savedSearch.kind);
  const [results,setResults] = useState<Hit[]>(initial?.results||[]); const [providers,setProviders] = useState<Provider[]>(initial?.providers||[]);
  const [page,setPage] = useState(initial?.page||1); const [searchedQuery,setSearchedQuery] = useState(initial?.searchedQuery||'');
  const [busy,setBusy] = useState(false); const [error,setError] = useState(''); const [searched,setSearched] = useState(initial?.searched||false);
  const [advanced,setAdvanced] = useState(false); const [siteDraft,setSiteDraft] = useState('');
  const [sites,setSites] = useState<string[]>(Array.isArray(initialFilters.sites)?initialFilters.sites:[]); const [timeRange,setTimeRange] = useState(initialFilters.timeRange||'');
  const [duration,setDuration] = useState(initialFilters.duration||''); const [sort,setSort] = useState(initialFilters.sort||'relevance');
  const [selectedVideo,setSelectedVideo] = useState<Hit|null>(null);
  const snapshots=useRef<Partial<Record<Kind,SearchSnapshot>>>({...savedSearch.snapshots});
  const [previewJob,setPreviewJob]=useState<MediaJob|null>(null);
  const [previewError,setPreviewError]=useState('');
  const [previewAsset,setPreviewAsset]=useState('');
  const [downloadNotice,setDownloadNotice]=useState('');
  const [starting,setStarting]=useState(false);
  // Keep each search mode's last results across navigation and page reloads.
  useEffect(()=>{
    snapshots.current[kind]={results,providers,page,searchedQuery,searched,query};
    try {localStorage.setItem('mycomind.search.session.'+projectId,JSON.stringify({kind,snapshots:snapshots.current}));} catch {}
  },[kind,results,providers,page,searchedQuery,searched,query]);
  useEffect(()=>{try {localStorage.setItem('mycomind.video.filters.'+projectId,JSON.stringify({sites,timeRange,duration,sort}));} catch {}},[sites,timeRange,duration,sort]);
  useEffect(()=>{
    if(!previewJob || !['queued','downloading','processing'].includes(previewJob.status)) return;
    const id=previewJob.id; let stopped=false;
    const timer=setInterval(async()=>{try {
      const r=await fetch('/api/media/jobs/'+encodeURIComponent(id)); const data=await r.json();
      if(stopped) return;
      if(!r.ok) throw new Error(data.error||'Could not check preview.');
      const j=data.job as MediaJob; setPreviewJob(j);
      if(j.status==='completed' && j.outputPath) setPreviewAsset('/api/media/assets/'+encodeURIComponent(j.outputPath)+'/file');
      else if(!['queued','downloading','processing'].includes(j.status)) setPreviewError(j.error||j.message||'Preview unavailable.');
    } catch(e) {if(!stopped) {setPreviewError(e instanceof Error?e.message:'Preview unavailable.'); setPreviewJob(null);}}},1000);
    return ()=>{stopped=true;clearInterval(timer);};
  },[previewJob?.id,previewJob?.status]);
  async function queueVideo(hit:Hit,preview=false) {
    if(starting) return;
    setStarting(true); setPreviewError(''); setDownloadNotice('');
    try {
      const r=await fetch('/api/media/download?projectId='+encodeURIComponent(projectId),{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({url:hit.url,quality:preview?'480':'best'})});
      const data=await r.json(); if(!r.ok) throw new Error(data.error||'Could not queue download.');
      if(preview) {setPreviewJob(data.job);setPreviewAsset('');}
      else setDownloadNotice('Download queued in Media Studio.');
    } catch(e) {const message=e instanceof Error?e.message:'Download failed.'; if(preview)setPreviewError(message);else setDownloadNotice(message);}
    finally {setStarting(false);}
  }
  function openVideo(hit:Hit) {
    setPreviewJob(null);setPreviewAsset('');setPreviewError('');setSelectedVideo(hit);
    if(!getVideoEmbed(hit.url)) void queueVideo(hit,true);
  }
  function resetFilters() {setSites([]);setSiteDraft('');setTimeRange('');setDuration('');setSort('relevance');}

  async function search(e: React.FormEvent) {
    e.preventDefault(); if (!query.trim() || busy) return;
    setBusy(true); setError(''); setSearched(false); setResults([]); setProviders([]);
    try {
      const path=kind==='web'?'/api/web-search':'/api/media-search';
      const params=new URLSearchParams({q:query.trim(),kind}); if(kind==='videos'){if(sites.length)params.set('sites',sites.join(','));if(timeRange)params.set('timeRange',timeRange);if(duration)params.set('duration',duration);params.set('sort',sort);}
      const r=await fetch(path+'?'+params.toString());
      const raw=await r.text(); let data:any; try { data=JSON.parse(raw); } catch { throw new Error(`Search service returned an invalid response (${r.status}). Check that the local search service is running and returning JSON.`); } if (!r.ok) throw new Error(data.error || 'Search failed.');
      setResults(data.results || []); setProviders(data.providers || []); setPage(1); setSearchedQuery(query.trim()); setSearched(true);
    } catch(e) { setError(e instanceof Error?e.message:'Search failed.'); }
    finally { setBusy(false); }
  }
  async function loadMore() {
    if (busy || page >= 50) return;
    setBusy(true); setError('');
    try {
      const path=kind==='web'?'/api/web-search':'/api/media-search';
      const params=new URLSearchParams({q:searchedQuery,kind,page:String(page+1)}); if(kind==='videos'){if(sites.length)params.set('sites',sites.join(','));if(timeRange)params.set('timeRange',timeRange);if(duration)params.set('duration',duration);params.set('sort',sort);}
      const r=await fetch(path+'?'+params.toString());
      const raw=await r.text(); let data:any; try { data=JSON.parse(raw); } catch { throw new Error(`Search service returned an invalid response (${r.status}). Check that the local search service is running and returning JSON.`); } if (!r.ok) throw new Error(data.error || 'Search failed.');
      setResults(old=>{const seen=new Set(old.map(h=>h.url)); return [...old,...(data.results || []).filter((h:Hit)=>{if(seen.has(h.url)) return false; seen.add(h.url); return true;})];});
      setProviders(data.providers || []); setPage(page+1);
    } catch(e) {setError(e instanceof Error?e.message:'Search failed.');} finally {setBusy(false);}
  }
  function changeKind(k:Kind) {
    if(k===kind)return;
    snapshots.current[kind]={results,providers,page,searchedQuery,searched,query};
    const saved=snapshots.current[k];
    setKind(k);setResults(saved?.results||[]);setProviders(saved?.providers||[]);setPage(saved?.page||1);
    setSearchedQuery(saved?.searchedQuery||'');setSearched(saved?.searched||false);setQuery(saved?.query||'');setError('');setDownloadNotice('');
  }
  function addSite(value=siteDraft) { const domain=value.trim().toLowerCase().replace(/^https?:\/\//,'').replace(/^www\./,'').replace(/\/$/,'').split('/')[0]; if(!/^(?:[a-z0-9-]+\.)+[a-z]{2,}$/.test(domain)){setError('Enter a valid domain, such as youtube.com.');return;} setSites(old=>old.includes(domain)?old:[...old,domain].slice(0,12));setSiteDraft('');setError('');}
  return <section style={{maxWidth:1000,margin:'0 auto',padding:'32px 24px 140px',width:'100%'}}>
    <h1>Web Search</h1><p>Search the web, images and videos across available sources.</p>
    <form onSubmit={search} style={{display:'flex',gap:8,margin:'24px 0'}}>
      <input autoFocus aria-label="Search the web, images or videos" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search for anything…" style={{flex:1,minWidth:0,padding:12,borderRadius:10,background:'#16161c',color:'inherit',border:'1px solid #41414c'}}/>
      <button className="primary-button" disabled={busy || !query.trim()}>{busy?'Searching…':'Search'}</button>
    </form>
    <div style={{display:'flex',gap:8,marginBottom:16}}>
      {(['web','images','videos'] as Kind[]).map(k=><button key={k} type="button" disabled={busy} aria-pressed={kind===k} onClick={()=>changeKind(k)} style={{padding:'8px 16px',borderRadius:20,border:'1px solid #555568',background:kind===k?'#494074':'transparent',color:'inherit',textTransform:'capitalize'}}>{k}</button>)}
    </div>
    {kind==='videos' && <div style={{margin:'4px 0 18px',padding:16,border:'1px solid #343440',borderRadius:12,background:'rgba(24,24,34,.72)'}}>
      <button type="button" onClick={()=>setAdvanced(v=>!v)} aria-expanded={advanced} style={{display:'flex',alignItems:'center',justifyContent:'space-between',width:'100%',background:'transparent',border:0,color:'inherit',padding:0,cursor:'pointer',fontWeight:600}}><span>Advanced video search</span><span style={{color:'#b9b5ff'}}>{advanced?'Hide filters':'Show filters'} {sites.length?`· ${sites.length} sites`:''}</span></button>
      {advanced && <div style={{display:'grid',gap:14,marginTop:16}}>
        <div><label style={{display:'block',fontSize:13,marginBottom:7}}>Search specific video sites</label><div style={{display:'flex',gap:8}}><input value={siteDraft} onChange={e=>setSiteDraft(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();addSite();}}} placeholder="Add a domain, e.g. vimeo.com" style={{flex:1,minWidth:0,padding:10,borderRadius:8,background:'#111118',color:'inherit',border:'1px solid #41414c'}}/><button type="button" onClick={()=>addSite()} className="primary-button">Add site</button></div>
          <div style={{display:'flex',flexWrap:'wrap',gap:7,marginTop:9}}>{['youtube.com','vimeo.com','dailymotion.com','twitch.tv','archive.org'].map(site=><button type="button" key={site} onClick={()=>setSites(old=>old.includes(site)?old.filter(x=>x!==site):[...old,site].slice(0,12))} aria-pressed={sites.includes(site)} style={{padding:'5px 9px',borderRadius:16,border:'1px solid #555568',background:sites.includes(site)?'#494074':'transparent',color:'inherit',fontSize:12}}>{sites.includes(site)?'✓ ':''}{site}</button>)}</div>
          {!!sites.length && <div style={{display:'flex',flexWrap:'wrap',gap:7,marginTop:9}}>{sites.map(site=><span key={site} style={{display:'inline-flex',alignItems:'center',gap:6,padding:'4px 8px',borderRadius:14,background:'#282638',fontSize:12}}>{site}<button type="button" aria-label={`Remove ${site}`} onClick={()=>setSites(old=>old.filter(x=>x!==site))} style={{border:0,background:'transparent',color:'#d0caff',cursor:'pointer'}}>×</button></span>)}</div>}
          <small style={{opacity:.65,display:'block',marginTop:7}}>Add up to 12 domains. Multiple sites are searched together; results are restricted using site: operators where supported.</small>
        </div>
        <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))',gap:12}}>
          <label style={{fontSize:13}}>Upload date<select value={timeRange} onChange={e=>{setTimeRange(e.target.value);}} style={{display:'block',width:'100%',marginTop:6,padding:9,borderRadius:8,background:'#111118',color:'inherit',border:'1px solid #41414c'}}><option value="">Any time</option><option value="day">Past 24 hours</option><option value="week">Past week</option><option value="month">Past month</option><option value="year">Past year</option></select></label>
          <label style={{fontSize:13}}>Video length<select value={duration} onChange={e=>{setDuration(e.target.value);}} style={{display:'block',width:'100%',marginTop:6,padding:9,borderRadius:8,background:'#111118',color:'inherit',border:'1px solid #41414c'}}><option value="">Any length</option><option value="short">Short · under 4 min</option><option value="medium">Medium · 4–20 min</option><option value="long">Long · over 20 min</option></select></label>
          <label style={{fontSize:13}}>Sort results<select value={sort} onChange={e=>{setSort(e.target.value);}} style={{display:'block',width:'100%',marginTop:6,padding:9,borderRadius:8,background:'#111118',color:'inherit',border:'1px solid #41414c'}}><option value="relevance">Relevance</option><option value="date">Newest first</option></select></label>
        </div>
        <button type="button" onClick={resetFilters} style={{justifySelf:'start'}}>Reset filters</button>
        <small style={{opacity:.65}}>Date sorting and duration filtering depend on metadata exposed by the selected search engines. Providers may not support every filter.</small>
      </div>}
    </div>}
    <small style={{opacity:.75}}>Search requests use SafeSearch off where supported. Providers may still restrict results.</small>
    {error && <p role="alert">{error}</p>}{downloadNotice && <p role="status">{downloadNotice}</p>}
    {searched && <p>{results.length} results · {providers.map(p=>p.name+': '+(p.status==='unavailable'?'unavailable':p.count ? p.count : 'no matches')).join(' · ')}</p>}
    {searched && !results.length && <p>No results returned. Try a different query or start the local search aggregator.</p>}
    <div style={kind==='web'?{}:{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(220px,1fr))',gap:18}}>
    {results.map(h=><article key={h.url} style={{padding:kind==='web'?'12px 0':10,borderBottom:kind==='web'?'1px solid #303038':undefined,border:'1px solid #343440',borderRadius:12,background:kind==='videos'?'linear-gradient(160deg,#1b1b24,#121218)':'transparent',overflow:'hidden',minWidth:0}}>
      {kind!=='web' && (kind==='videos' ? <button type="button" onClick={()=>openVideo(h)} aria-label={`Play ${h.title} inside MycoMind`} style={{display:'block',position:'relative',width:'100%',padding:0,border:0,aspectRatio:'16 / 9',background:'#22222c',overflow:'hidden',textAlign:'left'}}>
        {h.preview ? <img src={"/api/media/thumbnail?url=" + encodeURIComponent(h.preview)} alt={`${h.title} thumbnail`} loading="lazy" referrerPolicy="no-referrer" style={{width:'100%',height:'100%',objectFit:'cover',display:'block'}} onError={e=>{e.currentTarget.style.visibility='hidden';}}/> : <div style={{height:'100%',display:'grid',placeItems:'center',color:'#aaa',fontSize:13}}>Video preview unavailable</div>}
        <span aria-hidden="true" style={{position:'absolute',left:'50%',top:'50%',transform:'translate(-50%,-50%)',width:54,height:54,borderRadius:50,background:'rgba(10,10,16,.82)',border:'1px solid rgba(255,255,255,.6)',display:'grid',placeItems:'center',color:'white',fontSize:22,paddingLeft:3}}>▶</span>
        {h.duration && <span style={{position:'absolute',right:8,bottom:8,padding:'3px 6px',borderRadius:5,background:'rgba(0,0,0,.82)',color:'#fff',fontSize:11}}>{h.duration}</span>}
      </button> : <a href={h.url} target="_blank" rel="noopener noreferrer" aria-label={`Open ${h.title}`} style={{display:'block',position:'relative',aspectRatio:'4 / 3',background:'#22222c',overflow:'hidden'}}>
        {h.preview ? <img src={"/api/media/thumbnail?url=" + encodeURIComponent(h.preview)} alt={`${h.title} thumbnail`} loading="lazy" referrerPolicy="no-referrer" style={{width:'100%',height:'100%',objectFit:'cover',display:'block'}} onError={e=>{e.currentTarget.style.visibility='hidden';}}/> : <div style={{height:'100%',display:'grid',placeItems:'center',color:'#aaa',fontSize:13}}>Image preview unavailable</div>}
      </a>)}
      <div style={{padding:kind==='web'?'0 0 4px': '10px 2px 3px'}}>
        <small style={{opacity:.7}}>{h.source} · {new URL(h.url).hostname}{h.published?' · '+h.published:''}</small>
        <h3 style={{margin:'5px 0',fontSize:kind==='videos'?15:16,lineHeight:1.35}}><a href={h.url} target="_blank" rel="noopener noreferrer" style={{color:'#b9b5ff',textDecoration:'none'}}>{h.title}</a></h3>
        {h.snippet && <p style={{margin:0,fontSize:13,opacity:.82,lineHeight:1.45}}>{h.snippet}</p>}
        {kind==='videos' && <div style={{display:'flex',gap:8,marginTop:10}}><button type="button" onClick={()=>openVideo(h)}>Preview</button><button type="button" disabled={starting} onClick={()=>void queueVideo(h)}>↓ Download</button></div>}
      </div>
    </article>)}</div>
    {searched && page < 50 && <button type="button" className="primary-button" disabled={busy} onClick={loadMore} style={{marginTop:20}}>{busy?'Loading…':'Load more results'}</button>}
    {selectedVideo && <div role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setSelectedVideo(null);}} style={{position:'fixed',zIndex:100,inset:0,display:'grid',placeItems:'center',padding:20,background:'rgba(0,0,0,.88)',backdropFilter:'blur(10px)'}}>
      <section role="dialog" aria-modal="true" aria-label={`Video player: ${selectedVideo.title}`} style={{width:'min(100%,1100px)',maxHeight:'92vh',overflowY:'auto',border:'1px solid #393944',borderRadius:16,background:'#101016',boxShadow:'0 28px 100px rgba(0,0,0,.7)'}}>
        <header style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:16,padding:'13px 16px',borderBottom:'1px solid #292933'}}><div style={{minWidth:0}}><div style={{fontSize:11,color:'#a7a0ec'}}>MYCOMIND PLAYER · {selectedVideo.source}</div><div style={{fontSize:15,fontWeight:600,marginTop:4,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{selectedVideo.title}</div></div><button type="button" onClick={()=>setSelectedVideo(null)} aria-label="Close video player" style={{flex:'0 0 36px',width:36,height:36,borderRadius:9,border:'1px solid #41414c',background:'#20202a',color:'#fff',fontSize:21}}>×</button></header>
        {previewAsset ? <video src={previewAsset} controls autoPlay playsInline style={{width:'100%',aspectRatio:'16 / 9',background:'#000'}}/> : previewJob && ['queued','downloading','processing'].includes(previewJob.status) ? <div style={{aspectRatio:'16 / 9',display:'grid',placeItems:'center',background:'#09090e',color:'#ddd'}}><div>Preparing local preview… {Math.round(previewJob.progress||0)}%<p>{previewJob.message}</p></div></div> : (() => { const player=getVideoEmbed(selectedVideo.url); return player ? <div style={{width:'100%',aspectRatio:'16 / 9',background:'#000'}}>{player.kind==='file' ? <video key={player.src} src={player.src} controls autoPlay playsInline style={{width:'100%',height:'100%',display:'block'}}/> : <iframe key={player.src} src={player.src} title={selectedVideo.title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" style={{width:'100%',height:'100%',border:0,display:'block'}}/>}</div> : <div style={{aspectRatio:'16 / 9',display:'grid',placeItems:'center',padding:28,textAlign:'center',background:'#09090e',color:'#aaa'}}><div><div style={{fontSize:15,color:'#eee',marginBottom:8}}>Local preview is unavailable.</div><p style={{fontSize:13,lineHeight:1.6}}>Try loading a local preview below. Some publishers restrict access or do not provide a downloadable format.</p><a href={selectedVideo.url} target="_blank" rel="noopener noreferrer" style={{color:'#b9b5ff'}}>Open original video ↗</a></div></div>; })()}
        {previewJob?.status==='completed' && previewJob.outputPath && onOpenEditor && <div style={{padding:'12px 16px'}}><button type="button" onClick={()=>{onOpenEditor(previewJob.outputPath!);setSelectedVideo(null);}}>Open in timeline editor</button></div>}
        {!previewAsset && !(previewJob && ['queued','downloading','processing'].includes(previewJob.status)) && <div style={{padding:'12px 16px'}}><button type="button" disabled={starting} onClick={()=>void queueVideo(selectedVideo,true)}>Load local preview</button><small style={{marginLeft:10}}>Downloads a playable copy to the Media Library (up to 480p).</small>{previewError && <p role="alert">{previewError}</p>}</div>}
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:12,padding:'12px 16px',color:'#85858f',fontSize:12}}><span>{selectedVideo.snippet || 'Playback is provided by the original video host.'}</span><a href={selectedVideo.url} target="_blank" rel="noopener noreferrer" style={{color:'#b9b5ff',whiteSpace:'nowrap'}}>Source ↗</a></div>
      </section>
    </div>}
  </section>;
}
