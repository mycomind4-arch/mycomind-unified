import './config/paths';
import { sqlite } from './db';
import { spawn, type ChildProcess } from 'node:child_process';
import { createReadStream, existsSync } from 'node:fs';
import { copyFile, lstat, realpath, rename, unlink } from 'node:fs/promises';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { extname, join, resolve, basename, relative, sep, isAbsolute } from 'node:path';
import { homedir } from 'node:os';
import { searchMedia } from './web-search';
import { DownloadQueue, crawlMediaLinks, downloadDirectHttpFile, probeDirectHttp } from '../../../packages/media-download-engine/src/index';
import { WhisperLocalProvider, type WhisperModel, type WhisperTask } from './providers/whisper-transcription';

const home = resolve(process.env.MYCOMIND_HOME || join(homedir(), '.mycomind'));
export const mediaRoot = resolve(home, 'media');
const originalRoot = join(mediaRoot, 'originals');
const editedRoot = join(mediaRoot, 'edited');
const thumbnailRoot = join(mediaRoot, 'thumbnails');
const cacheRoot = join(mediaRoot, 'cache', 'thumbnails');
const maxDownloadBytes = 5 * 1024 * 1024 * 1024;
const maxImageDownloadBytes = 50 * 1024 * 1024;
const children = new Map<string, ChildProcess>();
const downloadAborts = new Map<string, AbortController>();
type MediaPreviewSession = { url:string; expiresAt:number };
const mediaPreviewSessions = new Map<string, MediaPreviewSession>();
const previewSessionTtlMs = 20 * 60 * 1000;
let activeEdits = 0;
const maxDownloads = 2;
const maxEdits = 1;
const downloadQueue = new DownloadQueue(maxDownloads, async id => {
  const row = job(id);
  if (row?.status === 'queued' && row.kind === 'image-download') await runImageDownload(id, JSON.parse(row.input_json));
  else if (row?.status === 'queued') await runDownload(id, JSON.parse(row.input_json));
});

for (const dir of [mediaRoot, originalRoot, editedRoot, thumbnailRoot, cacheRoot]) await mkdir(dir, { recursive: true });
sqlite.exec(`
CREATE TABLE IF NOT EXISTS media_jobs (
  id TEXT PRIMARY KEY, kind TEXT NOT NULL, status TEXT NOT NULL, progress REAL NOT NULL DEFAULT 0,
  message TEXT NOT NULL DEFAULT '', input_json TEXT NOT NULL, output_path TEXT, error TEXT,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS media_assets (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, path TEXT NOT NULL UNIQUE, media_type TEXT NOT NULL,
  mime_type TEXT NOT NULL, size_bytes INTEGER NOT NULL, source_url TEXT, parent_id TEXT,
  thumbnail_path TEXT, duration_seconds REAL, metadata_json TEXT, created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_media_assets_created ON media_assets(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_media_jobs_created ON media_jobs(created_at DESC);
`);
const mediaAssetColumns = sqlite.pragma('table_info(media_assets)') as Array<{ name: string }>;
if (!mediaAssetColumns.some(column => column.name === 'metadata_json')) sqlite.exec('ALTER TABLE media_assets ADD COLUMN metadata_json TEXT');
for (const table of ['media_assets','media_jobs']) {
  const columns=sqlite.pragma('table_info('+table+')') as Array<{name:string}>;
  if(!columns.some(c=>c.name==='project_id')) sqlite.exec('ALTER TABLE '+table+' ADD COLUMN project_id TEXT');
  sqlite.exec('CREATE INDEX IF NOT EXISTS idx_'+table+'_project ON '+table+'(project_id)');
}
sqlite.prepare("UPDATE media_jobs SET status='interrupted', message='MycoMind restarted before this job completed.', updated_at=? WHERE status IN ('queued','downloading','processing')").run(new Date().toISOString());

type JobRow = { project_id:string|null; id:string; kind:string; status:string; progress:number; message:string; input_json:string; output_path:string|null; error:string|null; created_at:string; updated_at:string };
type AssetRow = { project_id:string|null; id:string; name:string; path:string; media_type:string; mime_type:string; size_bytes:number; source_url:string|null; parent_id:string|null; thumbnail_path:string|null; duration_seconds:number|null; metadata_json:string|null; created_at:string };
const now = () => new Date().toISOString();
const bin = (name:string) => {
  const env = process.env['MYCOMIND_' + name.toUpperCase().replace(/[^A-Z]/g,'_')];
  if (env) return env;
  for (const directory of (process.env.PATH || '').split(':').filter(Boolean)) {
    const candidate=join(directory,name);
    if(existsSync(candidate)) return candidate;
  }
  return name;
};
const ytDlp = () => bin('yt-dlp');
const ffmpeg = () => bin('ffmpeg');
const ffprobe = () => bin('ffprobe');
const updateJob = (id:string, patch:Partial<Pick<JobRow,'status'|'progress'|'message'|'output_path'|'error'>>) => {
  const fields = Object.keys(patch) as Array<keyof typeof patch>;
  if (!fields.length) return;
  const columns = fields.map(field => `${String(field)}=?`).join(',');
  sqlite.prepare(`UPDATE media_jobs SET ${columns}, updated_at=? WHERE id=?`)
    .run(...fields.map(field => patch[field] ?? null), now(), id);
};
function publicJob(row:JobRow) {
  return { projectId:row.project_id, id:row.id, kind:row.kind, status:row.status, progress:row.progress, message:row.message, outputPath:row.output_path, error:row.error, createdAt:row.created_at, updatedAt:row.updated_at };
}
function publicAsset(row:AssetRow) {
  let provenance: Record<string,string>|null = null;
  try { provenance = row.metadata_json ? JSON.parse(row.metadata_json) as Record<string,string> : null; } catch { provenance = null; }
  return { projectId:row.project_id, id:row.id, name:row.name, mediaType:row.media_type, mimeType:row.mime_type, sizeBytes:row.size_bytes, sourceUrl:row.source_url, parentId:row.parent_id, durationSeconds:row.duration_seconds, provenance, createdAt:row.created_at, fileUrl:'/api/media/assets/'+row.id+'/file', thumbnailUrl:row.thumbnail_path ? '/api/media/assets/'+row.id+'/thumbnail' : null };
}
function isPrivateAddress(address:string) {
  if (isIP(address) === 4) {
    const p = address.split('.').map(Number);
    return p[0]===0 || p[0]===10 || p[0]===127 || p[0]>=224 || (p[0]===169&&p[1]===254) || (p[0]===172&&p[1]>=16&&p[1]<=31) || (p[0]===192&&p[1]===168) || (p[0]===100&&p[1]>=64&&p[1]<=127);
  }
  const v = address.toLowerCase();
  return v==='::1' || v==='::' || v.startsWith('fc') || v.startsWith('fd') || /^fe[89ab]/.test(v) || v.startsWith('ff') || v.startsWith('::ffff:');
}
export async function validatePublicMediaUrl(raw:string) {
  let url:URL;
  try { url = new URL(raw); } catch { throw new Error('Enter a valid video URL.'); }
  if (!['http:','https:'].includes(url.protocol) || url.username || url.password) throw new Error('Only public HTTP or HTTPS media URLs are supported.');
  if (url.hostname === 'localhost' || url.hostname.endsWith('.localhost') || url.hostname.endsWith('.local')) throw new Error('Local network URLs cannot be used as media sources.');
  const literal = isIP(url.hostname);
  const addresses = literal ? [{address:url.hostname}] : await lookup(url.hostname,{all:true,verbatim:true}).catch(() => []);
  if (!addresses.length || addresses.some(item => isPrivateAddress(item.address))) throw new Error('The media URL does not resolve exclusively to public internet addresses.');
  return url;
}
function addAsset(filePath:string, sourceUrl:string|null, parentId:string|null, thumbnailPath:string|null, duration:number|null, assetId?:string, provenance?:Record<string,string>, projectId:string|null=null) {
  const info = stat(filePath, { bigint:false });
  return info.then(file => {
    const id = assetId || randomUUID();
    const ext = extname(filePath).toLowerCase();
    const video = ['.mp4','.m4v','.mov','.webm','.mkv','.avi','.ogv'].includes(ext);
    const audio = ['.mp3','.m4a','.aac','.wav','.flac','.ogg','.opus'].includes(ext);
    const image = ['.jpg','.jpeg','.png','.webp','.gif','.avif'].includes(ext);
    const mime = ({'.mp4':'video/mp4','.m4v':'video/mp4','.mov':'video/quicktime','.webm':'video/webm','.mkv':'video/x-matroska','.avi':'video/x-msvideo','.ogv':'video/ogg','.mp3':'audio/mpeg','.m4a':'audio/mp4','.aac':'audio/aac','.wav':'audio/wav','.flac':'audio/flac','.ogg':'audio/ogg','.opus':'audio/ogg','.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.webp':'image/webp','.avif':'image/avif','.txt':'text/plain'} as Record<string,string>)[ext] || 'application/octet-stream';
    sqlite.prepare('INSERT INTO media_assets (id,name,path,media_type,mime_type,size_bytes,source_url,parent_id,thumbnail_path,duration_seconds,metadata_json,created_at,project_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .run(id,basename(filePath),filePath,video?'video':audio?'audio':image?'image':'file',mime,file.size,sourceUrl,parentId,thumbnailPath,duration,provenance?JSON.stringify(provenance):null,now(),projectId);
    return sqlite.prepare('SELECT * FROM media_assets WHERE id=?').get(id) as AssetRow;
  });
}
async function probeDuration(path:string):Promise<number|null> {
  // Prefer ffprobe when installed. Some standalone FFmpeg builds omit it, so
  // fall back to FFmpeg's input inspection instead of silently losing duration.
  try {
    const result = await new Promise<string>((resolveText,reject) => {
      const child = spawn(ffprobe(),['-v','error','-show_entries','format=duration','-of','default=noprint_wrappers=1:nokey=1',path],{stdio:['ignore','pipe','ignore']});
      let out=''; child.stdout.on('data',chunk=>out+=chunk); child.on('error',reject); child.on('close',code=>code===0?resolveText(out.trim()):reject(new Error('ffprobe failed')));
    });
    const n = Number(result); if(Number.isFinite(n) && n>=0) return n;
  } catch { /* Continue with the FFmpeg fallback below. */ }
  try {
    const details = await new Promise<string>((resolveText,reject) => {
      const child = spawn(ffmpeg(),['-hide_banner','-i',path,'-f','null','-'],{stdio:['ignore','ignore','pipe']});
      let err=''; child.stderr.on('data',chunk=>err+=chunk); child.on('error',reject);
      // FFmpeg exits non-zero because this probe intentionally supplies no output.
      child.on('close',()=>resolveText(err));
    });
    const match=details.match(/Duration:\s*(\d{2}):(\d{2}):(\d{2}(?:\.\d+)?)/);
    if(!match) return null;
    const duration=Number(match[1])*3600+Number(match[2])*60+Number(match[3]);
    return Number.isFinite(duration)?duration:null;
  } catch { return null; }
}
async function makeThumbnail(path:string,id:string) {
  const output = join(thumbnailRoot,id+'.jpg');
  await new Promise<void>((resolvePromise,reject) => {
    const child=spawn(ffmpeg(),['-hide_banner','-loglevel','error','-y','-ss','1','-i',path,'-frames:v','1','-vf','scale=640:-2',output],{stdio:['ignore','ignore','pipe']});
    let err=''; child.stderr.on('data',chunk=>err+=chunk); child.on('error',reject); child.on('close',code=>code===0?resolvePromise():reject(new Error(err.slice(-1000)||'Thumbnail generation failed.')));
  });
  return output;
}
function job(id:string) { return sqlite.prepare('SELECT * FROM media_jobs WHERE id=?').get(id) as JobRow|undefined; }
function createJob(kind:string,input:unknown,projectId:string|null=null) {
  const id=randomUUID(), stamp=now();
  sqlite.prepare('INSERT INTO media_jobs (id,kind,status,progress,message,input_json,created_at,updated_at,project_id) VALUES (?,?,?,0,?,?,?,?,?)').run(id,kind,'queued','Waiting in queue.',JSON.stringify(input),stamp,stamp,projectId);
  return publicJob(job(id)!);
}
async function runDownload(id:string,input:{url:string;quality:string;start?:number;end?:number}) {
  updateJob(id,{status:'downloading',message:'Connecting to media source…',progress:0});
  let directFallbackReason='';
  try {
    const url=await validatePublicMediaUrl(input.url);
    const controller=new AbortController();
    downloadAborts.set(id,controller);
    try {
      const direct=await downloadDirectHttpFile({
        url:url.toString(),
        directory:originalRoot,
        partialDirectory:join(mediaRoot,'partials'),
        signal:controller.signal,
        maxBytes:maxDownloadBytes,
        validateUrl:validatePublicMediaUrl,
        onProgress:(downloaded,total)=>{
          if(downloaded>maxDownloadBytes) throw new Error('The download exceeded MycoMind’s 5 GB limit.');
          updateJob(id,{
            progress:total?Math.max(0,Math.min(99,downloaded/total*100)):0,
            message:total?'Direct HTTP · '+Math.round(downloaded/total*100)+'%':'Direct HTTP · '+(downloaded/1024/1024).toFixed(1)+' MB'
          });
        }
      });
      if(job(id)?.status==='cancelled') return;
      const duration=await probeDuration(direct.path);
      const assetId=randomUUID();
      const thumb=await makeThumbnail(direct.path,assetId).catch(()=>null);
      const asset=await addAsset(direct.path,input.url,null,thumb,duration,assetId,undefined,job(id)?.project_id||null);
      updateJob(id,{status:'completed',progress:100,message:'Saved direct HTTP file to Media Library.',output_path:asset.id});
      return;
    } catch(directError) {
      if(job(id)?.status==='cancelled' || controller.signal.aborted) return;
      directFallbackReason=directError instanceof Error?directError.message:String(directError);
      updateJob(id,{progress:0,message:'Direct file unavailable; trying site-specific extractor…'});
    } finally {
      downloadAborts.delete(id);
    }
    const template=join(originalRoot,'%(title).180B [%(id)s].%(ext)s');
    const formats:Record<string,string>={best:'bv*+ba/b',1080:'bv*[height<=1080]+ba/b[height<=1080]',720:'bv*[height<=720]+ba/b[height<=720]',480:'bv*[height<=480]+ba/b[height<=480]',360:'bv*[height<=360]+ba/b[height<=360]',audio:'bestaudio/best'};
    const quality=formats[input.quality]?input.quality:'best';
    const args=[...(input.start!==undefined&&input.end!==undefined?['--download-sections','*'+input.start+'-'+input.end]:[]),'--no-playlist','--newline','--progress','--restrict-filenames','--no-overwrites','--max-filesize',String(maxDownloadBytes),'--socket-timeout','20','--retries','3','--fragment-retries','3','--concurrent-fragments','4','-f',formats[quality],...(quality==='audio'?['--extract-audio','--audio-format','mp3']:['--merge-output-format','mp4']),'-o',template,'--print','after_move:%(filepath)s',url.toString()];
    let finalPath='';
    await new Promise<void>((resolvePromise,reject) => {
      const child=spawn(ytDlp(),args,{stdio:['ignore','pipe','pipe'],env:process.env});
      children.set(id,child); let stderr='';
      const consume=(chunk:Buffer) => {
        for(const line of chunk.toString().split(/\r?\n/)) {
          const percent=line.match(/\[download\]\s+([\d.]+)%/);
          if(percent) updateJob(id,{progress:Math.max(0,Math.min(99,Number(percent[1]))),message:line.trim().slice(0,220)});
          const saved=line.trim();
          if(saved.startsWith(originalRoot+'/') || saved.startsWith(originalRoot+'\\')) finalPath=saved;
        }
      };
      child.stdout.on('data',consume);
      child.stderr.on('data',chunk=>{stderr=(stderr+chunk.toString()).slice(-4000);consume(chunk);});
      child.on('error',reject);
      child.on('close',code=>{children.delete(id); if(code===0) resolvePromise(); else reject(new Error(stderr.trim().split('\n').slice(-5).join(' ')||'Download failed.'));});
      const cancelCheck=()=>{ if(job(id)?.status==='cancelled') child.kill('SIGTERM'); };
      const timer=setInterval(cancelCheck,500);
      child.once('close',()=>clearInterval(timer));
    }).then(async()=>{
      const current=job(id); if(current?.status==='cancelled') return;
      const path=finalPath;
      if(!path) throw new Error('Download finished but the saved file could not be located.');
      const duration=await probeDuration(path);
      const assetId=randomUUID();
      const thumb=await makeThumbnail(path,assetId).catch(()=>null);
      const asset=await addAsset(path,input.url,null,thumb,duration,assetId,undefined,job(id)?.project_id||null);
      updateJob(id,{status:'completed',progress:100,message:'Saved to Media Library.',output_path:asset.id});
    });
  } catch(error) {
    if(job(id)?.status!=='cancelled') updateJob(id,{status:'failed',message:'Download failed.',error:[error instanceof Error?error.message:String(error),directFallbackReason?'Direct HTTP: '+directFallbackReason:''].filter(Boolean).join(' | ')});
  }
}

type StockImageDownloadInput = {
  downloadUrl: string; sourceUrl: string; title?: string; provider?: string;
  license?: string; licenseUrl?: string; creator?: string; creatorUrl?: string; attribution?: string;
};

async function runImageDownload(id:string,input:StockImageDownloadInput) {
  updateJob(id,{status:'downloading',message:'Downloading stock image and preserving its license details.',progress:0});
  const controller=new AbortController();
  downloadAborts.set(id,controller);
  try {
    const direct=await downloadDirectHttpFile({
      url:input.downloadUrl, directory:originalRoot, partialDirectory:join(mediaRoot,'partials'),
      signal:controller.signal, maxBytes:maxImageDownloadBytes, validateUrl:validatePublicMediaUrl,
      onProgress:(downloaded,total)=>updateJob(id,{progress:total?Math.max(0,Math.min(99,downloaded/total*100)):0,message:total?'Image download · '+Math.round(downloaded/total*100)+'%':'Image download · '+(downloaded/1024/1024).toFixed(1)+' MB'})
    });
    if(job(id)?.status==='cancelled' || controller.signal.aborted) { await unlink(direct.path).catch(()=>{}); return; }
    const contentType=direct.contentType.split(';',1)[0].trim().toLowerCase();
    const extension:Record<string,string>={'image/jpeg':'.jpg','image/png':'.png','image/webp':'.webp','image/gif':'.gif','image/avif':'.avif'};
    const ext=extension[contentType];
    if(!ext) { await unlink(direct.path).catch(()=>{}); throw new Error('The selected source did not return a supported raster image.'); }
    let output=direct.path;
    if(extname(output).toLowerCase()!==ext) {
      const target=join(originalRoot,basename(output,extname(output))+ext);
      await rename(output,target); output=target;
    }
    const provenance:Record<string,string>={};
    for(const key of ['title','provider','license','licenseUrl','creator','creatorUrl','attribution'] as const) {
      const value=input[key]?.trim().slice(0,2000);
      if(value) provenance[key]=value;
    }
    provenance.sourceUrl=input.sourceUrl;
    provenance.downloadUrl=input.downloadUrl;
    provenance.assetType='stock-image';
    const asset=await addAsset(output,input.sourceUrl,null,null,null,undefined,provenance,job(id)?.project_id||null);
    updateJob(id,{status:'completed',progress:100,message:'Stock image saved to Media Library with source and license provenance.',output_path:asset.id});
  } catch(error) {
    updateJob(id,{status:controller.signal.aborted?'cancelled':'failed',message:'Stock image download failed.',error:error instanceof Error?error.message:'Unknown image download error.'});
  } finally {
    downloadAborts.delete(id);
  }
}

export async function startStockImageDownload(input:StockImageDownloadInput,projectId:string|null=null) {
  if(!input.downloadUrl?.trim() || !input.sourceUrl?.trim()) throw new Error('The stock image source and download URL are required.');
  const url=await validatePublicMediaUrl(input.downloadUrl);
  const source=new URL(input.sourceUrl);
  if(!['http:','https:'].includes(source.protocol) || source.username || source.password) throw new Error('The stock image source page must be a public HTTP or HTTPS URL.');
  const created=createJob('image-download',{...input,downloadUrl:url.toString(),sourceUrl:source.toString()},projectId);
  downloadQueue.enqueue(created.id);
  return created;
}

export async function startMediaDownload(rawUrl:string,quality='best',start?:number,end?:number,projectId:string|null=null) {
  const url=await validatePublicMediaUrl(rawUrl);
  if(!['best','1080','720','480','360','audio'].includes(quality)) throw new Error('Choose a supported download quality.');
  if((start!==undefined||end!==undefined)&&(!Number.isFinite(start)||!Number.isFinite(end)||start!<0||end!<=start!)) throw new Error('Provide a valid start and end time in seconds.');
  const created=createJob('download',{url:url.toString(),quality,start,end},projectId);
  downloadQueue.enqueue(created.id);
  return created;
}
export async function importLocalMediaFile(rawPath:string,projectId:string|null=null) {
  if(!rawPath.trim()) throw new Error('Choose a media file to import.');
  const selectedInfo=await lstat(rawPath);
  if(selectedInfo.isSymbolicLink()||!selectedInfo.isFile()) throw new Error('Only regular local media files can be imported.');
  const source=await realpath(rawPath);
  const info=await stat(source);
  if(info.size<=0||info.size>maxDownloadBytes) throw new Error('Media file must be between 1 byte and 5 GB.');
  const ext=extname(source).toLowerCase();
  const allowed=new Set(['.mp4','.m4v','.mov','.webm','.mkv','.avi','.ogv','.mp3','.m4a','.aac','.wav','.flac','.ogg','.opus','.jpg','.jpeg','.png','.webp','.gif','.avif']);
  if(!allowed.has(ext)) throw new Error('This file type is not supported by the Media Library.');
  const destination=join(originalRoot,randomUUID().slice(0,8)+'-'+basename(source).replace(/[\\/\0]/g,'_'));
  await copyFile(source,destination);
  const id=randomUUID();
  const duration=await probeDuration(destination);
  const thumbnail=ext.match(/^\.(mp4|m4v|mov|webm|mkv|avi|ogv)$/)?await makeThumbnail(destination,id).catch(()=>null):null;
  const asset=await addAsset(destination,null,null,thumbnail,duration,id,undefined,projectId);
  return publicAsset(asset);
}
export function getMediaJobs(projectId:string|null=null) {
  return (sqlite.prepare('SELECT * FROM media_jobs WHERE project_id IS ? ORDER BY created_at DESC LIMIT 100').all(projectId) as JobRow[]).map(publicJob);
}
export function getMediaJob(id:string) {
  const row=job(id); return row?publicJob(row):null;
}
export function resumeMediaJob(id:string) {
  const row=job(id);
  if(!row || row.kind!=='download' || children.has(id) || downloadAborts.has(id) || !['interrupted','cancelled','failed'].includes(row.status)) return null;
  updateJob(id,{status:'queued',message:'Queued to resume; source must support resuming.',error:null});
  downloadQueue.enqueue(id);
  return getMediaJob(id);
}
export function cancelMediaJob(id:string) {
  const row=job(id); if(!row || !['queued','downloading','processing'].includes(row.status)) return null;
  if(row.status==='queued') downloadQueue.remove(id);
  updateJob(id,{status:'cancelled',message:'Cancelled by user.'});
  children.get(id)?.kill('SIGTERM');
  downloadAborts.get(id)?.abort(new Error('Download cancelled.'));
  return getMediaJob(id);
}
export function listMediaAssets(projectId:string|null=null) {
  return (sqlite.prepare('SELECT * FROM media_assets WHERE project_id IS ? ORDER BY created_at DESC LIMIT 500').all(projectId) as AssetRow[]).map(publicAsset);
}
export function getMediaAsset(id:string) {
  const row=sqlite.prepare('SELECT * FROM media_assets WHERE id=?').get(id) as AssetRow|undefined;
  return row?{...publicAsset(row),path:row.path,thumbnailPath:row.thumbnail_path}:null;
}

export async function transcribeMediaAsset(assetId:string, options:{model?:WhisperModel;language?:string;task?:WhisperTask}={}) {
  if(!assetId.trim() || assetId.length>200) throw new Error('Choose a valid Media Library asset ID.');
  const row=sqlite.prepare('SELECT * FROM media_assets WHERE id=?').get(assetId) as AssetRow|undefined;
  if(!row) throw new Error('The requested Media Library asset was not found.');
  if(row.media_type!=='audio' && row.media_type!=='video') throw new Error('Whisper transcription requires an audio or video asset.');
  if(row.duration_seconds!==null && row.duration_seconds>2*60*60) throw new Error('Whisper transcription is limited to two-hour media files.');
  const selected=await lstat(row.path);
  if(selected.isSymbolicLink() || !selected.isFile()) throw new Error('The Media Library source must be a regular, non-symlink file.');
  const source=await realpath(row.path);
  const sourceRelative=relative(mediaRoot,source);
  if(sourceRelative==='..' || sourceRelative.startsWith('..'+sep) || isAbsolute(sourceRelative)) throw new Error('The Media Library source resolves outside its approved library.');
  const transcription=await new WhisperLocalProvider().transcribeFile(source,{
    model:options.model,
    language:options.language,
    task:options.task,
    durationSeconds:row.duration_seconds,
  });
  const transcriptId=randomUUID();
  const transcriptPath=join(editedRoot,'transcript-'+transcriptId+'.txt');
  await writeFile(transcriptPath,transcription.text,{flag:'wx',mode:0o600});
  try {
    const asset=await addAsset(transcriptPath,null,row.id,null,null,transcriptId,{
      engine:'whisper-local',model:transcription.model,language:transcription.language||'undetected',
      task:transcription.task,sourceAssetId:row.id,
    },row.project_id);
    return {
      sourceAssetId:row.id,sourceName:row.name,transcriptAsset:publicAsset(asset),
      text:transcription.text.slice(0,30000),truncated:transcription.text.length>30000,
      language:transcription.language,model:transcription.model,task:transcription.task,
      segments:transcription.segments.slice(0,1000),segmentsTruncated:transcription.segments.length>1000,
      engine:'whisper-local',automaticModelDownload:false,
    };
  } catch(error) {
    await unlink(transcriptPath).catch(()=>undefined);
    throw error;
  }
}
export type TimelineRenderClip = { id:string; assetId:string; trackId:'video-1'|'video-2'|'audio-1'|'audio-2'; start:number; end:number; timelineStart:number; volume?:number };
export async function startTimelineRender(input:{projectId:string;clips:TimelineRenderClip[];width?:number;height?:number;fps?:number}) {
  if(!input.projectId || input.projectId.length>200) throw new Error('A valid project is required to render this timeline.');
  if(!Array.isArray(input.clips) || !input.clips.length || input.clips.length>100) throw new Error('Add between 1 and 100 clips before exporting.');
  const requestedWidth=Number(input.width||1920),requestedHeight=Number(input.height||1080),requestedFps=Number(input.fps||30);
  const width=Math.max(320,Math.min(3840,Math.floor((Number.isFinite(requestedWidth)?requestedWidth:1920)/2)*2));
  const height=Math.max(180,Math.min(2160,Math.floor((Number.isFinite(requestedHeight)?requestedHeight:1080)/2)*2));
  const fps=Math.max(24,Math.min(60,Math.floor(Number.isFinite(requestedFps)?requestedFps:30)));
  const clips=input.clips.map((clip,index)=>{
    if(!clip || !['video-1','video-2','audio-1','audio-2'].includes(clip.trackId)) throw new Error(`Clip ${index+1} has an invalid track.`);
    const start=Number(clip.start),end=Number(clip.end),timelineStart=Number(clip.timelineStart);
    if(!Number.isFinite(start)||!Number.isFinite(end)||!Number.isFinite(timelineStart)||start<0||end<=start||timelineStart<0||end-start>7200||timelineStart>7200) throw new Error(`Clip ${index+1} has invalid timing.`);
    const asset=getMediaAsset(String(clip.assetId||''));
    if(!asset || asset.projectId!==input.projectId) throw new Error(`Clip ${index+1} references media outside this project.`);
    const isAudio=clip.trackId.startsWith('audio');
    if((asset.mediaType==='audio')!==isAudio || (!isAudio && asset.mediaType!=='video')) throw new Error(`Clip ${index+1} does not match its track type.`);
    if(asset.durationSeconds && end>asset.durationSeconds+0.25) throw new Error(`Clip ${index+1} extends beyond its source media.`);
    const path=resolve(asset.path);
    if(!path.startsWith(mediaRoot+'/')) throw new Error(`Clip ${index+1} is outside the Media Library.`);
    const requestedVolume=Number(clip.volume??1);
    return {...clip,start,end,timelineStart,asset,path,duration:end-start,volume:Math.max(0,Math.min(2,Number.isFinite(requestedVolume)?requestedVolume:1))};
  });
  const duration=Math.max(...clips.map(c=>c.timelineStart+c.duration));
  if(duration<=0 || duration>7200) throw new Error('The exported timeline must be between 0 and 2 hours.');
  if(activeEdits>=maxEdits) throw new Error('The media editor is busy. Try exporting again when the current edit finishes.');
  const id=randomUUID();
  const output=join(editedRoot,'mycomind-export-'+id.slice(0,8)+'.mp4');
  const inputs:string[]=[];
  const graph:string[]=[];
  const video=clips.filter(c=>!c.trackId.startsWith('audio')).sort((a,b)=>a.trackId.localeCompare(b.trackId)||a.timelineStart-b.timelineStart);
  const audio=clips.filter(c=>c.trackId.startsWith('audio'));
  clips.forEach(c=>inputs.push('-i',c.path));
  graph.push(`color=c=black:s=${width}x${height}:r=${fps}:d=${duration}[canvas0]`);
  let previous='canvas0';
  video.forEach((clip,index)=>{
    const inputIndex=clips.indexOf(clip),source=`vsrc${index}`,next=`canvas${index+1}`;
    graph.push(`[${inputIndex}:v:0]trim=start=${clip.start}:duration=${clip.duration},setpts=PTS-STARTPTS+${clip.timelineStart}/TB,scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=${fps},format=rgba[${source}]`);
    graph.push(`[${previous}][${source}]overlay=0:0:eof_action=pass:repeatlast=0:shortest=0[${next}]`);
    previous=next;
  });
  graph.push(`[${previous}]format=yuv420p[vout]`);
  graph.push(`anullsrc=r=48000:cl=stereo:d=${duration}[silence]`);
  audio.forEach((clip,index)=>{
    const inputIndex=clips.indexOf(clip),label=`asrc${index}`,delay=Math.round(clip.timelineStart*1000);
    graph.push(`[${inputIndex}:a:0]atrim=start=${clip.start}:duration=${clip.duration},asetpts=PTS-STARTPTS,adelay=${delay}|${delay},volume=${clip.volume}[${label}]`);
  });
  const mixInputs=['[silence]',...audio.map((_,index)=>`[asrc${index}]`)].join('');
  graph.push(`${mixInputs}amix=inputs=${audio.length+1}:duration=longest:dropout_transition=0,atrim=duration=${duration}[aout]`);
  const created=createJob('render',{projectId:input.projectId,clips:input.clips,width,height,fps,duration},input.projectId);
  activeEdits++;
  updateJob(created.id,{status:'processing',message:'Rendering video, compositing tracks and mixing audio.',progress:0});
  const child=spawn(ffmpeg(),['-hide_banner','-loglevel','error','-stats','-y',...inputs,'-filter_complex',graph.join(';'),'-map','[vout]','-map','[aout]','-t',String(duration),'-r',String(fps),'-c:v','libx264','-preset','veryfast','-crf','20','-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-movflags','+faststart',output],{stdio:['ignore','ignore','pipe']});
  children.set(created.id,child);
  let stderr='';
  child.stderr.on('data',chunk=>{
    stderr=(stderr+chunk.toString()).slice(-8000);
    const match=stderr.match(/time=(\d{2}):(\d{2}):(\d{2}(?:\.\d+)?)/g)?.at(-1);
    if(match){const parts=match.slice(5).split(':').map(Number);const seconds=parts[0]*3600+parts[1]*60+parts[2];updateJob(created.id,{progress:Math.min(99,seconds/duration*100),message:`Rendering timeline · ${Math.min(duration,seconds).toFixed(1)} / ${duration.toFixed(1)} seconds.`});}
  });
  child.on('error',error=>{updateJob(created.id,{status:'failed',message:'Timeline export failed.',error:error.message});children.delete(created.id);activeEdits=Math.max(0,activeEdits-1);});
  child.on('close',async code=>{
    children.delete(created.id);activeEdits=Math.max(0,activeEdits-1);
    if(job(created.id)?.status==='cancelled') return;
    if(code!==0){updateJob(created.id,{status:'failed',message:'Timeline export failed.',error:stderr.trim()||'FFmpeg returned a non-zero exit code.'});return;}
    try{
      const renderedDuration=await probeDuration(output),thumb=await makeThumbnail(output,created.id).catch(()=>null);
      const asset=await addAsset(output,null,null,thumb,renderedDuration,undefined,{kind:'timeline-render',projectId:input.projectId,clipCount:String(clips.length)},input.projectId);
      updateJob(created.id,{status:'completed',progress:100,message:'MP4 export completed and added to the Media Library.',output_path:asset.id});
    }catch(error){updateJob(created.id,{status:'failed',message:'Export completed but could not be registered in the Media Library.',error:error instanceof Error?error.message:String(error)});}
  });
  return created;
}

export async function startMediaEdit(input:{assetId:string;operation:string;start?:number;duration?:number;width?:number;height?:number;timestamp?:number}) {
  const source=getMediaAsset(input.assetId);
  if(!source) throw new Error('Media asset not found.');
  const sourcePath=resolve(source.path);
  if(!sourcePath.startsWith(mediaRoot+'/')) throw new Error('Media source is outside the Media Library.');
  const operation=input.operation;
  if(['trim','convert','resize','thumbnail'].includes(operation) && source.mediaType!=='video') throw new Error('This edit operation requires a video asset.');
  const id=randomUUID();
  const safeBase=basename(source.name,extname(source.name)).replace(/[^a-zA-Z0-9_-]+/g,'-').slice(0,80)||'media';
  let output='',args:string[]=[];
  if(operation==='trim') {
    const start=Math.max(0,Number(input.start||0)), duration=Math.max(0.1,Math.min(24*60*60,Number(input.duration||0)));
    if(!Number.isFinite(start)||!Number.isFinite(duration)||duration<=0) throw new Error('Provide a valid trim start and duration.');
    output=join(editedRoot,safeBase+'-trim-'+id.slice(0,8)+'.mp4'); args=['-ss',String(start),'-i',sourcePath,'-t',String(duration),'-c:v','libx264','-preset','veryfast','-crf','22','-c:a','aac','-movflags','+faststart',output];
  } else if(operation==='convert') {
    output=join(editedRoot,safeBase+'-converted-'+id.slice(0,8)+'.mp4'); args=['-i',sourcePath,'-c:v','libx264','-preset','veryfast','-crf','22','-c:a','aac','-movflags','+faststart',output];
  } else if(operation==='resize') {
    const width=Math.max(160,Math.min(3840,Math.floor(Number(input.width||1280)))); const height=Math.max(90,Math.min(2160,Math.floor(Number(input.height||720))));
    output=join(editedRoot,safeBase+'-'+width+'x'+height+'-'+id.slice(0,8)+'.mp4'); args=['-i',sourcePath,'-vf',`scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2`,'-c:v','libx264','-preset','veryfast','-crf','22','-c:a','aac','-movflags','+faststart',output];
  } else if(operation==='extract-audio') {
    output=join(editedRoot,safeBase+'-audio-'+id.slice(0,8)+'.m4a'); args=['-i',sourcePath,'-vn','-c:a','aac','-b:a','192k',output];
  } else if(operation==='thumbnail') {
    const timestamp=Math.max(0,Number(input.timestamp||0)); output=join(editedRoot,safeBase+'-frame-'+id.slice(0,8)+'.jpg'); args=['-ss',String(timestamp),'-i',sourcePath,'-frames:v','1','-vf','scale=1280:-2',output];
  } else throw new Error('Unsupported edit operation.');
  if(activeEdits>=maxEdits) throw new Error('The media editor is busy. Try again when the current edit finishes.');
  const created=createJob('edit',{assetId:input.assetId,operation,input},source.projectId||null);
  activeEdits++;
  updateJob(created.id,{status:'processing',message:'FFmpeg is processing your edit.',progress:0});
  const child=spawn(ffmpeg(),['-hide_banner','-loglevel','error','-y',...args],{stdio:['ignore','ignore','pipe']});
  children.set(created.id,child);
  let stderr='';
  child.stderr.on('data',chunk=>stderr=(stderr+chunk.toString()).slice(-4000));
  child.on('error',error=>{updateJob(created.id,{status:'failed',message:'Edit failed.',error:error.message});children.delete(created.id);activeEdits=Math.max(0,activeEdits-1);});
  child.on('close',async code=>{
    children.delete(created.id); activeEdits=Math.max(0,activeEdits-1);
    if(job(created.id)?.status==='cancelled') return;
    if(code!==0) { updateJob(created.id,{status:'failed',message:'Edit failed.',error:stderr.trim()||'FFmpeg returned a non-zero exit code.'}); return; }
    const duration=await probeDuration(output);
    const thumb=operation==='thumbnail'?output:await makeThumbnail(output,created.id).catch(()=>null);
    const asset=await addAsset(output,null,input.assetId,thumb,duration,undefined,undefined,source.projectId||null);
    updateJob(created.id,{status:'completed',progress:100,message:'Edited derivative added to Media Library.',output_path:asset.id});
  });
  return created;
}
/**
 * Resolve a playable, progressive source URL without downloading the media.
 * The browser receives a short-lived opaque token; the API streams byte ranges
 * from the validated public source so Chrome can seek without CORS surprises.
 */
export async function resolveMediaPreview(rawUrl:string, quality='720') {
  const source=await validatePublicMediaUrl(rawUrl);
  const directExtensions=new Set(['.mp4','.m4v','.mov','.webm','.ogv','.ogg']);
  let streamUrl=source;
  if(!directExtensions.has(extname(source.pathname).toLowerCase())) {
    const height=['1080','720','480','360'].includes(quality)?quality:'720';
    const format='best[height<='+height+'][acodec!=none]/best[height<='+height+']';
    const output=await new Promise<string>((resolveText,reject)=>{
      const child=spawn(ytDlp(),['--no-playlist','--no-warnings','--quiet','--get-url','-f',format,source.toString()],{stdio:['ignore','pipe','pipe']});
      let stdout='',stderr='';
      const timer=setTimeout(()=>child.kill('SIGTERM'),30000);
      child.stdout.on('data',chunk=>{stdout=(stdout+chunk.toString()).slice(0,20000);});
      child.stderr.on('data',chunk=>{stderr=(stderr+chunk.toString()).slice(-3000);});
      child.on('error',error=>{clearTimeout(timer);reject(error);});
      child.on('close',code=>{
        clearTimeout(timer);
        const urls=stdout.split(/\r?\n/).map(line=>line.trim()).filter(line=>/^https?:\/\//i.test(line));
        if(code===0 && urls.length) resolveText(urls[0]);
        else reject(new Error(stderr.trim().split('\n').slice(-3).join(' ')||'This source does not expose a browser-playable progressive stream. You can still download it or open the original publisher.'));
      });
    });
    streamUrl=await validatePublicMediaUrl(output);
  }
  const id=randomUUID();
  mediaPreviewSessions.set(id,{url:streamUrl.toString(),expiresAt:Date.now()+previewSessionTtlMs});
  for(const [key,value] of mediaPreviewSessions) if(value.expiresAt<=Date.now()) mediaPreviewSessions.delete(key);
  while(mediaPreviewSessions.size>100) mediaPreviewSessions.delete(mediaPreviewSessions.keys().next().value!);
  return {id,url:'/api/media/preview/'+id,expiresInSeconds:Math.floor(previewSessionTtlMs/1000),mode:'range-stream'};
}

export async function openMediaPreview(id:string,rangeHeader?:string|null) {
  const session=mediaPreviewSessions.get(id);
  if(!session || session.expiresAt<=Date.now()) {
    mediaPreviewSessions.delete(id);
    throw new Error('This preview session expired. Reopen the video to create a fresh preview.');
  }
  let current=await validatePublicMediaUrl(session.url);
  for(let redirects=0;redirects<=6;redirects++) {
    const headers:Record<string,string>={'User-Agent':'Mozilla/5.0 MycoMind Media Preview','Accept':'video/*,application/octet-stream,*/*'};
    if(rangeHeader && /^bytes=\d*-\d*$/.test(rangeHeader)) headers.Range=rangeHeader;
    const response=await fetch(current,{method:'GET',headers,redirect:'manual',signal:AbortSignal.timeout(30000)});
    if([301,302,303,307,308].includes(response.status)) {
      const location=response.headers.get('location');
      await response.body?.cancel().catch(()=>{});
      if(!location || redirects===6) throw new Error('The video host returned an invalid redirect while opening the preview.');
      current=await validatePublicMediaUrl(new URL(location,current).toString());
      continue;
    }
    if(!response.ok && response.status!==206) {
      await response.body?.cancel().catch(()=>{});
      throw new Error('The video host could not stream this preview (HTTP '+response.status+').');
    }
    const responseHeaders:Record<string,string>={'content-type':response.headers.get('content-type')||'application/octet-stream','cache-control':'no-store','x-content-type-options':'nosniff','accept-ranges':response.headers.get('accept-ranges')||'bytes'};
    for(const key of ['content-length','content-range']) {const value=response.headers.get(key);if(value)responseHeaders[key]=value;}
    return {body:response.body,status:response.status,headers:responseHeaders};
  }
  throw new Error('Could not resolve the video stream.');
}

export async function getMediaBinary(path:string, rangeHeader?:string|null) {
  const safe=resolve(path);
  if(!safe.startsWith(mediaRoot+'/')) throw new Error('Media path is outside the library.');
  const info=await stat(safe);
  let start=0, end=Math.max(0,info.size-1), partial=false;
  if(rangeHeader) {
    const match=rangeHeader.match(/^bytes=(\d*)-(\d*)$/);
    if(!match) throw new Error('Invalid media byte range.');
    if(!match[1] && match[2]) { const suffix=Math.max(1,Number(match[2])); start=Math.max(0,info.size-suffix); }
    else { start=Number(match[1]||0); if(match[2]) end=Math.min(end,Number(match[2])); }
    if(start>=info.size || end<start) throw new Error('Requested media byte range is not satisfiable.');
    partial=true;
  }
  return { stream:createReadStream(safe,{start,end}), info, start, end, partial };
}
export async function fetchPublicThumbnail(rawUrl:string) {
  let current=await validatePublicMediaUrl(rawUrl);
  const headers={'User-Agent':'Mozilla/5.0 MycoMind Media Preview','Accept':'image/avif,image/webp,image/apng,image/*,*/*;q=0.8'};
  for(let redirects=0;redirects<=6;redirects++) {
    const response=await fetch(current,{redirect:'manual',signal:AbortSignal.timeout(8000),headers});
    if(![301,302,303,307,308].includes(response.status)) return response;
    const location=response.headers.get('location');
    await response.body?.cancel().catch(()=>{});
    if(!location) throw new Error('Thumbnail host returned a redirect without a destination.');
    if(redirects===6) throw new Error('Too many redirects while resolving the thumbnail.');
    current=await validatePublicMediaUrl(new URL(location,current).toString());
  }
  throw new Error('Could not resolve the thumbnail URL.');
}
export async function getCachedThumbnail(rawUrl:string) {
  const url=await validatePublicMediaUrl(rawUrl);
  const key=createHash('sha256').update(url.toString()).digest('hex');
  const file=join(cacheRoot,key+'.img');
  const existing=await stat(file).catch(()=>null);
  if(existing && existing.size>0) {
    const bytes=await readFile(file);
    const ext=bytes.subarray(0,4).toString('hex');
    const type=ext.startsWith('ffd8')?'image/jpeg':ext.startsWith('89504e47')?'image/png':ext.startsWith('52494646')?'image/webp':ext.startsWith('47494638')?'image/gif':bytes.subarray(4,12).toString().includes('ftypavif')?'image/avif':'image/jpeg';
    return {bytes,type};
  }
  const response=await fetchPublicThumbnail(url.toString());
  if(!response.ok) throw new Error('Thumbnail host returned HTTP '+response.status);
  const type=(response.headers.get('content-type')||'').split(';')[0].toLowerCase();
  if(!['image/jpeg','image/png','image/webp','image/gif','image/avif'].includes(type)) throw new Error('Thumbnail URL did not return a supported raster image.');
  const declared=Number(response.headers.get('content-length')||0);
  if(declared>8*1024*1024) throw new Error('Thumbnail exceeds the 8 MB cache limit.');
  const reader=response.body?.getReader(); if(!reader) throw new Error('Thumbnail response had no body.');
  const chunks:Uint8Array[]=[]; let total=0;
  while(true){const part=await reader.read();if(part.done)break;total+=part.value.byteLength;if(total>8*1024*1024){await reader.cancel();throw new Error('Thumbnail exceeds the 8 MB cache limit.');}chunks.push(part.value);}
  const bytes=Buffer.concat(chunks.map(chunk=>Buffer.from(chunk)),total);
  await writeFile(file,bytes);
  return {bytes,type};
}
export function getMediaCapabilityStatus() {
  const tools={ytDlp:ytDlp(),ffmpeg:ffmpeg(),ffprobe:ffprobe()};
  const check=(path:string)=>existsSync(path);
  const python=process.env.MYCOMIND_PYTHON||'python3';
  const modelDir=resolve(process.env.MYCOMIND_WHISPER_MODEL_DIR||join(homedir(),'.cache','whisper'));
  const defaultCheckpoint=join(modelDir,'base.pt');
  const whisperCheckpointPresent=check(defaultCheckpoint);
  return {
    libraryPath:mediaRoot,
    download:{available:check(tools.ytDlp),engine:'MycoMind Download Engine + yt-dlp + direct HTTP',queueConcurrency:maxDownloads},
    edit:{available:check(tools.ffmpeg),engine:'FFmpeg'},
    transcription:{available:false,configured:whisperCheckpointPresent,engine:'OpenAI Whisper local Python provider',python,packageCheck:'deferred until a transcription is requested',defaultModel:'base',modelDir,checkpointPresent:whisperCheckpointPresent,automaticModelDownload:false},
    tools:{ytDlp:check(tools.ytDlp),ffmpeg:check(tools.ffmpeg),ffprobe:check(tools.ffprobe),durationProbe:check(tools.ffprobe)||check(tools.ffmpeg)}
  };
}

// Inspect a URL with the embedded media worker, without starting a download.
export async function inspectMediaUrl(rawUrl:string) {
  const url=await validatePublicMediaUrl(rawUrl);
  const candidate=crawlMediaLinks(url.toString()).links[0];
  if(candidate?.adapterKind==='direct-http') {
    const probe=await probeDirectHttp(url.toString(),validatePublicMediaUrl);
    const extension=extname(probe.filename).slice(1).toLowerCase();
    return {sourceUrl:url.toString(),engine:'direct-http',adapter:probe.contentType,adapterId:'direct-http',items:[{id:createHash('sha256').update(probe.url).digest('hex').slice(0,20),title:probe.filename,url:probe.url,duration:null,thumbnail:null,formats:[{id:'direct-http',ext:extension,size:probe.contentLength,hasAudio:probe.contentType.startsWith('audio/')||probe.contentType.startsWith('video/')}]}]};
  }
  const data=await new Promise<string>((resolvePromise,reject)=>{
    const child=spawn(ytDlp(),['--no-playlist','--skip-download','--dump-single-json','--socket-timeout','15','--retries','1',url.toString()],{stdio:['ignore','pipe','pipe']});
    let out='',err='';
    const timer=setTimeout(()=>child.kill('SIGTERM'),45000);
    child.stdout.on('data',chunk=>{out+=chunk;if(out.length>8*1024*1024)child.kill('SIGTERM');});
    child.stderr.on('data',chunk=>err=(err+chunk).slice(-3000));
    child.on('error',reject);
    child.on('close',code=>{clearTimeout(timer);code===0?resolvePromise(out):reject(new Error(err.trim()||'Media inspection failed or timed out.'));});
  });
  const info=JSON.parse(data);
  const entries=Array.isArray(info.entries)?info.entries.filter(Boolean):[info];
  return {sourceUrl:url.toString(),engine:'yt-dlp',adapter:candidate?.adapterLabel||'yt-dlp site extractor',adapterId:candidate?.adapterId||'yt-dlp-generic',items:entries.slice(0,100).map((item:any)=>({
    id:String(item.id||''),title:String(item.title||'Video'),url:String(item.webpage_url||item.original_url||url.toString()),
    duration:Number(item.duration)||null,thumbnail:typeof item.thumbnail==='string'?item.thumbnail:null,
    formats:(Array.isArray(item.formats)?item.formats:[]).filter((f:any)=>f.vcodec&&f.vcodec!=='none').map((f:any)=>({
      id:String(f.format_id),ext:String(f.ext||''),height:Number(f.height)||null,width:Number(f.width)||null,
      size:Number(f.filesize||f.filesize_approx)||null,hasAudio:!!f.acodec&&f.acodec!=='none'
    }))
  }))};
}

export async function crawlMediaInput(rawInput:string) {
  if(rawInput.length>50000) throw new Error('Paste no more than 50,000 characters of media links at once.');
  const crawl=crawlMediaLinks(rawInput,{maxLinks:25});
  if (!crawl.links.length) throw new Error('Paste one or more valid HTTP or HTTPS links.');
  const resolvedLinks:Array<Record<string,unknown>>=[];
  const items:Array<Record<string,unknown>>=[];
  for(let offset=0;offset<crawl.links.length;offset+=3) {
    const batch=crawl.links.slice(offset,offset+3);
    const results=await Promise.all(batch.map(async link=>{
      try {
        const inspected=await inspectMediaUrl(link.url);
        const mediaItems=inspected.items.map((item:any)=>({
          ...item,source:link.adapterLabel,sourceUrl:link.url,adapterId:link.adapterId
        }));
        return {link,status:'resolved',itemCount:mediaItems.length,items:mediaItems};
      } catch(error) {
        return {link,status:'failed',itemCount:0,items:[],error:error instanceof Error?error.message.slice(0,300):'Could not inspect this link.'};
      }
    }));
    for(const result of results) {
      resolvedLinks.push({
        id:result.link.id,url:result.link.url,host:result.link.host,
        adapterId:result.link.adapterId,adapterLabel:result.link.adapterLabel,
        mediaKind:result.link.mediaKind,status:result.status,
        itemCount:result.itemCount,error:result.error||null
      });
      items.push(...result.items);
    }
  }
  return {
    links:resolvedLinks,items,
    totalFound:crawl.totalFound,duplicatesRemoved:crawl.duplicatesRemoved,
    rejected:crawl.rejected,truncated:crawl.truncated,
    inspected:resolvedLinks.length,successful:resolvedLinks.filter(link=>link.status==='resolved').length
  };
}
