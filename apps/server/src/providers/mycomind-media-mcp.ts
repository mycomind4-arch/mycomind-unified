import '../config/paths';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { searchMedia } from '../web-search';
import { cancelMediaJob, crawlMediaInput, getMediaCapabilityStatus, getMediaJobs, getMediaJob, importLocalMediaFile, listMediaAssets, startMediaDownload, startMediaEdit, transcribeMediaAsset } from '../media-studio';
import type { WhisperModel, WhisperTask } from './whisper-transcription';
import { listApprovedFilesystemRoots } from './local-filesystem';
import { realpath } from 'node:fs/promises';
import { relative, resolve, sep, isAbsolute } from 'node:path';

const server = new Server({ name:'mycomind-media-studio', version:'1.0.0' }, { capabilities:{ tools:{} } });
const tools = [
  { name:'mycomind_media_search', description:'Search videos or images using MycoMind media search. Returns source URLs, titles, thumbnail URLs, provider information and metadata. Search is read-only.', inputSchema:{ type:'object', properties:{ query:{type:'string'}, kind:{type:'string',enum:['videos','images']}, page:{type:'integer',minimum:1,maximum:50}, sites:{type:'array',items:{type:'string'},maxItems:12}, timeRange:{type:'string',enum:['','day','week','month','year']}, duration:{type:'string',enum:['','short','medium','long']}, sort:{type:'string',enum:['relevance','date']} }, required:['query','kind'], additionalProperties:false } },
  { name:'mycomind_media_inspect', description:'Crawl one or more pasted HTTP/HTTPS media page URLs, deduplicate them, identify the source adapter, and inspect supported media items without downloading. Returns per-link success/failure, titles, thumbnails, duration and available formats.', inputSchema:{type:'object',properties:{input:{type:'string',minLength:1,maxLength:50000}},required:['input'],additionalProperties:false} },
  { name:'mycomind_media_capabilities', description:'Check the local MycoMind media engines and Media Library location. Reports whether yt-dlp, FFmpeg, ffprobe, the Whisper Python package and its default model checkpoint are available.', inputSchema:{type:'object',properties:{},additionalProperties:false} },
  { name:'mycomind_media_transcribe', description:'Transcribe an audio or video asset from the local Media Library using CPU-based OpenAI Whisper. Saves the transcript as a new text asset linked to the original. Requires the openai-whisper Python package and a verified local model checkpoint; MycoMind never downloads model weights automatically. Defaults to the memory-conscious base model.', inputSchema:{type:'object',properties:{assetId:{type:'string',minLength:1},model:{type:'string',enum:['tiny','base','small']},language:{type:'string',maxLength:32},task:{type:'string',enum:['transcribe','translate']}},required:['assetId'],additionalProperties:false} },
  { name:'mycomind_media_list', description:'List downloaded and edited assets in the local MycoMind Media Library. Returns stable asset IDs, file URLs, metadata and thumbnails.', inputSchema:{type:'object',properties:{},additionalProperties:false} },
  { name:'mycomind_media_import_file', description:'Import a local video, audio or image file from a folder the owner has explicitly approved in MycoMind. Supply the approved root ID and a relative file path. The original file is copied, never moved.', inputSchema:{type:'object',properties:{rootId:{type:'string'},path:{type:'string'}},required:['rootId','path'],additionalProperties:false} },
  { name:'mycomind_media_download', description:'Download a publicly accessible video or audio URL that the user is authorized to save into MycoMind. Does not bypass DRM, paywalls, login restrictions or access controls. Returns a job ID; poll job status for completion.', inputSchema:{type:'object',properties:{url:{type:'string'},quality:{type:'string',enum:['best','1080','720','480','360','audio']}},required:['url'],additionalProperties:false} },
  { name:'mycomind_media_jobs', description:'List recent MycoMind media download and editing jobs with progress, status and result asset IDs.', inputSchema:{type:'object',properties:{},additionalProperties:false} },
  { name:'mycomind_media_job_status', description:'Get the latest status and progress for one media job ID.', inputSchema:{type:'object',properties:{jobId:{type:'string'}},required:['jobId'],additionalProperties:false} },
  { name:'mycomind_media_cancel', description:'Cancel a queued or active media download/edit job.', inputSchema:{type:'object',properties:{jobId:{type:'string'}},required:['jobId'],additionalProperties:false} },
  { name:'mycomind_media_edit', description:'Create a new edited derivative from a Media Library asset. Supports trim, convert to MP4, resize, extract audio, and create a still thumbnail. The original is never overwritten.', inputSchema:{type:'object',properties:{assetId:{type:'string'},operation:{type:'string',enum:['trim','convert','resize','extract-audio','thumbnail']},start:{type:'number',minimum:0},duration:{type:'number',minimum:0.1},width:{type:'integer',minimum:160,maximum:3840},height:{type:'integer',minimum:90,maximum:2160},timestamp:{type:'number',minimum:0}},required:['assetId','operation'],additionalProperties:false} }
] as const;
server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools:tools.map(tool=>({...tool,annotations:{readOnlyHint:['mycomind_browser_inspect','mycomind_browser_screenshot','mycomind_browser_status','mycomind_media_search','mycomind_media_inspect','mycomind_media_capabilities','mycomind_media_list','mycomind_media_jobs','mycomind_media_job_status'].includes(tool.name),destructiveHint:false,openWorldHint:tool.name==='mycomind_media_search'||tool.name==='mycomind_media_download'}})) }));
const result = (value:unknown) => ({content:[{type:'text' as const,text:JSON.stringify(value,null,2)}]});
server.setRequestHandler(CallToolRequestSchema, async request => {
  const args=(request.params.arguments||{}) as Record<string,unknown>;
  switch(request.params.name) {
    case 'mycomind_media_search': {
      const query=String(args.query||'').trim();
      const kind=args.kind;
      if(!query||query.length>500||!['videos','images'].includes(String(kind))) throw new Error('Provide a search query and kind videos or images.');
      return result(await searchMedia(query,kind==='videos'?'videos':'images',Number(args.page||1),{sites:Array.isArray(args.sites)?args.sites.map(String):[],timeRange:String(args.timeRange||'') as any,duration:String(args.duration||'') as any,sort:String(args.sort||'relevance') as any}));
    }
    case 'mycomind_media_inspect': {
      const input=String(args.input||'').trim();
      if(!input||input.length>50000) throw new Error('Provide one or more media URLs, up to 50,000 characters.');
      return result(await crawlMediaInput(input));
    }
    case 'mycomind_media_capabilities': return result(getMediaCapabilityStatus());
    case 'mycomind_media_transcribe': {
      const model=String(args.model||'base') as WhisperModel;
      const task=String(args.task||'transcribe') as WhisperTask;
      return result(await transcribeMediaAsset(String(args.assetId||''),{model,language:args.language===undefined?undefined:String(args.language),task}));
    }
    case 'mycomind_media_list': return result({assets:listMediaAssets()});
    case 'mycomind_media_import_file': {
      const root=listApprovedFilesystemRoots().find(item=>item.id===String(args.rootId||''));
      if(!root) throw new Error('The filesystem root is not currently approved in MycoMind.');
      const relativePath=String(args.path||'').replace(/\\/g,'/');
      if(!relativePath||isAbsolute(relativePath)||relativePath.split('/').some(part=>!part||part==='.'||part==='..')) throw new Error('Choose a regular file using a relative path inside the approved folder.');
      const source=resolve(root.path,relativePath);
      const rel=relative(root.path,source);
      if(rel==='..'||rel.startsWith('..'+sep)||isAbsolute(rel)) throw new Error('The selected media file is outside the approved folder.');
      const actual=await realpath(source);
      const actualRel=relative(root.path,actual);
      if(actualRel==='..'||actualRel.startsWith('..'+sep)||isAbsolute(actualRel)) throw new Error('The selected media file resolves outside the approved folder.');
      return result({asset:await importLocalMediaFile(source)});
    }
    case 'mycomind_media_download': return result(await startMediaDownload(String(args.url||''),String(args.quality||'best')));
    case 'mycomind_media_jobs': return result({jobs:getMediaJobs()});
    case 'mycomind_media_job_status': return result({job:getMediaJob(String(args.jobId||''))});
    case 'mycomind_media_cancel': return result({job:cancelMediaJob(String(args.jobId||''))});
    case 'mycomind_media_edit': return result(await startMediaEdit({assetId:String(args.assetId||''),operation:String(args.operation||''),start:Number(args.start||0),duration:Number(args.duration||0),width:Number(args.width||1280),height:Number(args.height||720),timestamp:Number(args.timestamp||0)}));
    default: throw new Error('Unknown MycoMind media tool.');
  }
});
await server.connect(new StdioServerTransport());
