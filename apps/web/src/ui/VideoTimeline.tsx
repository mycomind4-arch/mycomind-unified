import { useEffect, useMemo, useRef, useState } from 'react';

type Asset = {id:string;name:string;mediaType:string;fileUrl:string;durationSeconds?:number|null;thumbnailUrl?:string|null};
type TrackId = 'video-1'|'video-2'|'audio-1'|'audio-2';
type Clip = {id:string;assetId:string;start:number;end:number;trackId?:TrackId;timelineStart?:number};
const TRACKS:{id:TrackId;name:string;kind:'video'|'audio'}[]=[
  {id:'video-1',name:'Video 1',kind:'video'},
  {id:'video-2',name:'Video 2 / Overlay',kind:'video'},
  {id:'audio-1',name:'Audio 1 / Music',kind:'audio'},
  {id:'audio-2',name:'Audio 2 / Effects',kind:'audio'}
];
const keyFor=(projectId:string)=>'mycomind.video.timeline.v1.'+projectId;
function readClips(projectId:string):Clip[] {
  try { const v=JSON.parse(localStorage.getItem(keyFor(projectId))||'[]'); if(!Array.isArray(v))return []; let cursor=0; return v.map((c:any)=>{const timelineStart=Number.isFinite(c.timelineStart)?Math.max(0,c.timelineStart):cursor;const clip={...c,trackId:c.trackId||'video-1',timelineStart};cursor=Math.max(cursor,timelineStart+Math.max(0,(c.end||0)-(c.start||0)));return clip;}); } catch { return []; }
}
const durationOf=(clip:Clip)=>Math.max(0,clip.end-clip.start);
export function VideoTimeline({assets,selectedId,onSelect,projectId,onExport}:{assets:Asset[];selectedId:string;onSelect:(id:string)=>void;projectId:string;onExport:(clips:Array<{id:string;assetId:string;trackId:'video-1'|'video-2'|'audio-1'|'audio-2';start:number;end:number;timelineStart:number;volume?:number}>,profile:{width:number;height:number;fps:number})=>void}) {
  const [clips,setClips]=useState<Clip[]>(()=>readClips(projectId));
  const [start,setStart]=useState(0);
  const [end,setEnd]=useState(0);
  const [playing,setPlaying]=useState(false);
  const [playIndex,setPlayIndex]=useState(0);
  const [muted,setMuted]=useState(true);
  const [zoom,setZoom]=useState(18);
  const [playhead,setPlayhead]=useState(0);
  const [message,setMessage]=useState('');
  const [dragClip,setDragClip]=useState<string|null>(null);
  const [selectedClipId,setSelectedClipId]=useState<string|null>(null);
  const [exportWidth,setExportWidth]=useState('1920');
  const [exportHeight,setExportHeight]=useState('1080');
  const [exportFps,setExportFps]=useState('30');
  const [trackMix,setTrackMix]=useState<Record<TrackId,{volume:number;muted:boolean}>>({
    'video-1':{volume:1,muted:false},'video-2':{volume:1,muted:false},
    'audio-1':{volume:1,muted:false},'audio-2':{volume:1,muted:false}
  });
  const video=useRef<HTMLVideoElement>(null);
  const selectedAsset=assets.find(a=>a.id===selectedId);
  const asset=selectedAsset?.mediaType==='video'?selectedAsset:undefined;
  const ordered=useMemo(()=>clips.map((clip,index)=>({...clip,index})),[clips]);
  const playingClip=playing?ordered[playIndex]:undefined;
  const current=playingClip?assets.find(a=>a.id===playingClip.assetId):selectedAsset;
  const total=clips.reduce((n,c)=>Math.max(n,(c.timelineStart||0)+durationOf(c)),0);
  useEffect(()=>{try{localStorage.setItem(keyFor(projectId),JSON.stringify(clips));}catch{}},[clips,projectId]);
  useEffect(()=>{setStart(0);setEnd(asset?.durationSeconds||0);setPlaying(false);},[selectedId,asset?.durationSeconds]);
  useEffect(()=>{
    if(!playing||!playingClip||!current||!video.current)return;
    const v=video.current;
    const begin=()=>{v.currentTime=playingClip.start;void v.play().catch(()=>setPlaying(false));};
    v.addEventListener('loadedmetadata',begin);
    if(v.readyState>=1)begin();
    return ()=>v.removeEventListener('loadedmetadata',begin);
  },[playing,playIndex,current?.id]);
  function addClip(item:Asset,trackId:TrackId){
    const isAudio=item.mediaType==='audio';
    if(trackId.startsWith('audio')!==isAudio){setMessage(isAudio?'Audio files belong on an audio track.':'Video files belong on a video track.');return;}
    const duration=item.durationSeconds&&item.durationSeconds>0?item.durationSeconds:30;
    const clip:Clip={id:crypto.randomUUID(),assetId:item.id,start:0,end:duration,trackId,timelineStart:clips.reduce((n,c)=>Math.max(n,(c.timelineStart||0)+durationOf(c)),0)};
    setClips(c=>[...c,clip]);onSelect(item.id);setMessage(item.name+' added to '+TRACKS.find(t=>t.id===trackId)?.name+'.');
  }
  function moveClip(id:string,trackId:TrackId,beforeId?:string,atTime?:number){
    setPlaying(false);
    setClips(old=>{
      const item=old.find(c=>c.id===id);if(!item)return old;
      const source=assets.find(a=>a.id===item.assetId);if(!source)return old;
      if(trackId.startsWith('audio')!==(source.mediaType==='audio'))return old;
      const rest=old.filter(c=>c.id!==id);
      const target=rest.filter(c=>(c.trackId||'video-1')===trackId);
      const at=beforeId?target.findIndex(c=>c.id===beforeId):-1;
      target.splice(at<0?target.length:at,0,{...item,trackId,...(atTime===undefined?{}:{timelineStart:Math.max(0,atTime)})});
      const others=rest.filter(c=>(c.trackId||'video-1')!==trackId);
      return [...others,...target];
    });
  }
  function splitSelectedClip(){
    const clip=clips.find(c=>c.id===selectedClipId);if(!clip){setMessage('Select a timeline clip first.');return;}
    const localTime=playhead-(clip.timelineStart||0)+clip.start;
    if(localTime<=clip.start+0.05||localTime>=clip.end-0.05){setMessage('Move the playhead inside the selected clip to split it.');return;}
    const left={...clip,end:localTime};const right={...clip,id:crypto.randomUUID(),start:localTime,timelineStart:playhead};
    setClips(old=>old.flatMap(c=>c.id===clip.id?[left,right]:[c]));setSelectedClipId(right.id);setMessage('Clip split at '+playhead.toFixed(2)+' seconds.');
  }
  function duplicateSelectedClip(){
    const clip=clips.find(c=>c.id===selectedClipId);if(!clip){setMessage('Select a timeline clip first.');return;}
    const copy={...clip,id:crypto.randomUUID(),timelineStart:(clip.timelineStart||0)+durationOf(clip)};setClips(old=>[...old,copy]);setSelectedClipId(copy.id);setMessage('Clip duplicated after the original.');
  }
  function removeSelectedClip(){if(!selectedClipId)return;setClips(old=>old.filter(c=>c.id!==selectedClipId));setSelectedClipId(null);setMessage('Selected clip removed.');}
  function addFromSource(id:string,trackId:TrackId){
    const item=assets.find(a=>a.id===id);if(item)addClip(item,trackId);
  }
  function advance(){
    if(!playing)return;
    if(playIndex+1<ordered.length)setPlayIndex(i=>i+1);else setPlaying(false);
  }
  function addMarkedClip(){
    if(!asset||!Number.isFinite(start)||!Number.isFinite(end)||start<0||end<=start||(asset.durationSeconds&&end>asset.durationSeconds+0.1)){setMessage('Choose valid in and out points within the source video.');return;}
    setClips(c=>[...c,{id:crypto.randomUUID(),assetId:asset.id,start,end,trackId:'video-1',timelineStart:c.reduce((n,x)=>Math.max(n,(x.timelineStart||0)+durationOf(x)),0)}]);setMessage('Trimmed clip added to Video 1.');
  }
  return <section className="media-timeline">
    <div className="timeline-topbar"><div><div className="timeline-kicker">EDIT WORKSPACE</div><h2>Multitrack editor</h2><p>Drag media from the bin onto a track. Reorder clips or move them between compatible tracks.</p></div><div className="timeline-top-actions"><button disabled={!clips.length} onClick={()=>{setPlayIndex(0);setPlaying(true);}}>▶ Play sequence</button><button disabled={!playing} onClick={()=>{video.current?.pause();setPlaying(false);}}>Stop</button><button disabled={!selectedClipId} onClick={splitSelectedClip}>Split</button><button disabled={!selectedClipId} onClick={duplicateSelectedClip}>Duplicate</button><button disabled={!selectedClipId} onClick={removeSelectedClip}>Delete</button></div></div>
    <div className="timeline-preview-stage">
      <div className="timeline-preview-frame">
        {current?(current.mediaType==='audio'?<div className="timeline-audio-preview"><span>♫</span><b>{current.name}</b><small>Audio source selected</small></div>:<video key={current.id+':'+(playing?playIndex:'source')} ref={video} src={current.fileUrl} muted={muted} controls playsInline preload="metadata" onTimeUpdate={e=>{if(playingClip&&e.currentTarget.currentTime>=playingClip.start+durationOf(playingClip)){e.currentTarget.pause();advance();}}} onEnded={advance}/>):<div className="timeline-preview-empty"><span>▶</span><b>Preview monitor</b><small>Select a video or drop one onto a video track.</small></div>}
      </div>
      <div className="timeline-preview-tools"><span>{current?.name||'No clip selected'}</span><button onClick={()=>setMuted(v=>!v)}>{muted?'Audio off · click to enable':'Audio on · click to mute'}</button></div>
    </div>
    <div className="timeline-source-controls">
      <label>Source video<select value={selectedId} onChange={e=>{setPlaying(false);onSelect(e.target.value);}}><option value="">Choose video…</option>{assets.filter(a=>a.mediaType==='video').map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
      {asset&&<><label>In<input type="number" min="0" step="0.1" value={start} onChange={e=>setStart(Number(e.target.value))}/></label><button onClick={()=>setStart(Math.round((video.current?.currentTime||0)*10)/10)}>Set in</button><label>Out<input type="number" min="0" step="0.1" value={end} onChange={e=>setEnd(Number(e.target.value))}/></label><button onClick={()=>setEnd(Math.round((video.current?.currentTime||0)*10)/10)}>Set out</button><button className="timeline-add-clip" onClick={addMarkedClip}>＋ Add trimmed clip</button></>}
    </div>
    {message&&<p className="timeline-message" role="status">{message}</p>}
    <div className="timeline-ruler-head"><b>Sequence timeline</b><span>{clips.length} clips · {total.toFixed(1)} sec · playhead {playhead.toFixed(1)}s</span><label>Zoom <input aria-label="Timeline zoom" type="range" min="8" max="42" value={zoom} onChange={e=>setZoom(Number(e.target.value))}/></label></div>
    <div className="timeline-ruler-scroll"><div className="timeline-ruler" style={{width:Math.max(520,total*zoom+32),backgroundSize:(zoom*5)+'px 100%'}}>{Array.from({length:Math.ceil(total/5)+2},(_,i)=><span key={i} style={{left:i*5*zoom}}>{i*5}s</span>)}</div></div>
    <div className="timeline-tracks">
      {TRACKS.map(track=>{
        const lane=ordered.filter(c=>(c.trackId||'video-1')===track.id);
        return <div className={'timeline-track '+(track.kind==='audio'?'audio-track':'')} key={track.id}>
          <div className="timeline-track-label"><b>{track.name}</b><small>{track.kind==='audio'?'AUDIO':'VIDEO'}</small>{track.kind==='audio'&&<div className="timeline-track-mix"><input aria-label={track.name+' volume'} type="range" min="0" max="2" step="0.05" value={trackMix[track.id].volume} onChange={e=>setTrackMix(old=>({...old,[track.id]:{...old[track.id],volume:Number(e.target.value)}}))}/><button onClick={()=>setTrackMix(old=>({...old,[track.id]:{...old[track.id],muted:!old[track.id].muted}}))}>{trackMix[track.id].muted?'Muted':'Mute'}</button></div>}</div>
          <div className="timeline-track-lane" style={{backgroundSize:(zoom*5)+"px 100%",width:Math.max(520,total*zoom+32),minWidth:Math.max(520,total*zoom+32)}} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const clipId=e.dataTransfer.getData('application/mycomind-clip');const assetId=e.dataTransfer.getData('application/mycomind-asset');const at=Math.max(0,(e.clientX-e.currentTarget.getBoundingClientRect().left)/zoom);if(clipId)moveClip(clipId,track.id,undefined,at);else if(assetId){addFromSource(assetId,track.id);}}} onClick={e=>{const at=Math.max(0,(e.clientX-e.currentTarget.getBoundingClientRect().left)/zoom);setPlayhead(at);setPlaying(false);}}><div className="timeline-playhead" style={{left:playhead*zoom}} aria-hidden="true"/>{lane.length?lane.map((clip,i)=>{
            const item=assets.find(a=>a.id===clip.assetId);
            return <div className={'timeline-clip '+(track.kind==='audio'?'audio-clip ':'')+(selectedClipId===clip.id?'selected-timeline-clip':'')} key={clip.id} style={{position:'absolute',left:(clip.timelineStart||0)*zoom,width:Math.max(24,durationOf(clip)*zoom),maxWidth:'none',opacity:dragClip===clip.id ? .45 : 1}} draggable onDragStart={e=>{setDragClip(clip.id);e.dataTransfer.setData('application/mycomind-clip',clip.id);}} onDragEnd={()=>setDragClip(null)} onClick={e=>{e.stopPropagation();setSelectedClipId(clip.id);onSelect(clip.assetId);setStart(clip.start);setEnd(clip.end);setPlayhead(clip.timelineStart||0);}} >
              <span className="timeline-clip-index">{i+1}</span>{item?.thumbnailUrl&&track.kind==='video'?<img className="timeline-clip-thumb" src={item.thumbnailUrl} alt=""/>:null}<b>{item?.name||'Missing media'}</b><small>{clip.start.toFixed(1)}–{clip.end.toFixed(1)}s</small><button title="Remove clip" onClick={()=>{setPlaying(false);setClips(old=>old.filter(c=>c.id!==clip.id));}}>×</button>
            </div>;
          }):<span className="timeline-drop-hint">Drop {track.kind} media here</span>}</div>
        </div>;
      })}
    </div>
    <div className="timeline-source-bin"><div><b>Media bin</b><small>Drag an item onto its matching track</small></div><div className="timeline-bin-items">{assets.map(item=><button key={item.id} draggable onDragStart={e=>e.dataTransfer.setData('application/mycomind-asset',item.id)} onClick={()=>onSelect(item.id)} className={selectedId===item.id?'selected':''}><span>{item.mediaType==='audio'?'♫':'▣'}</span><b>{item.name}</b><small>{item.mediaType.toUpperCase()}</small></button>)}</div></div>
    <div className="timeline-export-panel"><div><b>Export sequence</b><small>Render the timeline to an MP4 file in your Media Library. Video tracks composite and audio tracks mix in the export.</small></div><label>Resolution<select value={exportWidth+'x'+exportHeight} onChange={e=>{const [w,h]=e.target.value.split('x');setExportWidth(w);setExportHeight(h);}}><option value="1920x1080">1080p · Full HD</option><option value="1280x720">720p · HD</option><option value="3840x2160">2160p · 4K</option></select></label><label>Frame rate<select value={exportFps} onChange={e=>setExportFps(e.target.value)}><option value="24">24 fps</option><option value="30">30 fps</option><option value="60">60 fps</option></select></label><button disabled={!clips.length} onClick={()=>onExport(clips.map(c=>({id:c.id,assetId:c.assetId,trackId:c.trackId||'video-1',start:c.start,end:c.end,timelineStart:c.timelineStart||0,volume:trackMix[c.trackId||'video-1']?.muted?0:(trackMix[c.trackId||'video-1']?.volume??1)})),{width:Number(exportWidth),height:Number(exportHeight),fps:Number(exportFps)})}>Export MP4</button></div>
    <div className="timeline-note">Editing is non-destructive. Export uses the current clip positions, source in/out points, video layers and audio tracks.</div>
  </section>;
}
