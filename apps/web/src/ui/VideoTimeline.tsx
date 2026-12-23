import { useEffect, useMemo, useRef, useState } from 'react';

type Asset = {id:string;name:string;mediaType:string;fileUrl:string;durationSeconds?:number|null;thumbnailUrl?:string|null};
type TrackId = 'video-1'|'video-2'|'audio-1'|'audio-2';
type Clip = {id:string;assetId:string;start:number;end:number;trackId?:TrackId};
const TRACKS:{id:TrackId;name:string;kind:'video'|'audio'}[]=[
  {id:'video-1',name:'Video 1',kind:'video'},
  {id:'video-2',name:'Video 2 / Overlay',kind:'video'},
  {id:'audio-1',name:'Audio 1 / Music',kind:'audio'},
  {id:'audio-2',name:'Audio 2 / Effects',kind:'audio'}
];
const keyFor=(projectId:string)=>'mycomind.video.timeline.v1.'+projectId;
function readClips(projectId:string):Clip[] {
  try { const v=JSON.parse(localStorage.getItem(keyFor(projectId))||'[]'); return Array.isArray(v)?v.map((c:any)=>({...c,trackId:c.trackId||'video-1'})):[]; } catch { return []; }
}
const durationOf=(clip:Clip)=>Math.max(0,clip.end-clip.start);
export function VideoTimeline({assets,selectedId,onSelect,projectId}:{assets:Asset[];selectedId:string;onSelect:(id:string)=>void;projectId:string}) {
  const [clips,setClips]=useState<Clip[]>(()=>readClips(projectId));
  const [start,setStart]=useState(0);
  const [end,setEnd]=useState(0);
  const [playing,setPlaying]=useState(false);
  const [playIndex,setPlayIndex]=useState(0);
  const [muted,setMuted]=useState(true);
  const [message,setMessage]=useState('');
  const [dragClip,setDragClip]=useState<string|null>(null);
  const video=useRef<HTMLVideoElement>(null);
  const selectedAsset=assets.find(a=>a.id===selectedId);
  const asset=selectedAsset?.mediaType==='video'?selectedAsset:undefined;
  const ordered=useMemo(()=>clips.map((clip,index)=>({...clip,index})),[clips]);
  const playingClip=playing?ordered[playIndex]:undefined;
  const current=playingClip?assets.find(a=>a.id===playingClip.assetId):selectedAsset;
  const total=clips.reduce((n,c)=>n+durationOf(c),0);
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
    if((trackId==='audio-1')!==isAudio){setMessage(isAudio?'Audio files belong on an audio track.':'Video files belong on a video track.');return;}
    const duration=item.durationSeconds&&item.durationSeconds>0?item.durationSeconds:30;
    const clip:Clip={id:crypto.randomUUID(),assetId:item.id,start:0,end:duration,trackId};
    setClips(c=>[...c,clip]);onSelect(item.id);setMessage(item.name+' added to '+TRACKS.find(t=>t.id===trackId)?.name+'.');
  }
  function moveClip(id:string,trackId:TrackId,beforeId?:string){
    setPlaying(false);
    setClips(old=>{
      const item=old.find(c=>c.id===id);if(!item)return old;
      const source=assets.find(a=>a.id===item.assetId);if(!source)return old;
      if((trackId==='audio-1')!==(source.mediaType==='audio'))return old;
      const rest=old.filter(c=>c.id!==id);
      const target=rest.filter(c=>(c.trackId||'video-1')===trackId);
      const at=beforeId?target.findIndex(c=>c.id===beforeId):-1;
      target.splice(at<0?target.length:at,0,{...item,trackId});
      const others=rest.filter(c=>(c.trackId||'video-1')!==trackId);
      return [...others,...target];
    });
  }
  function addFromSource(id:string,trackId:TrackId){
    const item=assets.find(a=>a.id===id);if(item)addClip(item,trackId);
  }
  function advance(){
    if(!playing)return;
    if(playIndex+1<ordered.length)setPlayIndex(i=>i+1);else setPlaying(false);
  }
  function addMarkedClip(){
    if(!asset||!Number.isFinite(start)||!Number.isFinite(end)||start<0||end<=start||(asset.durationSeconds&&end>asset.durationSeconds+0.1)){setMessage('Choose valid in and out points within the source video.');return;}
    setClips(c=>[...c,{id:crypto.randomUUID(),assetId:asset.id,start,end,trackId:'video-1'}]);setMessage('Trimmed clip added to Video 1.');
  }
  return <section className="media-timeline">
    <div className="timeline-topbar"><div><div className="timeline-kicker">EDIT WORKSPACE</div><h2>Multitrack editor</h2><p>Drag media from the bin onto a track. Reorder clips or move them between compatible tracks.</p></div><div className="timeline-top-actions"><button disabled={!clips.length} onClick={()=>{setPlayIndex(0);setPlaying(true);}}>▶ Play sequence</button><button disabled={!playing} onClick={()=>{video.current?.pause();setPlaying(false);}}>Stop</button></div></div>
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
    <div className="timeline-ruler-head"><b>Sequence timeline</b><span>{clips.length} clips · {total.toFixed(1)} sec total</span></div>
    <div className="timeline-tracks">
      {TRACKS.map(track=>{
        const lane=ordered.filter(c=>(c.trackId||'video-1')===track.id);
        return <div className={'timeline-track '+(track.kind==='audio'?'audio-track':'')} key={track.id} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const clipId=e.dataTransfer.getData('application/mycomind-clip');const assetId=e.dataTransfer.getData('application/mycomind-asset');if(clipId)moveClip(clipId,track.id);else if(assetId)addFromSource(assetId,track.id);}}>
          <div className="timeline-track-label"><b>{track.name}</b><small>{track.kind==='audio'?'AUDIO':'VIDEO'}</small></div>
          <div className="timeline-track-lane">{lane.length?lane.map((clip,i)=>{
            const item=assets.find(a=>a.id===clip.assetId);
            return <div className={'timeline-clip '+(track.kind==='audio'?'audio-clip':'')} key={clip.id} draggable onDragStart={e=>{setDragClip(clip.id);e.dataTransfer.setData('application/mycomind-clip',clip.id);}} onDragEnd={()=>setDragClip(null)} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();e.stopPropagation();const id=e.dataTransfer.getData('application/mycomind-clip');if(id&&id!==clip.id)moveClip(id,track.id,clip.id);}} style={{opacity:dragClip===clip.id ? .45 : 1}}>
              <span className="timeline-clip-index">{i+1}</span><b>{item?.name||'Missing media'}</b><small>{clip.start.toFixed(1)}–{clip.end.toFixed(1)}s</small><button title="Remove clip" onClick={()=>{setPlaying(false);setClips(old=>old.filter(c=>c.id!==clip.id));}}>×</button>
            </div>;
          }):<span className="timeline-drop-hint">Drop {track.kind} media here</span>}</div>
        </div>;
      })}
    </div>
    <div className="timeline-source-bin"><div><b>Media bin</b><small>Drag an item onto its matching track</small></div><div className="timeline-bin-items">{assets.map(item=><button key={item.id} draggable onDragStart={e=>e.dataTransfer.setData('application/mycomind-asset',item.id)} onClick={()=>onSelect(item.id)} className={selectedId===item.id?'selected':''}><span>{item.mediaType==='audio'?'♫':'▣'}</span><b>{item.name}</b><small>{item.mediaType.toUpperCase()}</small></button>)}</div></div>
    <div className="timeline-note">Audio starts muted. Track layout and clip order are saved locally for this project. Full synchronized compositing, mixing, and final multi-track rendering are not yet connected.</div>
  </section>;
}
