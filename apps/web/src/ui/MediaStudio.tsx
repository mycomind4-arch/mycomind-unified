import { VideoTimeline } from './VideoTimeline';
import { useEffect, useState, type FormEvent } from 'react';
import { Download, Film, Library, Loader2, Play, Search, Scissors, Wand2, X, HardDrive, FolderOpen } from 'lucide-react';

type Hit={title:string;url:string;snippet?:string;preview?:string;source:string;duration?:string;published?:string;provider?:string;downloadUrl?:string;license?:string;licenseUrl?:string;creator?:string;creatorUrl?:string;attribution?:string};
type Asset={id:string;name:string;mediaType:string;mimeType:string;sizeBytes:number;sourceUrl?:string|null;durationSeconds?:number|null;provenance?:Record<string,string>|null;createdAt:string;fileUrl:string;thumbnailUrl?:string|null};
type Job={id:string;kind:string;status:string;progress:number;message:string;outputPath?:string|null;error?:string|null;createdAt:string};
type Tab='search'|'library'|'queue'|'editor';
type ProjectMediaSearch={query:string;kind:'videos'|'images';results:Hit[];sites:string;timeRange:string;duration:string;sort:string};
function readProjectMediaSearch(projectId:string):Partial<ProjectMediaSearch>{try{const value=JSON.parse(localStorage.getItem('mycomind.media-search.'+projectId)||'null');return value&&typeof value==='object'?value:{};}catch{return {};}}
export function embedUrl(raw:string):{src:string;file:boolean}|null{
  try{
    const u=new URL(raw);if(!['http:','https:'].includes(u.protocol))return null;
    const host=u.hostname.toLowerCase().replace(/^www\./,'');
    if(host==='youtube.com'||host==='m.youtube.com'||host==='youtube-nocookie.com'){const id=u.pathname==='/watch'?u.searchParams.get('v'):u.pathname.match(/^\/(?:shorts|live|embed)\/([\w-]{6,})/)?.[1];return id&&/^[\w-]{6,20}$/.test(id)?{src:`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&rel=0`,file:false}:null;}
    if(host==='youtu.be'){const id=u.pathname.slice(1).split('/')[0];return /^[\w-]{6,20}$/.test(id)?{src:`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&rel=0`,file:false}:null;}
    if(host==='vimeo.com'||host==='player.vimeo.com'){const id=u.pathname.match(/(?:video\/)?(\d+)/)?.[1];return id?{src:`https://player.vimeo.com/video/${id}?autoplay=1&muted=1`,file:false}:null;}
    // Keep the same publisher coverage as the project Web Search player.
    if(host==='dailymotion.com'||host==='dai.ly'){const id=u.pathname.match(/^\/video\/([a-zA-Z0-9]+)/)?.[1]||(host==='dai.ly'?u.pathname.slice(1):null);return id?{src:'https://www.dailymotion.com/embed/video/'+id+'?autoplay=1&mute=1',file:false}:null;}
    if(host==='cdn.videodelivery.net'||host.endsWith('.cloudflarestream.com')){const id=u.pathname.split('/').filter(Boolean)[0];return id?{src:'https://iframe.videodelivery.net/'+encodeURIComponent(id)+'?muted=true',file:false}:null;}
    const peerTubeId=u.pathname.match(/^\/videos\/watch\/([0-9a-f-]{16,})\/?$/i)?.[1];
    if(peerTubeId)return{src:`${u.origin}/videos/embed/${encodeURIComponent(peerTubeId)}`,file:false};
    if(host==='archive.org'){const id=u.pathname.match(/^\/(?:details|embed)\/([^/?#]+)/)?.[1];return id?{src:`https://archive.org/embed/${encodeURIComponent(id)}`,file:false}:null;}
    if(/\.(mp4|webm|ogg|ogv|mov)(?:$|\?)/i.test(u.pathname+u.search))return{src:u.toString(),file:true};
    return null;
  }catch{return null;}
}
const fmtBytes=(n:number)=>n<1024*1024?(n/1024).toFixed(0)+' KB':(n/1024/1024).toFixed(1)+' MB';
const fmtDuration=(n?:number|null)=>n==null?'':new Date(n*1000).toISOString().slice(11,19).replace(/^00:/,'');
export function MediaStudio({projectId}:{projectId:string}){
  const scoped=(url:string)=>url+(url.includes('?')?'&':'?')+'projectId='+encodeURIComponent(projectId);
  const [tab,setTab]=useState<Tab>(()=>sessionStorage.getItem('mycomind.video.openAsset.'+projectId)?'editor':'search');
  const savedSearch=readProjectMediaSearch(projectId);
  const [query,setQuery]=useState(savedSearch.query||'');
  const [kind,setKind]=useState<'videos'|'images'>(savedSearch.kind==='images'?'images':'videos');
  const [quality,setQuality]=useState('best');
  const [results,setResults]=useState<Hit[]>(Array.isArray(savedSearch.results)?savedSearch.results:[]);
  const [selected,setSelected]=useState<Hit|null>(null);
  const [streamPreviewUrl,setStreamPreviewUrl]=useState('');
  const [streamPreviewLoading,setStreamPreviewLoading]=useState(false);
  const [streamPreviewError,setStreamPreviewError]=useState('');
  const [previewMuted,setPreviewMuted]=useState(true);
  const [activeDownloadJobId,setActiveDownloadJobId]=useState<string|null>(null);
  const [busy,setBusy]=useState(false);
  const [importing,setImporting]=useState(false);
  const [error,setError]=useState('');
  const [sites,setSites]=useState(savedSearch.sites||'youtube.com, vimeo.com, dailymotion.com, archive.org');
  const [timeRange,setTimeRange]=useState(savedSearch.timeRange||'');
  const [duration,setDuration]=useState(savedSearch.duration||'');
  const [sort,setSort]=useState(savedSearch.sort||'relevance');
  const [assets,setAssets]=useState<Asset[]>([]);
  const [jobs,setJobs]=useState<Job[]>([]);
  const [selectedAsset,setSelectedAsset]=useState<Asset|null>(null);
  const [operation,setOperation]=useState('trim');
  const [trimStart,setTrimStart]=useState('0');
  const [trimDuration,setTrimDuration]=useState('30');
  const [width,setWidth]=useState('1280');
  const [height,setHeight]=useState('720');
  const [timestamp,setTimestamp]=useState('0');
  const [notice,setNotice]=useState('');
  const [capabilities,setCapabilities]=useState<any>(null);
  const [clipMode,setClipMode]=useState(false);
  const [clipStart,setClipStart]=useState('0');
  const [clipEnd,setClipEnd]=useState('30');
  const [sourceUrl,setSourceUrl]=useState('');
  const [inspecting,setInspecting]=useState(false);
  const [inspected,setInspected]=useState<any[]>([]);
  const [inspectedLinks,setInspectedLinks]=useState<any[]>([]);
  const [crawlSummary,setCrawlSummary]=useState<any>(null);
  useEffect(()=>{try{localStorage.setItem('mycomind.media-search.'+projectId,JSON.stringify({query,kind,results,sites,timeRange,duration,sort}));}catch{}},[projectId,query,kind,results,sites,timeRange,duration,sort]);
  useEffect(()=>{
    const url=selected?.url;
    if(!url||kind!=='videos'||embedUrl(url)) {setStreamPreviewUrl('');setStreamPreviewError('');setStreamPreviewLoading(false);return;}
    let cancelled=false;
    setStreamPreviewUrl('');setStreamPreviewError('');setStreamPreviewLoading(true);
    fetch('/api/media/preview',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({url,quality:'720'})})
      .then(async response=>{const data=await response.json();if(!response.ok)throw new Error(data.error||'Stream preview unavailable.');return data;})
      .then(data=>{if(!cancelled)setStreamPreviewUrl(data.url);})
      .catch(error=>{if(!cancelled)setStreamPreviewError(error instanceof Error?error.message:'Stream preview unavailable.');})
      .finally(()=>{if(!cancelled)setStreamPreviewLoading(false);});
    return()=>{cancelled=true;};
  },[selected?.url,kind]);

  useEffect(()=>{
    const id=sessionStorage.getItem('mycomind.video.openAsset.'+projectId);
    if(!id || !assets.length)return;
    const asset=assets.find(a=>a.id===id);
    if(asset){setSelectedAsset(asset);setTab('editor');}
    sessionStorage.removeItem('mycomind.video.openAsset.'+projectId);
  },[assets]);
  async function inspectUrl(e:FormEvent){
    e.preventDefault();if(!sourceUrl.trim()||inspecting)return;
    setInspecting(true);setError('');setInspected([]);setInspectedLinks([]);setCrawlSummary(null);setNotice('');
    try{
      const r=await fetch('/api/media/inspect',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({url:sourceUrl.trim()})});
      const d=await r.json();if(!r.ok)throw new Error(d.error||'URL inspection failed.');
      setInspected(d.items||[]);setInspectedLinks(d.links||[]);setCrawlSummary({totalFound:d.totalFound||0,duplicatesRemoved:d.duplicatesRemoved||0,rejected:d.rejected||0,truncated:!!d.truncated,successful:d.successful||0,inspected:d.inspected||0});if(!d.items?.length)setError('No supported videos found in the supplied links. Check the per-link results below.');
    }catch(cause){setError(cause instanceof Error?cause.message:'URL inspection failed.');}
    finally{setInspecting(false);}
  }


  async function refreshLibrary(){
    try{const [a,j]=await Promise.all([fetch(scoped('/api/media/assets')).then(r=>r.json()),fetch(scoped('/api/media/jobs')).then(r=>r.json())]);setAssets(a.assets||[]);setJobs(j.jobs||[]);if(selectedAsset){const latest=(a.assets||[]).find((x:Asset)=>x.id===selectedAsset.id);if(latest)setSelectedAsset(latest);}}catch{setError('The local Media Studio API could not be reached.');}
  }
  useEffect(()=>{void refreshLibrary();fetch('/api/media/status').then(r=>r.json()).then(setCapabilities).catch(()=>{});const timer=window.setInterval(()=>void refreshLibrary(),1800);return()=>window.clearInterval(timer);},[]);
  async function search(e:FormEvent){
    e.preventDefault();if(!query.trim()||busy)return;setBusy(true);setError('');setResults([]);setSelected(null);
    try{
      const params=new URLSearchParams({q:query.trim(),kind,sort});
      const domains=sites.split(',').map(x=>x.trim()).filter(Boolean);
      if(domains.length)params.set('sites',domains.join(','));
      if(timeRange)params.set('timeRange',timeRange);if(duration)params.set('duration',duration);
      const response=await fetch('/api/media-search?'+params.toString());const data=await response.json();
      if(!response.ok)throw new Error(data.error||'Media search failed.');
      setResults(data.results||[]);if(!(data.results||[]).length)setError('No results. Try fewer site restrictions or another query.');
    }catch(cause){setError(cause instanceof Error?cause.message:'Media search failed.');}finally{setBusy(false);}
  }
  async function importLocal(){
    if(importing)return;setImporting(true);setError('');setNotice('Choose a local media file…');
    try{const r=await fetch(scoped('/api/media/import-local'),{method:'POST'});const d=await r.json();if(!r.ok)throw new Error(d.error||'Local import failed.');if(d.cancelled){setNotice('Import cancelled.');return;}setNotice('Imported '+d.asset.name+' into the Media Library.');await refreshLibrary();setTab('library');}
    catch(cause){setError(cause instanceof Error?cause.message:'Could not import local media.');setNotice('');}
    finally{setImporting(false);}
  }
  async function downloadImage(hit:Hit){
    setError('');setNotice('Adding stock image to the Media Library with its license and creator details…');
    try{
      const response=await fetch(scoped('/api/media/download-image'),{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({downloadUrl:hit.downloadUrl||hit.url,sourceUrl:hit.url,title:hit.title,provider:hit.provider||hit.source,license:hit.license,licenseUrl:hit.licenseUrl,creator:hit.creator,creatorUrl:hit.creatorUrl,attribution:hit.attribution})});
      const data=await response.json();if(!response.ok)throw new Error(data.error||'Could not save stock image.');
      setNotice('Stock image queued. Its source and license details will be saved with the asset.');setTab('queue');void refreshLibrary();
    }catch(cause){setError(cause instanceof Error?cause.message:'Stock image could not be saved.');setNotice('');}
  }
  async function download(url:string,clip=false,previewHit?:Hit){
    setError('');setNotice('Starting download while keeping the preview open…');
    try{const response=await fetch(scoped('/api/media/download'),{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({url,quality,...(clip?{start:Number(clipStart),end:Number(clipEnd)}:{})})});const data=await response.json();if(!response.ok)throw new Error(data.error||'Could not start download.');if(data.job?.id)setActiveDownloadJobId(data.job.id);if(previewHit)setSelected(previewHit);setNotice('Download started. The source preview stays open while progress updates below.');void refreshLibrary();}
    catch(cause){setError(cause instanceof Error?cause.message:'Download could not start.');setNotice('');}
  }
  async function downloadAllInspected(){
    if(!inspected.length)return;setError('');setNotice('Adding '+inspected.length+' media item(s) to the download queue…');
    const results=await Promise.all(inspected.map(async item=>{try{const response=await fetch(scoped('/api/media/download'),{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({url:item.url,quality,...(clipMode?{start:Number(clipStart),end:Number(clipEnd)}:{})})});const data=await response.json();if(!response.ok)throw new Error(data.error||'Queue rejected this item.');return {ok:true};}catch(error){return {ok:false,error:error instanceof Error?error.message:'Download failed.'};}}));
    const failed=results.filter(result=>!result.ok).length;setNotice((results.length-failed)+' of '+results.length+' media item(s) added to the queue.');if(failed)setError(failed+' item(s) could not be queued.');await refreshLibrary();setTab('queue');
  }
  async function resume(job:Job){try{const r=await fetch('/api/media/jobs/'+job.id+'/resume',{method:'POST'});const d=await r.json();if(!r.ok)throw new Error(d.error||'Could not resume download.');setNotice('Download queued for resume. The source must support resuming.');void refreshLibrary();}catch(e){setError(e instanceof Error?e.message:'Could not resume download.');}}
  async function cancel(job:Job){try{const r=await fetch('/api/media/jobs/'+job.id,{method:'DELETE'});const d=await r.json();if(!r.ok)throw new Error(d.error);void refreshLibrary();}catch(cause){setError(cause instanceof Error?cause.message:'Could not cancel job.');}}
  async function exportTimeline(clips:Array<{id:string;assetId:string;trackId:'video-1'|'video-2'|'audio-1'|'audio-2';start:number;end:number;timelineStart:number;volume?:number}>,profile:{width:number;height:number;fps:number}){
    setError('');setNotice('Preparing your MP4 timeline export…');
    try{const response=await fetch(scoped('/api/media/render'),{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({projectId,clips,...profile})});const data=await response.json();if(!response.ok)throw new Error(data.error||'Could not start timeline export.');setNotice('Export started. FFmpeg is compositing your video tracks and mixing audio.');setTab('queue');await refreshLibrary();}
    catch(cause){setError(cause instanceof Error?cause.message:'Timeline export could not start.');setNotice('');}
  }
  async function runEdit(e:FormEvent){
    e.preventDefault();if(!selectedAsset)return;setError('');setNotice('Starting local edit…');
    const payload:any={assetId:selectedAsset.id,operation};
    if(operation==='trim'){payload.start=Number(trimStart);payload.duration=Number(trimDuration);}
    if(operation==='resize'){payload.width=Number(width);payload.height=Number(height);}
    if(operation==='thumbnail')payload.timestamp=Number(timestamp);
    try{const r=await fetch('/api/media/edit',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});const d=await r.json();if(!r.ok)throw new Error(d.error||'Could not start edit.');setNotice('Edit queued. The original will remain unchanged.');setTab('queue');}
    catch(cause){setError(cause instanceof Error?cause.message:'Edit could not start.');}
  }
  const activeJobs=jobs.filter(j=>['queued','downloading','processing'].includes(j.status));
  return <main className="media-studio">
    <header className="media-studio-header">
      <div><div className="media-eyebrow"><Film size={13}/> MYCOMIND / MEDIA STUDIO</div><h1>Media Studio</h1><p>Search, preview, save and edit media locally. Your AI agent can use the same media tools.</p></div>
      <div className="media-header-actions"><div className="media-health"><span className={capabilities?.download?.available?'ready':''}>yt-dlp {capabilities?.download?.available?'ready':'missing'}</span><span className={capabilities?.edit?.available?'ready':''}>FFmpeg {capabilities?.edit?.available?'ready':'missing'}</span></div><button className="media-import-button" onClick={()=>void importLocal()} disabled={importing}><FolderOpen size={13}/>{importing?'Opening…':'Import from Mac'}</button></div>
    </header>
    <nav className="media-tabs">
      <button className={tab==='search'?'active':''} onClick={()=>setTab('search')}><Search size={14}/> Discover</button>
      <button className={tab==='library'?'active':''} onClick={()=>setTab('library')}><Library size={14}/> Media Library <b>{assets.length}</b></button>
      <button className={tab==='queue'?'active':''} onClick={()=>setTab('queue')}><Download size={14}/> Queue <b>{activeJobs.length}</b></button>
      <button className={tab==='editor'?'active':''} onClick={()=>setTab('editor')}><Scissors size={14}/> Editor</button>
    </nav>
    {notice&&<div className="media-notice">{notice}</div>}
    {error&&<div className="media-error">{error}<button onClick={()=>setError('')}><X size={13}/></button></div>}
    {tab==='search'&&<section className="media-discover">
      <form className="media-search-form" onSubmit={inspectUrl}>
        <div className="media-query media-query-multiline"><Film size={17}/><textarea rows={3} required value={sourceUrl} onChange={e=>setSourceUrl(e.target.value)} placeholder={'Paste one or more video/page URLs here…\nYou can paste a whole list of links at once.'}/><button disabled={inspecting||!sourceUrl.trim()}>{inspecting?<Loader2 size={15} className="spin"/>:<Search size={15}/>} Crawl links</button></div>
      </form>
      {crawlSummary&&<div className="media-crawl-summary"><b>{crawlSummary.successful} / {crawlSummary.inspected} links inspected</b><span>{crawlSummary.totalFound} found · {crawlSummary.duplicatesRemoved} duplicates removed · {crawlSummary.rejected} rejected{crawlSummary.truncated?' · list capped at 25 links':''}</span></div>}
      {inspectedLinks.length>0&&<div className="media-crawl-links">{inspectedLinks.map(link=><div className="media-crawl-link" key={link.id}><span className={link.status==='resolved'?'media-crawl-ok':'media-crawl-failed'}>{link.status==='resolved'?'✓':'!'}</span><div><b>{link.host}</b><small>{link.adapterLabel} · {link.itemCount} media item(s){link.error?' · '+link.error:''}</small></div></div>)}</div>}
      {inspected.length>0&&<div className="media-edit-fields"><label><input type="checkbox" checked={clipMode} onChange={e=>setClipMode(e.target.checked)}/> Download time range</label>{clipMode&&<><label>Start (seconds)<input type="number" min="0" step="0.1" value={clipStart} onChange={e=>setClipStart(e.target.value)}/></label><label>End (seconds)<input type="number" min="0" step="0.1" value={clipEnd} onChange={e=>setClipEnd(e.target.value)}/></label></>}<button type="button" className="media-primary" onClick={()=>void downloadAllInspected()}><Download size={13}/> Download all {inspected.length} found items</button></div>}
      {inspected.length>0&&<div className="media-result-grid">{inspected.map((item,i)=><article className="media-result" key={item.id+'-'+i}>
        <button className="media-result-preview" onClick={()=>setSelected({title:item.title,url:item.url,source:'URL inspector',preview:item.thumbnail})}>
          {item.thumbnail?<img src={'/api/media/thumbnail?url='+encodeURIComponent(item.thumbnail)} alt=""/>:<span className="media-no-thumb"><Film size={25}/></span>}
          <span className="media-play"><Play size={19} fill="currentColor"/></span>
        </button>
        <div className="media-result-copy"><small>URL inspector · {item.duration?fmtDuration(item.duration):'Duration unknown'}</small><b>{item.title}</b>
          <small>{item.formats?.length||0} video formats detected</small>
          <div className="media-result-actions"><button onClick={()=>setSelected({title:item.title,url:item.url,source:'URL inspector',preview:item.thumbnail})}><Play size={12}/> Preview</button><button onClick={()=>void download(item.url,clipMode,{title:item.title,url:item.url,source:'URL inspector',preview:item.thumbnail})}><Download size={12}/> {clipMode?'Save clip':'Save full video'}</button></div>
        </div>
      </article>)}</div>}

      <form className="media-search-form" onSubmit={search}><div className="media-query"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search videos, clips, documentaries, footage…"/><button disabled={busy||!query.trim()}>{busy?<Loader2 size={15} className="spin"/>:<Search size={15}/>} Search</button></div>
      <div className="media-filter-row"><label>Type<select value={kind} onChange={e=>setKind(e.target.value as any)}><option value="videos">Videos</option><option value="images">Images</option></select></label><label>Upload date<select value={timeRange} onChange={e=>setTimeRange(e.target.value)}><option value="">Any time</option><option value="day">24 hours</option><option value="week">Past week</option><option value="month">Past month</option><option value="year">Past year</option></select></label><label>Length<select value={duration} onChange={e=>setDuration(e.target.value)}><option value="">Any length</option><option value="short">Under 4 min</option><option value="medium">4–20 min</option><option value="long">Over 20 min</option></select></label><label>Sort<select value={sort} onChange={e=>setSort(e.target.value)}><option value="relevance">Relevance</option><option value="date">Newest</option></select></label><label>Download quality<select value={quality} onChange={e=>setQuality(e.target.value)}><option value="best">Best available</option><option value="1080">Up to 1080p</option><option value="720">Up to 720p</option><option value="480">Up to 480p</option><option value="360">Up to 360p</option><option value="audio">Audio only · MP3</option></select></label></div>
      <label className="media-sites">Search these sites <input value={sites} onChange={e=>setSites(e.target.value)} placeholder="youtube.com, vimeo.com, archive.org…"/><small>Comma-separated domains. Leave blank to search all available sources.</small></label></form>
      <div className="media-results-head"><b>{results.length?results.length+' results':'Search results'}</b><span>Thumbnails are cached locally when available.</span></div>
      <div className="media-result-grid">{results.map(hit=><article className="media-result" key={hit.url}>
        <button className="media-result-preview" onClick={()=>setSelected(hit)} title="Preview inside MycoMind">
          {hit.preview?<img src={'/api/media/thumbnail?url='+encodeURIComponent(hit.preview)} alt="" loading="lazy" onError={e=>{e.currentTarget.style.opacity='0';}}/>:<span className="media-no-thumb"><Film size={25}/><small>Preview unavailable</small></span>}
          <span className="media-play"><Play size={19} fill="currentColor"/></span>{hit.duration&&<span className="media-duration">{hit.duration}</span>}
        </button>
        <div className="media-result-copy"><small>{hit.source} · {(()=>{try{return new URL(hit.url).hostname}catch{return 'source'}})()}</small><b>{hit.title}</b>{hit.published&&<small>{hit.published}</small>}{kind==='images'&&<small>{hit.creator||'Creator not listed'} · {hit.license||'Check source license'}</small>}<div className="media-result-actions"><button onClick={()=>setSelected(hit)}><Play size={12}/> Preview</button>{kind==='videos'?<button onClick={()=>void download(hit.url,false,hit)}><Download size={12}/> Save to Library</button>:<button onClick={()=>void downloadImage(hit)}><Download size={12}/> Save image</button>}</div></div>
      </article>)}</div>
    </section>}
    {tab==='library'&&<section className="media-library-grid">{assets.length?assets.map(asset=><article className="media-asset-card" key={asset.id}><button className="media-asset-thumb" onClick={()=>{setSelectedAsset(asset);setTab('editor');}}>{asset.thumbnailUrl?<img src={asset.thumbnailUrl} alt=""/>:asset.mediaType==='image'?<img src={asset.fileUrl} alt=""/>:<span><Film size={24}/></span>}<small>{asset.mediaType.toUpperCase()}</small></button><div><b>{asset.name}</b><small>{fmtBytes(asset.sizeBytes)}{asset.durationSeconds?' · '+fmtDuration(asset.durationSeconds):''}</small><div className="media-asset-actions"><button onClick={()=>{setSelectedAsset(asset);setTab('editor');}}>Edit</button><a href={asset.fileUrl} download={asset.name}>Save file</a></div></div></article>):<div className="media-empty"><HardDrive size={24}/><b>Your Media Library is empty</b><span>Search for a video or paste a public media URL to start building your collection.</span><button onClick={()=>setTab('search')}>Discover media</button></div>}</section>}
    {tab==='queue'&&<section className="media-queue">{jobs.length?jobs.map(job=><article className="media-job" key={job.id}><div className="media-job-icon">{job.kind==='download'?<Download size={16}/>:<Scissors size={16}/>}</div><div className="media-job-main"><div><b>{job.kind==='download'?'Download':job.kind==='render'?'Video export':'Edit'} · {job.status}</b><small>{job.message}</small></div>{['queued','downloading','processing'].includes(job.status)?<div className="media-progress"><i style={{width:Math.max(2,job.progress)+'%'}}/></div>:null}{job.error&&<small className="media-job-error">{job.error}</small>}</div><div className="media-job-end"><b>{Math.round(job.progress)}%</b>{['queued','downloading','processing'].includes(job.status)&&<button onClick={()=>void cancel(job)}>Cancel</button>}{job.kind==='download'&&['interrupted','cancelled','failed'].includes(job.status)&&<button onClick={()=>void resume(job)}>Resume</button>}{job.outputPath&&<small>Asset saved</small>}</div></article>):<div className="media-empty"><Download size={24}/><b>No media jobs yet</b><span>Downloads and edits will appear here with live progress.</span></div>}</section>}
    {tab==='editor'&&<VideoTimeline projectId={projectId} assets={assets} selectedId={selectedAsset?.id||''} onSelect={id=>setSelectedAsset(assets.find(a=>a.id===id)||null)} onExport={exportTimeline}/>}
    {tab==='editor'&&<section className="media-editor">
      <div className="media-editor-select"><label>Choose a library asset<select value={selectedAsset?.id||''} onChange={e=>setSelectedAsset(assets.find(a=>a.id===e.target.value)||null)}><option value="">Select media…</option>{assets.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label></div>
      <form className="media-edit-controls" onSubmit={runEdit}><div className="media-editor-heading"><Scissors size={17}/><div><b>Non-destructive editing</b><small>Each operation creates a new asset. Your source file stays untouched.</small></div></div><label>Operation<select value={operation} onChange={e=>setOperation(e.target.value)}><option value="trim">Trim video</option><option value="convert">Convert to MP4</option><option value="resize">Resize / fit frame</option><option value="extract-audio">Extract audio</option><option value="thumbnail">Create still thumbnail</option></select></label>
      {operation==='trim'&&<div className="media-edit-fields"><label>Start (seconds)<input type="number" min="0" step="0.1" value={trimStart} onChange={e=>setTrimStart(e.target.value)}/></label><label>Duration (seconds)<input type="number" min="0.1" step="0.1" value={trimDuration} onChange={e=>setTrimDuration(e.target.value)}/></label></div>}
      {operation==='resize'&&<div className="media-edit-fields"><label>Width<input type="number" min="160" max="3840" value={width} onChange={e=>setWidth(e.target.value)}/></label><label>Height<input type="number" min="90" max="2160" value={height} onChange={e=>setHeight(e.target.value)}/></label></div>}
      {operation==='thumbnail'&&<label>Frame timestamp (seconds)<input type="number" min="0" step="0.1" value={timestamp} onChange={e=>setTimestamp(e.target.value)}/></label>}
      <button className="media-primary" disabled={!selectedAsset||!capabilities?.edit?.available}><Wand2 size={14}/> Create edited version</button>
      </form>
    </section>}
    {selected&&<div className="media-player-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setSelected(null);}}><section className="media-player"><header><div><small>MYCOMIND PLAYER · {selected.source}</small><b>{selected.title}</b></div><div className="media-player-actions"><button onClick={()=>setPreviewMuted(v=>!v)}>{previewMuted?'Audio off · enable':'Audio on · mute'}</button><button onClick={()=>setSelected(null)}><X size={19}/></button></div></header>{kind==='images'?<img className="media-image-preview" src={'/api/media/thumbnail?url='+encodeURIComponent(selected.preview||selected.url)} alt={selected.title}/>:(()=>{const player=embedUrl(selected.url);return player?(player.file?<video src={player.src} controls autoPlay playsInline muted={previewMuted} preload="metadata"/>:<iframe src={player.src} title={selected.title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen/>):streamPreviewUrl?<video src={streamPreviewUrl} controls autoPlay playsInline muted={previewMuted} preload="metadata" onError={()=>setStreamPreviewError('The source stream could not be played by this browser. Save a local copy or open the publisher.')}/>:<div className="media-unsupported"><Film size={28}/><b>{streamPreviewLoading?'Preparing lightweight stream preview…':streamPreviewError||'This publisher does not expose a browser-playable stream.'}</b><a href={selected.url} target="_blank" rel="noreferrer">Open original source</a></div>;})()}<footer><span>{kind==='images'?[selected.creator,selected.license,selected.attribution].filter(Boolean).join(' · ')||'Check the original source for license and attribution details.':selected.snippet||'Playback is provided by the original publisher.'}</span>{kind==='videos'?<button onClick={()=>void download(selected.url,false,selected)}><Download size={13}/> Save to Library</button>:<button onClick={()=>void downloadImage(selected)}><Download size={13}/> Save image</button>}<a href={selected.url} target="_blank" rel="noreferrer">Source ↗</a>{kind==='images'&&selected.licenseUrl?<a href={selected.licenseUrl} target="_blank" rel="noreferrer">License ↗</a>:null}</footer>{kind==='videos'&&streamPreviewError&&<div className="media-preview-error" role="alert">{streamPreviewError}</div>}{kind==='videos'&&activeDownloadJobId&&(()=>{const job=jobs.find(j=>j.id===activeDownloadJobId);return job?<div className="media-live-preview-download"><div><b>Downloading alongside preview</b><span>{job.status} · {job.message}</span></div><strong>{Math.round(job.progress)}%</strong><div className="media-progress"><i style={{width:Math.max(2,job.progress)+'%'}}/></div>{['completed','failed','cancelled','interrupted'].includes(job.status)?<button onClick={()=>setActiveDownloadJobId(null)}>Dismiss</button>:null}</div>:null;})()}</section></div>}
  </main>;
}
