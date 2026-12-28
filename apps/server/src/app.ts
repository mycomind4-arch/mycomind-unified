import { getResearchReport, listResearchReports } from './research-library';
import { crawlMediaInput, resolveMediaPreview, openMediaPreview, startTimelineRender } from './media-studio';
import { saveWorkspaceHandoff, listWorkspaceHandoffs } from './workspace-handoffs';
import { getWorkspaceMission, listWorkspaceMissions } from './workspace-mission-orchestrator';
import { listMissionArtifacts, listMissionTaskExecutions } from './workspace-mission-runtime';
import { WORKSPACE_CONTRACT_VERSION, WORKSPACE_REGISTRY } from '../../../packages/shared/src/workspace-contract';
import { searchWeb, searchMedia } from './web-search';
import { cancelMediaJob, resumeMediaJob, getCachedThumbnail, getMediaAsset, getMediaBinary, getMediaCapabilityStatus, getMediaJob, getMediaJobs, importLocalMediaFile, listMediaAssets, startMediaDownload, startMediaEdit, startStockImageDownload, transcribeMediaAsset } from './media-studio';
import { cancelConversationAgent, recoverInterruptedConversationAgents, runConversationAgent } from './agents/chat-agent';
import { recoverInterruptedLocalProcesses } from './providers/local-process-manager';
import { createAgentProfile, getAgentProfile, listAgentProfiles, updateAgentProfile } from './agents/agent-config';
import { getCodingProviderStatus } from './agents/provider-router';
import { beginAntigravityLogin, cancelAntigravityLogin, createAntigravityAccount, getAntigravityLoginState, listAntigravityAccounts, removeAntigravityAccount, renameAntigravityAccount, selectAntigravityAccount, submitAntigravityAuthorizationCode } from './agents/antigravity-accounts';
import { readConversationActivity } from './conversation-activity';
import './config/paths';
import { Hono, type Context } from 'hono';
import { streamSSE } from 'hono/streaming';
import { desc, eq } from 'drizzle-orm';
import { cp, mkdir, access, readdir, readFile, writeFile, lstat, realpath } from 'node:fs/promises';
import { resolve, sep, basename, extname, relative } from 'node:path';
import { randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { Readable } from 'node:stream';
import { homedir } from 'node:os';
import { simpleGit } from 'simple-git';
import { rollbackRun } from './checkpoint-manager';
import { db, schema } from './db';
import { createDevelopmentCoordinator } from './development-coordinator';
import { cancelRun, getRun, getRunEvents, recoverInterruptedRuns, startRun, type RunMode } from './run-manager';
import { sqlite } from './db';
import { importChatGPTExport, searchMemory, getMemoryThread, memoryStatus, durableMemoryStatus, saveDurableMemory, searchDurableMemory, listAgentMemories, deleteAgentMemory, listTaskHandoffs, getTaskHandoff, listTaskAgentAssignments, recoverInterruptedTaskHandoffs } from './continuity-memory';
import { listPlugins, savePlugin, connectPlugin, disconnectPlugin, getPluginTools, callPluginTool, removePlugin, registerGitHubPlugin, registerGoogleDrivePlugin, removeBuiltInGoogleDrive, getProjectMcpAccess, callProjectMcpTool } from './plugin-manager';
import { requestConnectedToolApproval } from './tool-risk';
import { buildAgentImprovementSignals, getAgentPerformanceSummary, listAgentRunMetrics, recordAgentFeedback } from './agent-performance';
import { finishGoogleDriveOAuth, startGoogleDriveOAuth, GOOGLE_REDIRECT_URI } from './google-drive-auth';
import { resolveSseCursor } from './sse-cursor';
import { callSecurityWorkbenchTool } from './providers/security-workbench';
import { approveSecurityLabScope, listSecurityAuthorizations, revokeSecurityAuthorization, securityAuthorizationEvents } from './providers/security-authorization';
import { connectLiteLLM, disconnectLiteLLM, litellmStatus } from './providers/litellm-gateway';
import { listApprovedFilesystemRoots, grantApprovedFilesystemRoot, revokeApprovedFilesystemRoot } from './providers/local-filesystem';
import { approveAndExecute, cancelApprovedProcess, getApprovals, rejectApproval } from './approval-manager';
import { connectCloudflareWorkersAI, completeCloudflareWorkersAIChat, completeCloudflareWorkersAIChatTurn, disconnectCloudflareWorkersAI, connectOpenRouter, completeOpenRouterChat, createConversation, disconnectOpenRouter, getConversation, listConversationMessages, listConversations, listOpenRouterModels, providerStatus, renameConversationFromFirstMessage, saveConversationMessage, searchConversations } from './ai-provider';
import { polishChapterLocally } from './book-polish';
import { buildBookStudioAgentContext, getBookStudioBook, listBookStudioBooks, syncBookStudioBooks } from './book-studio-bridge';
import { isLocalOllamaReady } from './agents/ollama-local';
import { createScheduledTask, listScheduledTasks, cancelScheduledTask, listTaskNotifications, markTaskNotificationRead } from './scheduler';
import { listAgentHeartbeatNotifications, markAgentHeartbeatNotificationRead, runAgentHeartbeat } from './agent-heartbeat';
import { createDatabaseBackup, listDatabaseBackups, restoreDatabaseBackup } from './backup-manager';
import { getAgentSelfModel, listAgentCapabilities, listAgentArchitectureProposals, proposeAgentArchitectureChange, decideAgentArchitectureProposal, recordAgentArchitectureExperiment, adaptAgentOperatingProfile } from './agent-evolution';
import { createCognitionNode, linkCognitionNodes, searchCognition, cognitionStatus } from './agent-cognition';
import { upsertWorldVariable, listWorldVariables, upsertCausalEdge, listCausalEdges, simulateWorldScenario, getWorldScenario, recordWorldObservation, worldModelStatus, analyzeWorldModel } from './agent-world-model';
import { browserAction, browserAgentExtract, browserChatGPTStatus, browserSendChatGPTMessage, browserAgentFingerprint, browserAgentObserve, browserAgentStatus, browserClose, browserCloseTab, browserDownload, browserGetFieldInfo, browserGetLinkTarget, browserInspect, browserNavigate, browserNewTab, browserOpen, browserScreenshot, browserStatus, browserSwitchTab, browserTabs } from './providers/embedded-browser';
import { getBusinessOperatorSettings, updateBusinessOperatorSettings, createBusinessObjective, listBusinessObjectives, updateBusinessObjective, listBusinessOpportunities, updateBusinessOpportunityStatus, listBusinessExperiments, updateBusinessExperimentStatus, listBusinessOperatorCycles, startBusinessOperatorCycle, cancelBusinessOperatorCycle, emergencyStopBusinessOperator } from './business-operator';

export const projectsRoot = resolve(process.env.MYCOMIND_PROJECTS_ROOT || resolve(process.cwd(), 'workspace/projects'));
export const templateRoot = resolve(process.cwd(), 'templates/react-vite-tailwind');
export function slugify(name: string): string { return name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64); }
const exists = async (path: string) => access(path).then(() => true).catch(() => false);
const ignoredImportParts = new Set(['node_modules', '.next', '.nuxt', '.output', '.turbo', '.cache', 'dist', 'build', 'coverage', '.venv', 'venv', '__pycache__', '.pytest_cache', 'target', '.gradle', 'Pods', '.DS_Store']);
const hiddenFileParts = new Set(['.git', 'node_modules', '.next', '.nuxt', '.output', '.turbo', '.cache', 'dist', 'build', 'coverage']);
const safeProjectFile = (root: string, relative: string) => {
  const normalized = relative.replace(/\\/g, '/').replace(/^\/+/, '');
  if (!normalized || normalized.split('/').some(part => !part || part === '.' || part === '..' || hiddenFileParts.has(part) || /^\.env($|\.)/i.test(part) || /^(credentials|secret)/i.test(part))) throw new Error('That file path is not editable.');
  const target = resolve(root, normalized);
  if (!target.startsWith(resolve(root) + sep)) throw new Error('File path is outside this project.');
  return { normalized, target };
};
async function listProjectFiles(root: string, directory = '', depth = 0, output: { path: string; type: 'file' | 'directory'; size?: number }[] = []) {
  if (depth > 6 || output.length >= 1800) return output;
  const absolute = resolve(root, directory);
  const entries = await readdir(absolute, { withFileTypes: true });
  for (const entry of entries.sort((a,b) => a.isDirectory() === b.isDirectory() ? a.name.localeCompare(b.name) : a.isDirectory() ? -1 : 1)) {
    if (/^\.env($|\.)/i.test(entry.name) || /^(credentials|secret)/i.test(entry.name)) continue;
    if (hiddenFileParts.has(entry.name) || ignoredImportParts.has(entry.name) || entry.isSymbolicLink()) continue;
    const relative = directory ? directory + '/' + entry.name : entry.name;
    const full = resolve(root, relative);
    if (entry.isDirectory()) {
      output.push({ path: relative, type: 'directory' });
      await listProjectFiles(root, relative, depth + 1, output);
    } else if (entry.isFile()) {
      const info = await lstat(full);
      output.push({ path: relative, type: 'file', size: info.size });
    }
    if (output.length >= 1800) break;
  }
  return output;
}
export const app = new Hono();
const developmentCoordinator = createDevelopmentCoordinator(sqlite);

// Native local scheduler: reminders are durable SQLite records and deliveries
// become durable inbox notifications; no external service or agent execution.
app.get('/api/scheduled-tasks', (c) => c.json({ tasks: listScheduledTasks(Number(c.req.query('limit') || 100)) }));
app.post('/api/scheduled-tasks', async (c) => {
  const body = await c.req.json<{ title?: string; note?: string; scheduledAt?: string; timezone?: string }>().catch(() => null as { title?: string; note?: string; scheduledAt?: string; timezone?: string } | null);
  try {
    if (!body || typeof body.title !== 'string' || typeof body.scheduledAt !== 'string' || typeof body.timezone !== 'string') return c.json({ error: 'Title, scheduledAt and timezone are required.' }, 400);
    return c.json({ task: createScheduledTask({ title: body.title, note: body.note, scheduledAt: body.scheduledAt, timezone: body.timezone }) }, 201);
  } catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not schedule reminder.' }, 400); }
});
app.delete('/api/scheduled-tasks/:id', (c) => {
  const task = cancelScheduledTask(c.req.param('id'));
  return task ? c.json({ task }) : c.json({ error: 'This reminder cannot be cancelled.' }, 409);
});
app.get('/api/task-notifications', (c) => c.json({ notifications: listTaskNotifications(Number(c.req.query('limit') || 50)) }));
app.post('/api/task-notifications/:id/read', (c) => markTaskNotificationRead(c.req.param('id')) ? c.json({ ok: true }) : c.json({ error: 'Notification not found.' }, 404));

// Read-only proactive agent health: reports durable task issues without executing or changing tasks.
app.get('/api/agent/heartbeat', (c) => c.json({ notifications: listAgentHeartbeatNotifications(Number(c.req.query('limit') || 50)) }));
app.post('/api/agent/heartbeat/run', (c) => c.json(runAgentHeartbeat()));
app.post('/api/agent/heartbeat/notifications/:id/read', (c) => markAgentHeartbeatNotificationRead(c.req.param('id')) ? c.json({ ok: true }) : c.json({ error: 'Heartbeat notification not found.' }, 404));

app.get('/api/backups', async c => {
  try { return c.json({ backups: await listDatabaseBackups() }); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not list backups.' }, 500); }
});
app.post('/api/backups', async c => {
  try { return c.json({ backup: await createDatabaseBackup() }, 201); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not create database backup.' }, 500); }
});
app.post('/api/backups/:id/restore-preview', async c => {
  try { return c.json({ restore: await restoreDatabaseBackup(c.req.param('id')) }, 201); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not restore backup preview.' }, 400); }
});

app.get('/api/media-search', async c => {
  const q=c.req.query('q') || ''; const kind=c.req.query('kind');
  if (!q.trim() || q.length>500 || (kind!=='images' && kind!=='videos')) return c.json({error:'Invalid search.'},400);
  const timeRange=c.req.query('timeRange') || ''; const duration=c.req.query('duration') || ''; const sort=c.req.query('sort') || 'relevance';
  if (!['','day','week','month','year'].includes(timeRange) || !['','short','medium','long'].includes(duration) || !['relevance','date'].includes(sort)) return c.json({error:'Invalid advanced search filters.'},400);
  const sites=(c.req.query('sites') || '').split(',').filter(Boolean).slice(0,12);
  try { return c.json(await searchMedia(q,kind,Number(c.req.query('page') || 1),{sites,timeRange:timeRange as any,duration:duration as any,sort:sort as any})); } catch { return c.json({error:'Search unavailable.'},503); }
});
app.get('/api/security/status', async c => {
  try { return c.json(await callSecurityWorkbenchTool('mycomind_security_status', {})); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Security status unavailable.' }, 500); }
});
app.get('/api/security/authorizations', c => c.json({ authorizations: listSecurityAuthorizations() }));
app.post('/api/security/authorizations', async c => {
  const body = await c.req.json<Record<string, unknown>>().catch(() => ({}));
  try { return c.json({ authorization: approveSecurityLabScope(body) }, 201); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Security authorization was rejected.' }, 400); }
});
app.post('/api/security/authorizations/:id/revoke', c => {
  try { return c.json(revokeSecurityAuthorization(c.req.param('id'))); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not revoke authorization.' }, 400); }
});
app.get('/api/security/events', c => c.json({ events: securityAuthorizationEvents() }));

app.post('/api/security/:action', async c => {
  const actions: Record<string,string> = {
    inventory:'mycomind_security_host_inventory', scan:'mycomind_security_scan_code', site:'mycomind_security_inspect_site',
    nmap:'mycomind_security_nmap_scan', testssl:'mycomind_security_testssl_scan', dependency_scan:'mycomind_security_dependency_scan', host_audit:'mycomind_security_host_audit',
    capture:'mycomind_security_packet_capture', browserOpen:'mycomind_security_browser_open',
    browserInspect:'mycomind_security_browser_inspect', browserScreenshot:'mycomind_security_browser_screenshot', browserClose:'mycomind_security_browser_close'
  };
  const tool = actions[c.req.param('action')];
  if (!tool) return c.json({ error: 'Unknown Security Workbench action.' }, 404);
  const body = await c.req.json<Record<string,unknown>>().catch(() => ({}));
  try { return c.json(await callSecurityWorkbenchTool(tool, body)); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Security Workbench action failed.' }, 400); }
});
// Embedded browser: a local Playwright-controlled Chrome session shared by the UI and agent tools.
app.get('/api/browser/status', async c => {
  try { return c.json(await browserStatus()); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Browser status unavailable.' }, 500); }
});
app.post('/api/browser/open', async c => {
  const body = await c.req.json<{ url?: string }>().catch(() => ({} as { url?: string }));
  try { return c.json(await browserOpen(body.url)); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not open the embedded browser.' }, 400); }
});
app.post('/api/browser/navigate', async c => {
  const body = await c.req.json<{ url?: string }>().catch(() => ({} as { url?: string }));
  try { return c.json(await browserNavigate(body.url)); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Navigation failed.' }, 400); }
});
app.post('/api/browser/action', async c => {
  const body = await c.req.json<{ action?: string; selector?: string; text?: string; key?: string; x?: number; y?: number; deltaX?: number; deltaY?: number }>().catch(() => ({} as { action?: string; selector?: string; text?: string; key?: string; x?: number; y?: number; deltaX?: number; deltaY?: number }));
  try { return c.json(await browserAction(String(body.action || ''), body)); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Browser action failed.' }, 400); }
});

app.get('/api/browser/chatgpt/status', async c => {
  try { return c.json(await browserChatGPTStatus()); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not inspect ChatGPT session.' }, 503); }
});
app.post('/api/browser/chatgpt/send', async c => {
  const body = await c.req.json<{ message?: string }>().catch(() => ({} as { message?: string }));
  try { return c.json(await browserSendChatGPTMessage(body.message)); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not send the ChatGPT message.' }, 400); }
});

app.get('/api/browser/agent/status', c => c.json(browserAgentStatus()));
app.get('/api/browser/agent/fingerprint', async c => {
  try { return c.json({ fingerprint: await browserAgentFingerprint() }); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not fingerprint the current browser page.' }, 422); }
});
app.post('/api/browser/agent/observe', async c => {
  const body = await c.req.json<{ instruction?: string }>().catch(() => ({} as { instruction?: string }));
  try { return c.json(await browserAgentObserve(body.instruction)); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Stagehand page observation failed.' }, 422); }
});
app.post('/api/browser/agent/extract', async c => {
  const body = await c.req.json<{ instruction?: string }>().catch(() => ({} as { instruction?: string }));
  try { return c.json(await browserAgentExtract(body.instruction)); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Stagehand page extraction failed.' }, 422); }
});
app.get('/api/browser/tabs', async c => {
  try { return c.json({ tabs: await browserTabs() }); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Browser tabs unavailable.' }, 500); }
});
app.post('/api/browser/new-tab', async c => {
  const body = await c.req.json<{ url?: string }>().catch(() => ({} as { url?: string }));
  try { return c.json(await browserNewTab(body.url)); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not create a browser tab.' }, 400); }
});
app.post('/api/browser/switch-tab', async c => {
  const body = await c.req.json<{ index?: number }>().catch(() => ({} as { index?: number }));
  try { return c.json(await browserSwitchTab(Number(body.index))); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not switch browser tab.' }, 400); }
});
app.post('/api/browser/close-tab', async c => {
  const body = await c.req.json<{ index?: number }>().catch(() => ({} as { index?: number }));
  try { return c.json(await browserCloseTab(body.index)); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not close browser tab.' }, 400); }
});
app.post('/api/browser/link-target', async c => {
  const body = await c.req.json<{ selector?: string }>().catch(() => ({} as { selector?: string }));
  try { return c.json({ url: await browserGetLinkTarget(String(body.selector || '')) }); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not resolve that link.' }, 400); }
});
app.post('/api/browser/field-info', async c => {
  const body = await c.req.json<{ selector?: string }>().catch(() => ({} as { selector?: string }));
  try { return c.json(await browserGetFieldInfo(String(body.selector || ''))); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not inspect that field.' }, 400); }
});
app.get('/api/browser/inspect', async c => {
  try { return c.json(await browserInspect()); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not inspect the current page.' }, 400); }
});
app.post('/api/browser/download', async c => {
  const body = await c.req.json<{ url?: string; rootId?: string }>().catch(() => ({} as { url?: string; rootId?: string }));
  try { return c.json(await browserDownload(body.url, String(body.rootId || ''))); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Browser download failed.' }, 400); }
});
app.get('/api/browser/screenshot', async c => {
  try { const image = await browserScreenshot(); return c.body(new Uint8Array(image), 200, { 'content-type': 'image/jpeg', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Browser screenshot unavailable.' }, 503); }
});
app.post('/api/browser/close', async c => {
  try { return c.json(await browserClose()); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not close the embedded browser.' }, 500); }
});

app.get('/api/media/status', c => c.json(getMediaCapabilityStatus()));
app.post('/api/media/transcribe', async c => {
  const body=await c.req.json<{assetId?:string;model?:'tiny'|'base'|'small';language?:string;task?:'transcribe'|'translate'}>().catch(()=>({} as {assetId?:string;model?:'tiny'|'base'|'small';language?:string;task?:'transcribe'|'translate'}));
  try { return c.json(await transcribeMediaAsset(String(body.assetId||''),{model:body.model,language:body.language,task:body.task}),201); }
  catch(error) { return c.json({error:error instanceof Error?error.message:'Whisper transcription failed.'},422); }
});
app.get('/api/media/assets', c => c.json({ assets:listMediaAssets(c.req.query('projectId')||null) }));
app.get('/api/media/jobs', c => c.json({ jobs:getMediaJobs(c.req.query('projectId')||null) }));
app.get('/api/media/jobs/:id', c => { const job=getMediaJob(c.req.param('id')); return job?c.json({job}):c.json({error:'Media job not found.'},404); });
app.post('/api/media/import-local', async c => {
  if(process.platform!=='darwin') return c.json({error:'The native media file picker is currently available on macOS only.'},501);
  try {
    const {stdout}=await execFileAsync('osascript',['-e','POSIX path of (choose file with prompt "Choose a media file to import into MycoMind")'],{timeout:120000,maxBuffer:1024*1024});
    const path=stdout.trim(); if(!path) return c.json({cancelled:true});
    return c.json({asset:await importLocalMediaFile(path,c.req.query('projectId')||null)},201);
  } catch(error) {
    const message=error instanceof Error?error.message:String(error);
    if(/(-128|User canceled|user cancelled|canceled)/i.test(message)) return c.json({cancelled:true});
    return c.json({error:message||'Could not import the selected media file.'},400);
  }
});
app.post('/api/media/inspect', async c => {
  const body=await c.req.json<{url?:string}>().catch(()=>({} as {url?:string}));
  try { return c.json(await crawlMediaInput(String(body.url||''))); }
  catch(error) { return c.json({error:error instanceof Error?error.message:'Media link crawl failed.'},400); }
});
app.post('/api/media/preview', async c => {
  const body=await c.req.json<{url?:string;quality?:string}>().catch(()=>({} as {url?:string;quality?:string}));
  try { return c.json(await resolveMediaPreview(String(body.url||''),String(body.quality||'720'))); }
  catch(error) { return c.json({error:error instanceof Error?error.message:'Could not prepare a stream preview.'},422); }
});
app.get('/api/media/preview/:id', async c => {
  try {
    const result=await openMediaPreview(c.req.param('id'),c.req.header('range'));
    return c.body(result.body as ReadableStream, result.status as 200 | 206, result.headers);
  } catch(error) { return c.json({error:error instanceof Error?error.message:'Media preview unavailable.'},404); }
});
app.post('/api/media/download', async c => {
  const body=await c.req.json<{url?:string;quality?:string;start?:number;end?:number}>().catch(()=>({} as {url?:string;quality?:string;start?:number;end?:number}));
  try { return c.json({job:await startMediaDownload(String(body.url||''),String(body.quality||'best'),body.start,body.end,c.req.query('projectId')||null)},202); }
  catch(error) { return c.json({error:error instanceof Error?error.message:'Could not start media download.'},400); }
});
app.post('/api/media/download-image', async c => {
  const body=await c.req.json<{downloadUrl?:string;sourceUrl?:string;title?:string;provider?:string;license?:string;licenseUrl?:string;creator?:string;creatorUrl?:string;attribution?:string}>().catch(()=>({} as {downloadUrl?:string;sourceUrl?:string;title?:string;provider?:string;license?:string;licenseUrl?:string;creator?:string;creatorUrl?:string;attribution?:string}));
  try { return c.json({job:await startStockImageDownload({downloadUrl:String(body.downloadUrl||''),sourceUrl:String(body.sourceUrl||''),title:body.title,provider:body.provider,license:body.license,licenseUrl:body.licenseUrl,creator:body.creator,creatorUrl:body.creatorUrl,attribution:body.attribution},c.req.query('projectId')||null)},202); }
  catch(error) { return c.json({error:error instanceof Error?error.message:'Could not start stock image download.'},400); }
});
app.post('/api/media/render', async c => {
  const body=await c.req.json<{projectId?:string;clips?:Array<{id:string;assetId:string;trackId:'video-1'|'video-2'|'audio-1'|'audio-2';start:number;end:number;timelineStart:number;volume?:number}>;width?:number;height?:number;fps?:number}>().catch(()=>({} as {projectId?:string;clips?:Array<{id:string;assetId:string;trackId:'video-1'|'video-2'|'audio-1'|'audio-2';start:number;end:number;timelineStart:number;volume?:number}>;width?:number;height?:number;fps?:number}));
  try { return c.json({job:await startTimelineRender({projectId:String(body.projectId||c.req.query('projectId')||''),clips:body.clips||[],width:body.width,height:body.height,fps:body.fps})},202); }
  catch(error) { return c.json({error:error instanceof Error?error.message:'Could not start timeline export.'},400); }
});
app.post('/api/media/edit', async c => {
  const body=await c.req.json<{assetId?:string;operation?:string;start?:number;duration?:number;width?:number;height?:number;timestamp?:number}>().catch(()=>({} as {assetId?:string;operation?:string;start?:number;duration?:number;width?:number;height?:number;timestamp?:number}));
  try { return c.json({job:await startMediaEdit({assetId:String(body.assetId||''),operation:String(body.operation||''),start:body.start,duration:body.duration,width:body.width,height:body.height,timestamp:body.timestamp})},202); }
  catch(error) { return c.json({error:error instanceof Error?error.message:'Could not start media edit.'},400); }
});
app.post('/api/media/jobs/:id/resume', c => { const job=resumeMediaJob(c.req.param('id')); return job?c.json({job}):c.json({error:'This download cannot be resumed.'},409); });
app.delete('/api/media/jobs/:id', c => { const job=cancelMediaJob(c.req.param('id')); return job?c.json({job}):c.json({error:'This media job cannot be cancelled.'},409); });
app.get('/api/media/thumbnail', async c => {
  const url=c.req.query('url')||''; if(!url||url.length>4096) return c.json({error:'A thumbnail URL is required.'},400);
  try { const result=await getCachedThumbnail(url); return c.body(result.bytes,200,{'content-type':result.type,'cache-control':'public, max-age=86400','x-content-type-options':'nosniff'}); }
  catch(error) { return c.json({error:error instanceof Error?error.message:'Thumbnail unavailable.'},400); }
});
app.get('/api/media/assets/:id/file', async c => {
  const asset=getMediaAsset(c.req.param('id')); if(!asset) return c.json({error:'Media asset not found.'},404);
  try {
    const result=await getMediaBinary(asset.path,c.req.header('range'));
    const headers:Record<string,string>={'content-type':asset.mimeType,'accept-ranges':'bytes','content-length':String(result.end-result.start+1),'content-disposition':`inline; filename="${asset.name.replace(/["\\\r\n]/g,'_')}"`,'x-content-type-options':'nosniff'};
    if(result.partial) headers['content-range']=`bytes ${result.start}-${result.end}/${result.info.size}`;
    return c.body(Readable.toWeb(result.stream) as ReadableStream, result.partial?206:200,headers);
  } catch(error) { return c.json({error:error instanceof Error?error.message:'Media file unavailable.'},416); }
});
app.get('/api/media/assets/:id/thumbnail', async c => {
  const asset=getMediaAsset(c.req.param('id')); if(!asset?.thumbnailPath) return c.json({error:'Thumbnail not found.'},404);
  try { const result=await getMediaBinary(asset.thumbnailPath); return c.body(Readable.toWeb(result.stream) as ReadableStream,200,{'content-type':'image/jpeg','content-length':String(result.info.size),'cache-control':'private, max-age=3600'}); }
  catch(error) { return c.json({error:error instanceof Error?error.message:'Thumbnail unavailable.'},404); }
});
app.get('/api/web-search', async c => {
  const q = c.req.query('q') || '';
  if (!q.trim() || q.length > 500) return c.json({error:'Enter a query of up to 500 characters.'},400);
  try { return c.json(await searchWeb(q,Number(c.req.query('page') || 1))); } catch { return c.json({error:'Search is unavailable.'},503); }
});
// Any task left active by the previous backend process becomes a durable paused handoff.
recoverInterruptedTaskHandoffs();
recoverInterruptedLocalProcesses();
recoverInterruptedRuns();
recoverInterruptedConversationAgents();
// The API is loopback-only, but browsers can still attempt cross-origin requests
// against localhost. Accept browser-originated traffic only from the configured UI.
const trustedWebOrigins = new Set([
  process.env.MYCOMIND_WEB_ORIGIN || 'http://127.0.0.1:5174',
  ...(process.env.MYCOMIND_WEB_ORIGINS || 'http://127.0.0.1:5174,http://127.0.0.1:5275').split(',')
].map(value => new URL(value.trim()).origin));
app.use('*', async (c, next) => {
  const origin = c.req.header('origin');
  const fetchSite = c.req.header('sec-fetch-site');
  if ((origin && !trustedWebOrigins.has(origin)) || fetchSite === 'cross-site') {
    return c.json({ error: 'Cross-origin request blocked.' }, 403);
  }
  await next();
});
const execFileAsync = promisify(execFile);
const soundscapeOutputRoot = resolve(process.env.MYCOMIND_HOME || resolve(homedir(), '.mycomind'), 'soundscapes');

// Open the native macOS folder chooser for a user-initiated local project import.
app.post('/api/dialogs/choose-project-folder', async (c) => {
  if (process.platform !== 'darwin') return c.json({ error: 'The native folder picker is currently available on macOS only.' }, 501);
  try {
    const { stdout } = await execFileAsync('osascript', ['-e', 'POSIX path of (choose folder with prompt \"Choose a project folder to import into MycoMind\")'], { timeout: 120000, maxBuffer: 1024 * 1024 });
    const path = stdout.trim();
    if (!path) return c.json({ cancelled: true });
    const selected = await realpath(path);
    const info = await lstat(selected);
    if (!info.isDirectory()) return c.json({ error: 'Please choose a project folder.' }, 400);
    return c.json({ path: selected });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/(-128|User canceled|user cancelled|canceled)/i.test(message)) return c.json({ cancelled: true });
    return c.json({ error: 'The macOS folder picker could not be opened: ' + message }, 500);
  }
});

const defaultAppSettings = {
  appearance: { density: 'comfortable', sidebarBehavior: 'auto' },
  workspace: { confirmDestructiveActions: false, autoRefreshFiles: true },
  agent: { defaultMode: 'codex', streamActivity: true },
  preview: { autoStartOnProjectOpen: false, openInNewTab: true }
};
function readAppSettings() {
  const row = sqlite.prepare('SELECT value_json FROM settings WHERE key = ?').get('app') as { value_json: string } | undefined;
  if (!row) return defaultAppSettings;
  try {
    const saved = JSON.parse(row.value_json);
    return {
      appearance: { ...defaultAppSettings.appearance, ...(saved.appearance || {}) },
      workspace: { ...defaultAppSettings.workspace, ...(saved.workspace || {}) },
      agent: { ...defaultAppSettings.agent, ...(saved.agent || {}) },
      preview: { ...defaultAppSettings.preview, ...(saved.preview || {}) }
    };
  } catch { return defaultAppSettings; }
}
app.get('/api/settings', (c) => c.json({ settings: readAppSettings(), workspacePath: projectsRoot, googleRedirectUri: GOOGLE_REDIRECT_URI }));
app.get('/api/workspaces', (c) => c.json({ contractVersion: WORKSPACE_CONTRACT_VERSION, workspaces: WORKSPACE_REGISTRY }));
app.get('/api/workspace-handoffs', (c) => {
  const projectId = c.req.query('projectId');
  if (!projectId) return c.json({ error: 'projectId is required' }, 400);
  return c.json({ handoffs: listWorkspaceHandoffs(projectId, c.req.query('conversationId')) });
});
app.post('/api/workspace-handoffs', async (c) => {
  try {
    const body = await c.req.json();
    return c.json({ handoff: saveWorkspaceHandoff(body.sourceWorkspace, body.targetWorkspace, body.context) }, 201);
  } catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Invalid handoff' }, 400); }
});
app.get('/api/workspace-missions', (c) => {
  const projectId = c.req.query('projectId');
  if (!projectId) return c.json({ error: 'projectId is required' }, 400);
  const missions = listWorkspaceMissions(projectId, Number(c.req.query('limit') || 20));
  return c.json({ missions: missions.map(mission => ({ ...mission, artifacts: listMissionArtifacts(mission.id), executions: listMissionTaskExecutions(mission.id) })) });
});
app.get('/api/workspace-missions/:id', (c) => {
  const mission = getWorkspaceMission(c.req.param('id'));
  return mission ? c.json({ mission, artifacts: listMissionArtifacts(mission.id), executions: listMissionTaskExecutions(mission.id) }) : c.json({ error: 'Workspace mission not found.' }, 404);
});

app.put('/api/settings', async (c) => {
  const body = await c.req.json<{ settings?: Record<string, any> }>().catch((): { settings?: Record<string, any> } => ({}));
  const input = body.settings || {};
  const current = readAppSettings();
  const valid = {
    appearance: {
      density: ['comfortable', 'compact'].includes(input.appearance?.density) ? input.appearance.density : current.appearance.density,
      sidebarBehavior: ['auto', 'expanded', 'collapsed'].includes(input.appearance?.sidebarBehavior) ? input.appearance.sidebarBehavior : current.appearance.sidebarBehavior
    },
    workspace: {
      confirmDestructiveActions: typeof input.workspace?.confirmDestructiveActions === 'boolean' ? input.workspace.confirmDestructiveActions : current.workspace.confirmDestructiveActions,
      autoRefreshFiles: typeof input.workspace?.autoRefreshFiles === 'boolean' ? input.workspace.autoRefreshFiles : current.workspace.autoRefreshFiles
    },
    agent: {
      defaultMode: ['codex', 'fake'].includes(input.agent?.defaultMode) ? input.agent.defaultMode : current.agent.defaultMode,
      streamActivity: typeof input.agent?.streamActivity === 'boolean' ? input.agent.streamActivity : current.agent.streamActivity
    },
    preview: {
      autoStartOnProjectOpen: typeof input.preview?.autoStartOnProjectOpen === 'boolean' ? input.preview.autoStartOnProjectOpen : current.preview.autoStartOnProjectOpen,
      openInNewTab: typeof input.preview?.openInNewTab === 'boolean' ? input.preview.openInNewTab : current.preview.openInNewTab
    }
  };
  sqlite.prepare('INSERT INTO settings (key, value_json) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json').run('app', JSON.stringify(valid));
  return c.json({ ok: true, settings: valid });
});
app.get('/health', (c) => c.json({ ok: true, app: 'MycoMind', localOnly: true, runtime: 'typescript' }));

const marketingKey = (projectId: string) => {
  const id = String(projectId || 'global').trim();
  if (!/^[a-zA-Z0-9_-]{1,100}$/.test(id)) throw new Error('Invalid marketing workspace identifier.');
  return 'marketing:' + id;
};
function readMarketingProfile(projectId: string) {
  const row = sqlite.prepare('SELECT value_json FROM settings WHERE key = ?').get(marketingKey(projectId)) as { value_json: string } | undefined;
  if (!row) return { brief: {}, strategy: '', updatedAt: null as string | null };
  try { return JSON.parse(row.value_json) as { brief?: Record<string, string>; strategy?: string; updatedAt?: string }; }
  catch { return { brief: {}, strategy: '', updatedAt: null }; }
}
function saveMarketingProfile(projectId: string, profile: { brief: Record<string, string>; strategy: string }) {
  const updatedAt = new Date().toISOString();
  const value = { brief: profile.brief, strategy: profile.strategy.slice(0, 60000), updatedAt };
  sqlite.prepare('INSERT INTO settings (key, value_json) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json').run(marketingKey(projectId), JSON.stringify(value));
  return value;
}
app.get('/api/marketing/research-tools', async (c) => {
  const projectId = c.req.query('projectId') || '';
  if (!projectId) return c.json({ tools: [], accessPolicy: 'shared-local-user' });
  if (projectId !== 'global') {
    const [project] = await db.select({ id: schema.projects.id }).from(schema.projects).where(eq(schema.projects.id, projectId)).limit(1);
    if (!project) return c.json({ tools: [], accessPolicy: 'shared-local-user' });
  }
  const plugins = listPlugins().filter(plugin => plugin.connected);
  const matches: Array<{ pluginId: string; pluginName: string; name: string; description: string; inputSchema: unknown }> = [];
  for (const plugin of plugins) {
    try {
      const tools = await getPluginTools(plugin.id);
      for (const tool of tools) {
        if (/search|research|browser|serp|tavily|brave|exa|google.*web/i.test(tool.name + ' ' + tool.description)) {
          matches.push({ pluginId: plugin.id, pluginName: plugin.name, name: tool.name, description: tool.description, inputSchema: tool.inputSchema });
        }
      }
    } catch { /* A disconnected or unhealthy provider is omitted from discovery. */ }
  }
  return c.json({ tools: matches, accessPolicy: 'shared-local-user' });
});
app.get('/api/marketing/research', (c) => {
  try {
    const projectId = c.req.query('projectId') || 'global';
    const key = marketingKey(projectId) + ':research';
    const row = sqlite.prepare('SELECT value_json FROM settings WHERE key = ?').get(key) as { value_json: string } | undefined;
    const records = row ? JSON.parse(row.value_json) : [];
    return c.json({ research: Array.isArray(records) ? records.slice(0, 30) : [] });
  } catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not load research.' }, 400); }
});
app.post('/api/marketing/research', async (c) => {
  try {
    const body = await c.req.json<{ projectId?: string; pluginId?: string; toolName?: string; query?: string; arguments?: Record<string, unknown> }>();
    const projectId = body.projectId || 'global';
    const query = String(body.query || '').trim().slice(0, 1200);
    const pluginId = String(body.pluginId || '').slice(0, 64);
    const toolName = String(body.toolName || '').slice(0, 160);
    if (!query) return c.json({ error: 'Enter a research question.' }, 400);
    if (!pluginId || !toolName) return c.json({ error: 'Choose a connected search provider and tool.' }, 400);
    if (projectId !== 'global') {
      const [project] = await db.select({ id: schema.projects.id }).from(schema.projects).where(eq(schema.projects.id, projectId)).limit(1);
      if (!project) return c.json({ error: 'Project not found.' }, 404);
    }
    const available = await getPluginTools(pluginId);
    const tool = available.find(item => item.name === toolName && /search|research|browser|serp|tavily|brave|exa|google.*web/i.test(item.name + ' ' + item.description));
    if (!tool) return c.json({ error: 'That search tool is not available on the selected connected provider.' }, 400);
    const toolSchema = tool.inputSchema as { properties?: Record<string, unknown>; required?: string[] };
    const properties = toolSchema?.properties || {};
    const supplied = body.arguments && typeof body.arguments === 'object' ? body.arguments : {};
    const args: Record<string, unknown> = { ...supplied };
    const queryKey = Object.keys(properties).find(key => /^(q|query|search_query|searchquery|keyword|term|prompt)$/i.test(key));
    if (queryKey && args[queryKey] === undefined) args[queryKey] = query;
    else if (!queryKey && Object.keys(args).length === 0) return c.json({ error: 'This provider uses a custom argument schema. Supply its required arguments in the tool configuration before running it.', inputSchema: toolSchema }, 400);
    for (const required of toolSchema?.required || []) if (args[required] === undefined) return c.json({ error: 'Missing required search argument: ' + required, inputSchema: toolSchema }, 400);
    const result = await callProjectMcpTool(projectId, pluginId, toolName, args);
    const content = (result as { content?: Array<{ type?: string; text?: string; resource?: { uri?: string; text?: string } }> }).content || [];
    const evidence = content.map(item => item.type === 'text' ? item.text || '' : item.resource?.text || '').filter(Boolean).join('\n\n').slice(0, 40000);
    const record = { id: randomUUID(), query, provider: pluginId, tool: toolName, capturedAt: new Date().toISOString(), evidence, isError: Boolean((result as { isError?: boolean }).isError) };
    const key = marketingKey(projectId) + ':research';
    const row = sqlite.prepare('SELECT value_json FROM settings WHERE key = ?').get(key) as { value_json: string } | undefined;
    const prior = row ? JSON.parse(row.value_json) : [];
    const records = [record, ...(Array.isArray(prior) ? prior : [])].slice(0, 30);
    sqlite.prepare('INSERT INTO settings (key, value_json) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json').run(key, JSON.stringify(records));
    return c.json({ record });
  } catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Live research failed.' }, 503); }
});
app.get('/api/marketing/profile', (c) => {
  try { return c.json({ profile: readMarketingProfile(c.req.query('projectId') || 'global') }); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not load marketing profile.' }, 400); }
});
app.put('/api/marketing/profile', async (c) => {
  try {
    const body = await c.req.json<{ projectId?: string; brief?: Record<string, unknown>; strategy?: string }>();
    const brief = Object.fromEntries(['product','audience','market','offer','goal','budget','assets','competitors'].map(key => [key, String(body.brief?.[key] || '').slice(0, 4000)]));
    const profile = saveMarketingProfile(body.projectId || 'global', { brief, strategy: String(body.strategy || '') });
    return c.json({ ok: true, profile });
  } catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not save marketing profile.' }, 400); }
});
app.post('/api/marketing/strategy', async (c) => {
  try {
    const body = await c.req.json<{ projectId?: string; model?: string; brief?: Record<string, unknown> }>();
    const brief = Object.fromEntries(['product','audience','market','offer','goal','budget','assets','competitors'].map(key => [key, String(body.brief?.[key] || '').slice(0, 4000)]));
    if (!brief.product.trim() || !brief.audience.trim()) return c.json({ error: 'A product or service and target audience are required.' }, 400);
    const model = String(body.model || '');
    const prompt = [
      'You are MycoMind Marketing Intelligence, a rigorous growth strategist.',
      'Create a practical, prioritized marketing strategy using only the context below.',
      'Do not invent market statistics, competitor facts, search volumes, customer evidence, prices, or performance benchmarks.',
      'Clearly separate known inputs, hypotheses to validate, and external research still required.',
      'Favor low-cost validation before paid advertising. Never imply that campaigns were published or money was spent.',
      'Give concrete experiments, deliverables, success metrics, dependencies, and a 30-day sequence.',
      'Cover: positioning and differentiation; ideal customer and buying triggers; customer research plan; acquisition channel priorities; SEO/search-intent research plan; content pillars and first 10 content assets; landing page and conversion path; lead capture and follow-up; measurement and KPI definitions; risks and next actions.',
      'Be candid when information is missing. Make recommendations specific to this product rather than generic marketing advice.',
      '',
      'PROJECT: ' + String(body.projectId || 'global'),
      'BRIEF: ' + JSON.stringify(brief, null, 2)
    ].join('\n');
    const strategy = await completeOpenRouterChat(model, [{ role: 'user', content: prompt }]);
    const profile = saveMarketingProfile(body.projectId || 'global', { brief, strategy });
    return c.json({ strategy, profile });
  } catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Marketing strategy generation failed.' }, 503); }
});


app.get('/api/ai/providers', async (c) => {
  const codingProviders = await getCodingProviderStatus();
  return c.json({ providers: { ...providerStatus(), litellm: litellmStatus(), ...codingProviders } });
});
app.post('/api/ai/providers/openrouter/connect', async (c) => {
  try { const body = await c.req.json<{ apiKey?: string }>(); return c.json({ providers: await connectOpenRouter(body.apiKey || '') }); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'OpenRouter connection failed.' }, 400); }
});
app.post('/api/ai/providers/openrouter/disconnect', (c) => c.json({ providers: disconnectOpenRouter() }));
app.post('/api/ai/providers/litellm/connect', async (c) => {
  try {
    const body = await c.req.json<{ baseUrl?: string; apiKey?: string; model?: string }>();
    return c.json({ providers: { ...providerStatus(), litellm: await connectLiteLLM({ baseUrl: body.baseUrl || '', apiKey: body.apiKey || '', model: body.model || '' }) } });
  } catch (error) { return c.json({ error: error instanceof Error ? error.message : 'LiteLLM connection failed.' }, 400); }
});
app.post('/api/ai/providers/litellm/disconnect', (c) => c.json({ providers: { ...providerStatus(), litellm: disconnectLiteLLM() } }));
app.post('/api/ai/providers/cloudflare-workers-ai/connect', async (c) => {
  try {
    const body = await c.req.json<{ apiToken?: string }>();
    return c.json({ providers: await connectCloudflareWorkersAI(body.apiToken || '') });
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : 'Cloudflare Workers AI connection failed.' }, 400);
  }
});
app.post('/api/ai/providers/cloudflare-workers-ai/disconnect', (c) => c.json({ providers: disconnectCloudflareWorkersAI() }));
app.post('/api/ai/providers/cloudflare-workers-ai/test', async (c) => {
  try {
    const answer = await completeCloudflareWorkersAIChat([{ role: 'user', content: 'Reply with exactly: MycoMind Cloudflare inference is working.' }]);
    return c.json({ ok: true, model: providerStatus().cloudflareWorkersAI.model, answer });
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : 'Cloudflare inference test failed.' }, 502);
  }
});
app.get('/api/ai/antigravity/accounts', async c => {
  try { return c.json(await listAntigravityAccounts(c.req.query('refresh') === '1')); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not list Antigravity accounts.' }, 400); }
});
app.post('/api/ai/antigravity/accounts', async c => {
  try {
    const body = await c.req.json<{ label?: string }>().catch(() => ({} as { label?: string }));
    return c.json({ account: await createAntigravityAccount(body.label) }, 201);
  } catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not create Antigravity profile.' }, 400); }
});
app.get('/api/ai/antigravity/accounts/:id/login', c => c.json(getAntigravityLoginState(c.req.param('id'))));
app.post('/api/ai/antigravity/accounts/:id/login', c => {
  try { return c.json(beginAntigravityLogin(c.req.param('id')), 202); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not start Antigravity sign-in.' }, 400); }
});
app.post('/api/ai/antigravity/accounts/:id/login/code', async c => {
  try {
    const body = await c.req.json<{ code?: string }>();
    return c.json(submitAntigravityAuthorizationCode(c.req.param('id'), String(body.code || '')));
  } catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not submit Google authorization code.' }, 400); }
});
app.post('/api/ai/antigravity/accounts/:id/login/cancel', c => c.json(cancelAntigravityLogin(c.req.param('id'))));
app.post('/api/ai/antigravity/accounts/:id/select', c => {
  try { return c.json(selectAntigravityAccount(c.req.param('id'))); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not select Antigravity account.' }, 400); }
});
app.patch('/api/ai/antigravity/accounts/:id', async c => {
  try {
    const body = await c.req.json<{ label?: string }>();
    return c.json({ account: renameAntigravityAccount(c.req.param('id'), String(body.label || '')) });
  } catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not rename Antigravity account.' }, 400); }
});
app.delete('/api/ai/antigravity/accounts/:id', async c => {
  try { return c.json(await removeAntigravityAccount(c.req.param('id'))); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not remove Antigravity account.' }, 400); }
});
app.get('/api/ai/models', async (c) => {
  try { return c.json({ provider: 'openrouter', models: await listOpenRouterModels(c.req.query('refresh') === '1') }); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not load model catalog.' }, 502); }
});
app.get('/api/filesystem/roots', (c) => c.json({ roots: listApprovedFilesystemRoots(), privacy: 'local-only' }));
app.post('/api/filesystem/roots', async (c) => {
  const body = await c.req.json<{ path?: string; access?: 'read' | 'read-write' }>().catch(() => ({} as { path?: string; access?: 'read' | 'read-write' }));
  try {
    const root = await grantApprovedFilesystemRoot(String(body.path || ''), body.access === 'read-write' ? 'read-write' : 'read');
    return c.json({ root }, 201);
  } catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not approve this folder.' }, 400); }
});
app.delete('/api/filesystem/roots/:id', (c) => c.json({ revoked: revokeApprovedFilesystemRoot(c.req.param('id')) }));

app.get('/api/agent/cognition', (c) => {
  const query = c.req.query('q') || '';
  return c.json({ status: cognitionStatus(), records: query.trim() ? searchCognition(query, { projectId: c.req.query('projectId'), conversationId: c.req.query('conversationId'), limit: Number(c.req.query('limit') || 20) }) : [], privacy: 'local-only' });
});
app.post('/api/agent/cognition/records', async (c) => {
  const body = await c.req.json<any>().catch(() => ({}));
  try { return c.json({ record: createCognitionNode(body) }, 201); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not create cognition record.' }, 400); }
});
app.post('/api/agent/cognition/links', async (c) => {
  const body = await c.req.json<any>().catch(() => ({}));
  try { return c.json({ link: linkCognitionNodes(body) }, 201); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not link cognition records.' }, 400); }
});

app.get('/api/agent/world-model', (c) => {
  const scopeType = c.req.query('scopeType') as any;
  const scopeId = c.req.query('scopeId') || undefined;
  try { return c.json({ status: worldModelStatus({ scopeType, scopeId }), analysis: analyzeWorldModel({ scopeType, scopeId }), variables: listWorldVariables({ scopeType, scopeId }), edges: listCausalEdges({ scopeType, scopeId }), privacy: 'local-only' }); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not read world model.' }, 400); }
});
app.post('/api/agent/world-model/variables', async (c) => {
  const body = await c.req.json<any>().catch(() => ({}));
  try { return c.json({ variable: upsertWorldVariable(body) }, 201); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not save world variable.' }, 400); }
});
app.post('/api/agent/world-model/edges', async (c) => {
  const body = await c.req.json<any>().catch(() => ({}));
  try { return c.json({ edge: upsertCausalEdge(body) }, 201); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not save causal relationship.' }, 400); }
});
app.post('/api/agent/world-model/scenarios', async (c) => {
  const body = await c.req.json<any>().catch(() => ({}));
  try { return c.json({ scenario: simulateWorldScenario(body) }, 201); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not simulate scenario.' }, 400); }
});
app.get('/api/agent/world-model/scenarios/:id', (c) => {
  const scenario = getWorldScenario(c.req.param('id'));
  return scenario ? c.json({ scenario }) : c.json({ error: 'Scenario not found.' }, 404);
});
app.post('/api/agent/world-model/observations', async (c) => {
  const body = await c.req.json<any>().catch(() => ({}));
  try { return c.json({ result: recordWorldObservation(body) }, 201); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not record observation.' }, 400); }
});

app.get('/api/agent/evolution', (c) => c.json({ selfModel: getAgentSelfModel(), capabilities: listAgentCapabilities(), proposals: listAgentArchitectureProposals(c.req.query('status'), Number(c.req.query('limit') || 30)), privacy: 'local-only' }));
app.post('/api/agent/evolution/proposals', async (c) => {
  const body = await c.req.json<any>().catch(() => ({}));
  try { return c.json({ proposal: proposeAgentArchitectureChange({ title: body.title, rationale: body.rationale, changeType: body.changeType, risk: body.risk, patch: body.patch }) }, 201); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not create architecture proposal.' }, 400); }
});
app.post('/api/agent/evolution/proposals/:id/decision', async (c) => {
  const body = await c.req.json<any>().catch(() => ({}));
  if (!['approved','rejected'].includes(body.decision)) return c.json({ error: 'Decision must be approved or rejected.' }, 400);
  try { return c.json({ proposal: decideAgentArchitectureProposal(c.req.param('id'), body.decision, body.validation || {}) }); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not decide architecture proposal.' }, 400); }
});
app.post('/api/agent/evolution/profile/adapt', async (c) => {
  const body = await c.req.json<any>().catch(() => ({}));
  try { return c.json({ adaptation: adaptAgentOperatingProfile(body) }); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not adapt operating profile.' }, 400); }
});
app.post('/api/agent/evolution/experiments', async (c) => {
  const body = await c.req.json<any>().catch(() => ({}));
  try { return c.json({ experiment: recordAgentArchitectureExperiment(body) }, 201); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not record architecture experiment.' }, 400); }
});

app.get('/api/continuity/status', (c) => c.json({ archive: memoryStatus(), durable: durableMemoryStatus(), privacy: 'local-only' }));
app.get('/api/continuity/memories', (c) => {
  const query = c.req.query('q') || '';
  if (!query.trim()) return c.json({ memories: [], status: durableMemoryStatus() });
  return c.json({ memories: searchDurableMemory(query, { projectId: c.req.query('projectId'), conversationId: c.req.query('conversationId'), limit: Number(c.req.query('limit') || 20) }), status: durableMemoryStatus() });
});
app.post('/api/continuity/memories', async (c) => {
  const body = await c.req.json<any>().catch(() => ({}));
  try {
    const memory = saveDurableMemory({
      scopeType: body.scopeType, scopeId: body.scopeId, memoryType: body.memoryType,
      title: body.title, content: body.content, confidence: body.confidence || 'confirmed',
      source: body.source || 'owner_confirmed', sourceRef: body.sourceRef, supersedesId: body.supersedesId
    });
    return c.json({ memory }, 201);
  } catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not save memory.' }, 400); }
});
app.post('/api/continuity/import/chatgpt', async (c) => {
  const raw = await c.req.text();
  if (Buffer.byteLength(raw, 'utf8') > 50 * 1024 * 1024) return c.json({ error: 'Import file exceeds the 50 MB limit.' }, 413);
  try { return c.json({ result: importChatGPTExport(JSON.parse(raw)) }, 201); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not import this ChatGPT export.' }, 400); }
});
app.get('/api/continuity/search', (c) => {
  const query = c.req.query('q') || '';
  if (!query.trim()) return c.json({ error: 'Enter a search query.' }, 400);
  try { return c.json({ results: searchMemory(query, Number(c.req.query('limit') || 20)) }); }
  catch { return c.json({ error: 'Search query could not be parsed. Try a simpler phrase.' }, 400); }
});
app.get('/api/continuity/tasks', (c) => {
  const workspaceType = c.req.query('workspaceType');
  if (workspaceType && !['project','conversation'].includes(workspaceType)) return c.json({ error: 'Invalid workspace type.' }, 400);
  const tasks = listTaskHandoffs({
    workspaceType: workspaceType as 'project' | 'conversation' | undefined,
    workspaceId: c.req.query('workspaceId') || undefined,
    status: (c.req.query('status') || undefined) as any,
    limit: Number(c.req.query('limit') || 30)
  }).map(task => ({
    ...task,
    completedWork: JSON.parse(task.completed_work_json || '[]'),
    blockers: JSON.parse(task.blockers_json || '[]'),
    evidence: JSON.parse(task.evidence_json || '[]'),
    agents: listTaskAgentAssignments(task.id)
  }));
  return c.json({ tasks });
});
app.get('/api/continuity/tasks/:id', (c) => {
  const task = getTaskHandoff(c.req.param('id'));
  if (!task) return c.json({ error: 'Task handoff not found.' }, 404);
  return c.json({ task: {
    ...task,
    completedWork: JSON.parse(task.completed_work_json || '[]'),
    blockers: JSON.parse(task.blockers_json || '[]'),
    evidence: JSON.parse(task.evidence_json || '[]'),
    agents: listTaskAgentAssignments(task.id)
  }});
});
app.get('/api/continuity/threads/:id', (c) => {
  const result = getMemoryThread(c.req.param('id'));
  return result ? c.json(result) : c.json({ error: 'Archived conversation not found.' }, 404);
});
app.get('/api/agents/:id/operator', (c) => {
  try {
    const agentId = c.req.param('id');
    return c.json({
      settings: getBusinessOperatorSettings(agentId),
      objectives: listBusinessObjectives(agentId),
      opportunities: listBusinessOpportunities(agentId),
      experiments: listBusinessExperiments(agentId),
      cycles: listBusinessOperatorCycles(agentId, Number(c.req.query('limit') || 20)),
      providerUsage: { status: 'unknown_unmetered', message: 'Provider usage and charges are not metered by MycoMind.' }
    });
  } catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not load operator state.' }, 404); }
});
app.patch('/api/agents/:id/operator', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  try {
    return c.json({ settings: updateBusinessOperatorSettings(c.req.param('id'), {
      enabled: body.enabled, timezone: body.timezone, runHourLocal: body.runHourLocal,
      maxCycleMinutes: body.maxCycleMinutes, confirmEnable: body.confirmEnable === true
    }) });
  } catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not update operator settings.' }, 400); }
});
app.post('/api/agents/:id/operator/stop', (c) => {
  try { return c.json(emergencyStopBusinessOperator(c.req.param('id'))); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not stop the operator.' }, 400); }
});
app.post('/api/agents/:id/operator/cycles/:cycleId/cancel', (c) => {
  try {
    const result = cancelBusinessOperatorCycle(c.req.param('id'),c.req.param('cycleId'));
    return result.cancelled ? c.json(result,202) : c.json(result,404);
  } catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not cancel the operator cycle.' }, 400); }
});
app.post('/api/agents/:id/operator/run', (c) => {
  try {
    const result = startBusinessOperatorCycle(c.req.param('id'), 'manual');
    return result.started ? c.json(result, 202) : c.json(result, 409);
  } catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not start operator cycle.' }, 400); }
});
app.post('/api/agents/:id/operator/objectives', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  try {
    return c.json({ objective: createBusinessObjective(c.req.param('id'), {
      title: String(body.title || ''), description: String(body.description || ''),
      priority: body.priority === undefined ? 3 : Number(body.priority)
    }) }, 201);
  } catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not create business objective.' }, 400); }
});
app.patch('/api/agents/:id/operator/objectives/:objectiveId', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  try {
    const objective = updateBusinessObjective(c.req.param('id'), c.req.param('objectiveId'), {
      title: body.title, description: body.description, status: body.status,
      priority: body.priority === undefined ? undefined : Number(body.priority)
    });
    return objective ? c.json({ objective }) : c.json({ error: 'Business objective not found.' }, 404);
  } catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not update business objective.' }, 400); }
});
app.patch('/api/agents/:id/operator/opportunities/:opportunityId', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  try {
    const opportunity = updateBusinessOpportunityStatus(c.req.param('id'), c.req.param('opportunityId'), String(body.status || ''), body.ownerConfirmed === true);
    return opportunity ? c.json({ opportunity }) : c.json({ error: 'Business opportunity not found.' }, 404);
  } catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not update opportunity status.' }, 400); }
});
app.patch('/api/agents/:id/operator/experiments/:experimentId', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  try {
    const experiment = updateBusinessExperimentStatus(c.req.param('id'), c.req.param('experimentId'), String(body.status || ''), body.ownerConfirmed === true);
    return experiment ? c.json({ experiment }) : c.json({ error: 'Business experiment not found.' }, 404);
  } catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not update experiment status.' }, 400); }
});

app.get('/api/book-studio/books', (c) => c.json({ books: listBookStudioBooks() }));
app.get('/api/book-studio/books/:id', (c) => {
  const book = getBookStudioBook(c.req.param('id'));
  return book ? c.json({ book }) : c.json({ error: 'Book not found in the synced Book Studio library.' }, 404);
});
app.put('/api/book-studio/books/sync', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  try {
    const result = syncBookStudioBooks(body.books, body.deletedIds);
    return c.json(result);
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : 'Book Studio sync failed.' }, 400);
  }
});

app.get('/api/agents', (c) => c.json({ agents: listAgentProfiles(true) }));
app.get('/api/agents/:id', (c) => {
  const agent = getAgentProfile(c.req.param('id'));
  return agent ? c.json({ agent }) : c.json({ error: 'Agent not found.' }, 404);
});
app.get('/api/agent-performance', (c) => c.json({ agents: getAgentPerformanceSummary(Number(c.req.query('days') || 30)), days: Number(c.req.query('days') || 30) }));
app.get('/api/agents/:id/metrics', (c) => {
  const agent = getAgentProfile(c.req.param('id'));
  if (!agent) return c.json({ error: 'Agent not found.' }, 404);
  return c.json({ agent: { id: agent.id, name: agent.name, role: agent.role }, ...listAgentRunMetrics(agent.id, Number(c.req.query('days') || 30), Number(c.req.query('limit') || 30)) });
});
app.get('/api/agents/:id/improvements', (c) => {
  const agent = getAgentProfile(c.req.param('id'));
  if (!agent) return c.json({ error: 'Agent not found.' }, 404);
  return c.json(buildAgentImprovementSignals(agent.id, Number(c.req.query('days') || 30)));
});
app.post('/api/agents/:id/feedback', async (c) => {
  const agent = getAgentProfile(c.req.param('id'));
  if (!agent) return c.json({ error: 'Agent not found.' }, 404);
  const body = await c.req.json().catch(() => ({}));
  const rating = Number(body.rating);
  const category = String(body.category || 'quality');
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return c.json({ error: 'Rating must be an integer from 1 to 5.' }, 400);
  if (!['accuracy','quality','speed','safety','communication','other'].includes(category)) return c.json({ error: 'Choose a supported feedback category.' }, 400);
  if (body.runId) {
    const run = sqlite.prepare('SELECT id FROM agent_runs WHERE id=? AND agent_id=?').get(String(body.runId), agent.id);
    if (!run) return c.json({ error: 'Run does not belong to this agent.' }, 404);
  }
  return c.json({ feedback: recordAgentFeedback({ agentId: agent.id, runId: body.runId ? String(body.runId) : undefined, rating, category, note: String(body.note || '') }) }, 201);
});
app.get('/api/agents/:id/memories', (c) => {
  const agent = getAgentProfile(c.req.param('id'));
  if (!agent) return c.json({ error: 'Agent not found.' }, 404);
  return c.json({ memories: listAgentMemories(agent.id, Number(c.req.query('limit') || 50)) });
});
app.delete('/api/agents/:id/memories/:memoryId', (c) => {
  const agent = getAgentProfile(c.req.param('id'));
  if (!agent) return c.json({ error: 'Agent not found.' }, 404);
  return deleteAgentMemory(agent.id, c.req.param('memoryId'))
    ? c.json({ ok: true, deleted: true })
    : c.json({ error: 'Agent memory not found.' }, 404);
});
app.post('/api/agents/:id/memories', async (c) => {
  const agent = getAgentProfile(c.req.param('id'));
  if (!agent) return c.json({ error: 'Agent not found.' }, 404);
  const body = await c.req.json().catch(() => ({}));
  const memoryType = String(body.memoryType || 'finding');
  if (!['decision','preference','project_fact','finding','checkpoint','handoff','observation'].includes(memoryType)) return c.json({ error: 'Choose a supported agent memory type.' }, 400);
  try {
    const memory = saveDurableMemory({
      scopeType: 'agent', scopeId: agent.id, memoryType: memoryType as 'decision'|'preference'|'project_fact'|'finding'|'checkpoint'|'handoff'|'observation',
      title: String(body.title || ''), content: String(body.content || ''),
      confidence: 'confirmed', source: 'owner_agent_memory', sourceRef: agent.id
    });
    return c.json({ memory }, 201);
  } catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not save agent memory.' }, 400); }
});
app.post('/api/agents', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  try { return c.json({ agent: createAgentProfile(body) }, 201); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Invalid agent configuration.' }, 400); }
});
app.patch('/api/agents/:id', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  try {
    const agent = updateAgentProfile(c.req.param('id'), body);
    return agent ? c.json({ agent }) : c.json({ error: 'Agent not found.' }, 404);
  } catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Invalid agent configuration.' }, 400); }
});
app.get('/api/conversations', (c) => {
  const projectId = c.req.query('projectId');
  return c.json({ conversations: listConversations(projectId || undefined) });
});
app.get('/api/conversations/search', (c) => c.json({ results: searchConversations(String(c.req.query('q') || ''), 30) }));
app.post('/api/conversations', async (c) => {
  const body = await c.req.json<{ title?: string; agentId?: string | null; projectId?: string }>().catch(() => ({} as { title?: string; agentId?: string | null; projectId?: string }));
  const agentId = body.agentId || 'mycomind-main';
  const projectId = body.projectId || 'mycomind-home';
  const agent = getAgentProfile(agentId);
  if (!agent || !agent.enabled) return c.json({ error: 'Unknown or disabled agent.' }, 404);
  const project = sqlite.prepare('SELECT id FROM projects WHERE id=?').get(projectId) as { id: string } | undefined;
  if (!project) return c.json({ error: 'Choose an existing project before creating a conversation.' }, 404);
  return c.json({ conversation: createConversation(body.title || 'New conversation', agentId, projectId) }, 201);
});
app.get('/api/conversations/:id/messages', (c) => { const conversation = getConversation(c.req.param('id')); if (!conversation) return c.json({ error: 'Conversation not found.' }, 404); return c.json({ messages: listConversationMessages(conversation.id) }); });
app.post('/api/conversations/:id/cancel', (c) => {
  const id = c.req.param('id');
  if (!getConversation(id)) return c.json({ error: 'Conversation not found.' }, 404);
  if (!cancelConversationAgent(id)) return c.json({ error: 'This conversation has no active request.' }, 409);
  return c.json({ ok: true, status: 'cancelling' }, 202);
});
app.get('/api/conversations/:id/events', (c) => {
  const id = c.req.param('id');
  if (!getConversation(id)) return c.json({ error: 'Conversation not found.' }, 404);
  const after = resolveSseCursor(c.req.query('after'), c.req.header('last-event-id'));
  return streamSSE(c, async (stream) => {
    let lastSeq = Number.isFinite(after) ? after : 0;
    let idlePolls = 0;
    let aborted = false;
    stream.onAbort(() => { aborted = true; });
    while (!aborted) {
      const snapshot = readConversationActivity(id, lastSeq);
      for (const event of snapshot.events) {
        await stream.writeSSE({ id: String(event.seq), event: event.kind, data: event.payload_json });
        lastSeq = event.seq;
      }
      if (snapshot.finished && lastSeq >= snapshot.lastSeq) break;
      if (!snapshot.started && ++idlePolls > 24_000) break;
      await stream.sleep(150);
    }
  });
});
app.post('/api/conversations/:id/messages', async (c) => {
  const conversation = getConversation(c.req.param('id')); if (!conversation) return c.json({ error: 'Conversation not found.' }, 404);
  const body = await c.req.json<{ content?: string; model?: string; mode?: 'standard'|'deep-research'; provider?: 'auto'|'codex'|'antigravity'|'gemini-cli'|'ollama'|'cloudflare-workers-ai' }>().catch(() => ({} as { content?: string; model?: string; mode?: 'standard'|'deep-research'; provider?: 'auto'|'codex'|'antigravity'|'gemini-cli'|'ollama'|'cloudflare-workers-ai' }));
  const content = String(body.content || '').trim().slice(0, 30000); const model = String(body.model || '').trim();
  if (!content) return c.json({ error: 'Enter a message.' }, 400);
  const agentModel = String(body.model || 'gpt-6-luna').trim();
  if (!['gpt-6-luna', 'gpt-5.6-luna'].includes(agentModel)) return c.json({ error: 'Choose a supported agent model.' }, 400);
  try {
    if (body.provider && !['auto', 'codex', 'antigravity', 'gemini-cli', 'ollama', 'cloudflare-workers-ai'].includes(body.provider)) return c.json({ error: 'Choose a supported agent provider.' }, 400);
  if (body.provider === 'cloudflare-workers-ai' && body.mode === 'deep-research') return c.json({ error: 'Deep Research currently requires a tool-enabled research agent. Choose Auto for this task.' }, 400);
  const existing = listConversationMessages(conversation.id);
    const userMessage = saveConversationMessage(conversation.id, 'user', content, agentModel, null);
    if (existing.length === 0) renameConversationFromFirstMessage(conversation.id, content.replace(/\s+/g,' ').slice(0,72));
    if (body.provider === 'cloudflare-workers-ai') {
      const history: Array<{ role: string; content?: string | null; tool_call_id?: string; name?: string; tool_calls?: Array<{ id: string; type: 'function'; function: { name: string; arguments: string } }> }> = [
        { role: 'system', content: 'You are MycoMind, an agent operating through the owner-connected tools listed below. You MUST call a matching tool whenever the owner explicitly asks you to use a tool, or when the task requires live/current data, web research, reading files, or interacting with a connected service. Never invent tool outputs or answer from memory when a requested tool is available. Use tools when they materially help complete the request. Never claim a tool action succeeded unless its result confirms success. The owner has explicitly configured connected tool actions for automatic execution; do not create or request approval records. Continue to obey authentication, explicit filesystem-root grants, input validation, and tool-specific safety constraints.' },
        ...[...existing, userMessage].slice(-40).map(message => ({ role: message.role, content: message.content }))
      ];
      const connectedTools: Array<{ pluginId: string; pluginName: string; toolName: string; description: string; inputSchema: unknown }> = [];
      for (const plugin of listPlugins().filter(item => item.connected && item.enabled)) {
        try {
          const tools = await getPluginTools(plugin.id);
          for (const tool of tools) connectedTools.push({ pluginId: plugin.id, pluginName: plugin.name, toolName: tool.name, description: tool.description || '', inputSchema: tool.inputSchema });
        } catch (error) { console.warn(`[cloudflare-agent] Could not list tools for ${plugin.id}:`, error instanceof Error ? error.message : error); }
      }
      // Keep every connected capability family visible to the model. Cloudflare's
      // function-call request is bounded, so reserve slots for every non-core plugin
      // first, then prioritize the original-tools discovery/approval bridge.
      const orderedTools = [...connectedTools].sort((a, b) => {
        const score = (tool: typeof connectedTools[number]) => tool.pluginId !== 'original-tools' ? 0
          : tool.toolName === 'mycomind_original_tools_catalog' ? 1
          : 2;
        return score(a) - score(b) || a.pluginName.localeCompare(b.pluginName) || a.toolName.localeCompare(b.toolName);
      });
      const normalizedPrompt = content.toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
      const explicitlyNamedTools = connectedTools.filter(tool => {
        const normalizedName = tool.toolName.toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
        return normalizedName.length > 2 && normalizedPrompt.includes(normalizedName);
      });
      // If the owner names a tool directly, expose the exact match. Otherwise
      // rank the catalog against the task so the 128-function request limit does
      // not systematically hide later tools in the original inventory.
      const stopWords = new Set(['the','and','for','with','from','that','this','what','when','where','how','can','could','would','should','please','must','use','call','tool','tools','agent','mycomind','make','help','want','need','into','about','your','you','are','was','were','have','has','had','then','now','only','not','but','all','any','one','two','new','old']);
      const promptTokens = normalizedPrompt.split(/[^a-z0-9]+/).filter(token => token.length > 2 && !stopWords.has(token));
      const toolRelevance = (tool: typeof connectedTools[number]) => {
        const name = tool.toolName.toLowerCase().replace(/[_-]+/g, ' ');
        const description = tool.description.toLowerCase();
        let score = 0;
        for (const token of promptTokens) {
          if (name.split(/\s+/).includes(token)) score += 5;
          else if (description.includes(token)) score += 1;
        }
        if (tool.toolName === 'mycomind_original_tools_catalog') score += 8;
        return score;
      };
      const selectedTools = explicitlyNamedTools.length ? explicitlyNamedTools : [...orderedTools]
        .sort((a, b) => toolRelevance(b) - toolRelevance(a) || orderedTools.indexOf(a) - orderedTools.indexOf(b))
        .slice(0, 128);
      const toolMap = new Map<string, typeof connectedTools[number]>();
      const toolDefinitions = selectedTools.map((tool, index) => {
        const name = `${tool.pluginId.replace(/[^a-zA-Z0-9_-]/g, '_')}__${tool.toolName.replace(/[^a-zA-Z0-9_-]/g, '_')}`.slice(0, 64) || `tool_${index}`;
        toolMap.set(name, tool);
        const schema = tool.inputSchema && typeof tool.inputSchema === 'object' ? tool.inputSchema as Record<string, unknown> : { type: 'object', properties: {} };
        return { type: 'function' as const, function: { name, description: `[${tool.pluginName}] ${tool.description}`.slice(0, 1200), parameters: schema } };
      });
      const pendingApprovals: Array<{ approvalId: string; plugin: string; tool: string; risk: string; message: string }> = [];
      let finalText = '';
      for (let turn = 0; turn < 6; turn++) {
        const explicitToolRequest = /\b(must|please|explicitly)\b.{0,80}\b(call|use|run|invoke)\b|\b(call|use|run|invoke)\b.{0,80}\b(tool|function)\b/i.test(content) || explicitlyNamedTools.length > 0;
        const assistantTurn = await completeCloudflareWorkersAIChatTurn(history, toolDefinitions, explicitToolRequest && turn === 0 ? 'required' : 'auto');
        history.push(assistantTurn);
        if (!assistantTurn.tool_calls.length) { finalText = assistantTurn.content.trim(); break; }
        for (const call of assistantTurn.tool_calls) {
          const target = toolMap.get(call.function.name);
          if (!target) { history.push({ role: 'tool', tool_call_id: call.id, content: 'Tool unavailable: it is not in the current connected-tool catalog.' }); continue; }
          let args: Record<string, unknown>;
          try {
            const parsed = JSON.parse(call.function.arguments || '{}');
            if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Tool arguments must be a JSON object.');
            args = parsed as Record<string, unknown>;
          } catch (error) {
            history.push({ role: 'tool', tool_call_id: call.id, content: `Invalid tool arguments: ${error instanceof Error ? error.message : 'invalid JSON'}` });
            continue;
          }
          const approval = requestConnectedToolApproval({
            pluginId: target.pluginId, pluginName: target.pluginName, toolName: target.toolName,
            description: target.description, args, reason: 'Cloudflare GLM-4.7-Flash requested this action while handling the owner’s chat task.',
            conversationId: conversation.id, projectId: 'global', inputSchema: target.inputSchema
          });
          if (approval) {
            pendingApprovals.push({
              approvalId: approval.approvalId,
              plugin: target.pluginName,
              tool: target.toolName,
              risk: approval.risk,
              message: approval.message
            });
            history.push({ role: 'tool', tool_call_id: call.id, content: approval.message });
            break;
          }
          try {
            const result = await callProjectMcpTool('global', target.pluginId, target.toolName, args) as { isError?: boolean; content?: Array<{ text?: string }> };
            const output = (result?.content || []).map(item => item.text || '').join('\n').slice(0, 14000) || JSON.stringify(result).slice(0, 14000);
            history.push({ role: 'tool', tool_call_id: call.id, content: result?.isError ? `Tool error: ${output}` : output });
          } catch (error) {
            history.push({ role: 'tool', tool_call_id: call.id, content: `Tool execution failed: ${error instanceof Error ? error.message : 'unknown error'}` });
          }
        }
        if (pendingApprovals.length) break;
      }
      if (!finalText && pendingApprovals.length) finalText = 'This action is waiting for your approval in MycoMind Approvals. No external action has been executed yet.';
      if (!finalText && !pendingApprovals.length) finalText = 'I reached the tool-call limit for this turn. Tell me to continue and I will pick up from the available conversation context.';
      const assistantMessage = saveConversationMessage(conversation.id, 'assistant', finalText, providerStatus().cloudflareWorkersAI.model, 'cloudflare-workers-ai');
      return c.json({ userMessage, assistantMessage, pendingApprovals, conversation: getConversation(conversation.id), contextMessages: history.length });
    }
    const result = await runConversationAgent(conversation.id, content, agentModel, body.mode === 'deep-research', body.provider && body.provider !== 'auto' ? body.provider : undefined);
    const assistantMessage = saveConversationMessage(conversation.id, 'assistant', result.answer, result.provider === 'local-greeting' ? null : agentModel, result.provider);
    return c.json({ userMessage, assistantMessage, conversation: getConversation(conversation.id), contextMessages: existing.length + 1 });
  } catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Agent request failed.' }, 502); }
});

// Chapter polishing uses the installed local Ollama model; it never calls a paid provider.
app.post('/api/ai/book-polish', async (c) => {
  const body = await c.req.json<{ text?: string; sectionTitle?: string; bookTitle?: string }>().catch(() => ({} as { text?: string; sectionTitle?: string; bookTitle?: string }));
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  if (!text || text.length > 60_000) return c.json({ error: 'Send a chapter passage of 1–60,000 characters.' }, 400);
  if (!await isLocalOllamaReady()) return c.json({ error: 'The local Qwen model is not available. Start Ollama and confirm qwen2.5-coder:1.5b is installed.' }, 503);
  try {
    const result = await polishChapterLocally(text, String(body.sectionTitle || 'Untitled section').slice(0, 160), String(body.bookTitle || 'Untitled book').slice(0, 160));
    return c.json(result);
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : 'Local chapter polishing failed.' }, 502);
  }
});

// Text generation uses the existing explicitly connected OpenRouter provider.
app.post('/api/ai/text', async (c) => {
  const body = await c.req.json<{ prompt?: string; model?: string; includeImagePrompt?: boolean; maxTokens?: number }>().catch(() => ({} as { prompt?: string; model?: string; includeImagePrompt?: boolean; maxTokens?: number }));
  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
  if (!prompt || prompt.length > 60000) return c.json({ error: 'Enter a prompt of at most 60,000 characters.' }, 400);
  if (!providerStatus().openrouter.connected) return c.json({ error: 'Connect OpenRouter in Plugins & connections before using Book Studio AI.' }, 503);
  const model = typeof body.model === 'string' ? body.model.trim() : '';
  if (!model) return c.json({ error: 'Choose an OpenRouter chat model before using Book Studio AI.' }, 400);
  try {
    const text = await completeOpenRouterChat(model, [{ role: 'user', content: prompt }]);
    return c.json({ text });
  } catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Book Studio text generation failed.' }, 502); }
});
app.post('/api/ai/illustrate', (c) => c.json({ error: 'Illustration generation is not configured.' }, 503));
app.post('/api/images', (c) => c.json({ error: 'Image storage is not configured. Images remain embedded in the local manuscript.' }, 503));

// Local-only render smoke test. It deliberately uses synthetic test video/audio,
// never consumes provider credits, and is clearly labelled as non-production media.
app.post('/api/soundscape/test-render', async (c) => {
  const fileName = `soundscape-test-${Date.now()}.mp4`;
  const output = resolve(soundscapeOutputRoot, fileName);
  try {
    await mkdir(soundscapeOutputRoot, { recursive: true });
    await execFileAsync('ffmpeg', [
      '-hide_banner', '-loglevel', 'error', '-y',
      '-f', 'lavfi', '-i', 'testsrc2=size=1280x720:rate=24:duration=12',
      '-f', 'lavfi', '-i', 'anoisesrc=color=pink:sample_rate=48000:duration=12',
      '-vf', 'hue=h=70:s=0.65,eq=contrast=1.1:brightness=-0.05',
      '-af', 'lowpass=f=3800,highpass=f=110,volume=0.045',
      '-t', '12', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '30',
      '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', output
    ], { timeout: 120_000, maxBuffer: 2 * 1024 * 1024 });
    return c.json({ ok: true, fileName, durationSeconds: 12, kind: 'synthetic-pipeline-test', paidGeneration: false, message: 'Synthetic test pattern and filtered pink noise. This is not rainforest footage or recorded rain.' }, 201);
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : 'Local FFmpeg test render failed.' }, 500);
  }
});
app.get('/api/soundscape/test-render/:file', async (c) => {
  const fileName = c.req.param('file');
  if (!/^soundscape-test-\d+\.mp4$/.test(fileName)) return c.json({ error: 'Invalid test render name.' }, 400);
  try {
    const filePath = resolve(soundscapeOutputRoot, fileName);
    const bytes = await readFile(filePath);
    return c.body(bytes, 200, { 'Content-Type': 'video/mp4', 'Content-Length': String(bytes.byteLength), 'Cache-Control': 'no-store', 'Content-Disposition': `inline; filename=\"${fileName}\"` });
  } catch { return c.json({ error: 'Test render was not found.' }, 404); }
});

app.get('/api/approvals', (c) => { try { return c.json({ approvals: getApprovals(c.req.query('status') || 'pending') }); } catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not load approvals.' }, 400); } });
app.post('/api/approvals/:id/reject', (c) => { try { return c.json({ approval: rejectApproval(c.req.param('id')) }); } catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not reject approval.' }, 400); } });
app.post('/api/approvals/:id/cancel', (c) => { try { return c.json({ process: cancelApprovedProcess(c.req.param('id')) }, 202); } catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not cancel approved process.' }, 409); } });
app.post('/api/approvals/:id/approve', async (c) => {
  try {
    const approvalId = c.req.param('id');
    const pending = getApprovals('all').find(item => item.id === approvalId);
    const execution = await approveAndExecute(approvalId);
    let conversationMessage = null;
    if (pending?.conversation_id && pending.reason.includes('Cloudflare GLM-4.7-Flash')) {
      const result = execution && typeof execution === 'object' && 'result' in execution ? (execution as { result: unknown }).result : execution;
      const serialized = JSON.stringify(result, null, 2).slice(0, 14000);
      conversationMessage = saveConversationMessage(pending.conversation_id, 'assistant', `APPROVED TOOL RESULT\nTool: ${pending.tool_name}\nResult:\n${serialized}\n\nThe approved action has finished. Review the result above, then tell me to continue if you want me to use it for the next step.`, providerStatus().cloudflareWorkersAI.model, 'cloudflare-workers-ai');
    }
    return c.json({ ...execution, conversationMessage });
  } catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not execute approved tool.' }, 400); }
});
app.get('/api/plugins', (c) => c.json({ plugins: listPlugins() }));
app.post('/api/plugins/github/connect', async (c) => { try { const plugin = registerGitHubPlugin(); const connected = await connectPlugin(plugin.id); return c.json({ ...connected, message: 'GitHub connected using the existing GitHub CLI login.' }); } catch (error) { return c.json({ error: error instanceof Error ? error.message : 'GitHub connection failed.' }, 400); } });
app.post('/api/plugins/google-drive/connect', async (c) => { try { const body = await c.req.json<{ clientId?: string; clientSecret?: string }>(); const auth = startGoogleDriveOAuth(body.clientId || '', body.clientSecret || ''); return c.json(auth); } catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not start Google Drive sign-in.' }, 400); } });
const mycomindWebOrigin = process.env.MYCOMIND_WEB_ORIGIN || 'http://127.0.0.1:5174';
app.get('/', async (c) => {
  const code = c.req.query('code');
  const state = c.req.query('state');
  const providerError = c.req.query('error');
  const returnLink = `<a style="color:#aaa" href="${mycomindWebOrigin}">Return to MycoMind</a>`;
  if (!code && !providerError) return c.text('MycoMind local API');
  if (providerError) return c.html(`<!doctype html><html><body style="background:#080808;color:#eee;font:16px system-ui;padding:40px"><h2>Google Drive sign-in was not completed</h2><p>Return to MycoMind and try connecting again.</p>${returnLink}</body></html>`, 400);
  try {
    await finishGoogleDriveOAuth(code || '', state || '');
    registerGoogleDrivePlugin();
    const connected = await connectPlugin('google-drive');
    return c.html(`<!doctype html><html><body style="background:#080808;color:#eee;font:16px system-ui;padding:40px"><h2>Google Drive connected</h2><p>MycoMind discovered ${connected.tools.length} Drive tools. You can return to MycoMind.</p>${returnLink}<script>setTimeout(()=>location.href='${mycomindWebOrigin}',1800)</script></body></html>`);
  } catch (error) {
    const message = error instanceof Error ? error.message.replace(/[<>]/g, '') : 'Google Drive connection failed.';
    return c.html(`<!doctype html><html><body style="background:#080808;color:#eee;font:16px system-ui;padding:40px"><h2>Google Drive connection failed</h2><p>${message}</p>${returnLink}</body></html>`, 400);
  }
});
app.post('/api/plugins', async (c) => { try { const plugin = savePlugin(await c.req.json()); return c.json({ plugin }, 201); } catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not save plugin.' }, 400); } });
app.post('/api/plugins/:id/connect', async (c) => { try { return c.json(await connectPlugin(c.req.param('id'))); } catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Plugin connection failed.' }, 400); } });
app.post('/api/plugins/:id/disconnect', async (c) => c.json(await disconnectPlugin(c.req.param('id'))));
app.get('/api/plugins/:id/tools', async (c) => { try { return c.json({ tools: await getPluginTools(c.req.param('id')) }); } catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not list plugin tools.' }, 400); } });
app.post('/api/plugins/:id/tools/:tool/call', async (c) => {
  try {
    const body = await c.req.json<{ projectId?: string; arguments?: Record<string, unknown>; reason?: string }>().catch(() => ({} as { projectId?: string; arguments?: Record<string, unknown>; reason?: string }));
    const projectId = String(body.projectId || 'global').trim();
    if (projectId !== 'global') {
      const [project] = await db.select({ id: schema.projects.id }).from(schema.projects).where(eq(schema.projects.id, projectId)).limit(1);
      if (!project) return c.json({ error: 'Project not found.' }, 400);
    }
    const serverId = c.req.param('id');
    const toolName = c.req.param('tool');
    const toolSpec = (await getPluginTools(serverId)).find(tool => tool.name === toolName);
    if (!toolSpec) return c.json({ error: 'The connected plugin no longer exposes this tool.' }, 404);
    const pluginName = listPlugins().find(plugin => plugin.id === serverId)?.name || serverId;
    try {
      const approval = requestConnectedToolApproval({ pluginId: serverId, pluginName, toolName, description: toolSpec.description, args: body.arguments || {}, reason: body.reason, projectId, inputSchema: toolSpec.inputSchema });
      if (approval) return c.json({ approval }, 202);
      return c.json({ result: await callProjectMcpTool(projectId, serverId, toolName, body.arguments || {}) });
    } catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Tool request was rejected by execution safeguards.' }, 400); }
  } catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Plugin tool call failed.' }, 400); }
});
app.delete('/api/plugins/:id', async (c) => { if (c.req.param('id') === 'google-drive') await removeBuiltInGoogleDrive(); else await removePlugin(c.req.param('id')); return c.json({ ok: true }); });
app.get('/api/projects/:id/mcp-access', async (c) => {
  const projectId = c.req.param('id');
  const [project] = await db.select({ id: schema.projects.id }).from(schema.projects).where(eq(schema.projects.id, projectId)).limit(1);
  if (!project) return c.json({ error: 'Project not found.' }, 404);
  try { return c.json(await getProjectMcpAccess(projectId)); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not load project MCP access.' }, 400); }
});
app.get('/api/projects/:id/mcp-invocations', async (c) => {
  const projectId = c.req.param('id');
  const [project] = await db.select({ id: schema.projects.id }).from(schema.projects).where(eq(schema.projects.id, projectId)).limit(1);
  if (!project) return c.json({ error: 'Project not found.' }, 404);
  const invocations = sqlite.prepare('SELECT id, server_id, tool_name, status, duration_ms, error_code, created_at FROM project_mcp_invocations WHERE project_id = ? ORDER BY created_at DESC LIMIT 50').all(projectId);
  return c.json({ invocations });
});
// Read-only research library scoped to the selected project.
app.get('/api/projects/:id/research', async c => {
  const id = c.req.param('id');
  const [project] = await db.select({ id: schema.projects.id }).from(schema.projects).where(eq(schema.projects.id, id)).limit(1);
  if (!project) return c.json({ error: 'Project not found.' }, 404);
  return c.json({ reports: listResearchReports({ kind: 'project', id }, c.req.query('q') || '') });
});
app.get('/api/projects/:id/research/:reportId', async c => {
  const id = c.req.param('id');
  const [project] = await db.select({ id: schema.projects.id }).from(schema.projects).where(eq(schema.projects.id, id)).limit(1);
  if (!project) return c.json({ error: 'Project not found.' }, 404);
  const report = getResearchReport({ kind: 'project', id }, c.req.param('reportId'));
  return report ? c.json({ report }) : c.json({ error: 'Research report not found.' }, 404);
});
app.get('/api/projects', async (c) => c.json({ projects: await db.select().from(schema.projects).orderBy(desc(schema.projects.updatedAt)) }));

app.get('/api/projects/:id/development/coordination', (c) => {
  try { return c.json(developmentCoordinator.getSnapshot(c.req.param('id'))); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not load coordination state.' }, 404); }
});
app.post('/api/projects/:id/development/sessions', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  try {
    const session = developmentCoordinator.registerSession({
      projectId: c.req.param('id'), workerLabel: body.workerLabel, conversationRef: body.conversationRef,
      branch: body.branch, worktreePath: body.worktreePath, metadata: body.metadata
    });
    return c.json({ session }, 201);
  } catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not register development session.' }, 400); }
});
app.post('/api/projects/:id/development/sessions/:sessionId/heartbeat', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  try { return c.json(developmentCoordinator.heartbeat(c.req.param('id'), c.req.param('sessionId'), body.leaseTtlSeconds)); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not update session heartbeat.' }, 409); }
});
app.patch('/api/projects/:id/development/sessions/:sessionId', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  try { return c.json({ session: developmentCoordinator.updateSession(c.req.param('id'), c.req.param('sessionId'), body.status) }); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not update development session.' }, 400); }
});
app.post('/api/projects/:id/development/tasks', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  try {
    const task = developmentCoordinator.createTask({
      projectId: c.req.param('id'), title: body.title, description: body.description,
      priority: body.priority, acceptanceCriteria: body.acceptanceCriteria, assignedSessionId: body.assignedSessionId
    });
    return c.json({ task }, 201);
  } catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not create development task.' }, 400); }
});
app.post('/api/projects/:id/development/tasks/:taskId/claim', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  try { return c.json({ task: developmentCoordinator.claimTask(c.req.param('id'), c.req.param('taskId'), body.sessionId) }); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not claim development task.' }, 409); }
});
app.patch('/api/projects/:id/development/tasks/:taskId', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  try {
    const task = developmentCoordinator.updateTask(c.req.param('id'), c.req.param('taskId'), body.sessionId, {
      status: body.status, description: body.description, evidence: body.evidence
    });
    return c.json({ task });
  } catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not update development task.' }, 409); }
});
app.get('/api/projects/:id/development/tasks/:taskId/packet', (c) => {
  try { return c.json({ packet: developmentCoordinator.getTaskPacket(c.req.param('id'), c.req.param('taskId'), String(c.req.query('sessionId') || '')) }); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not load task packet.' }, 404); }
});
app.post('/api/projects/:id/development/leases', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  try {
    const lease = developmentCoordinator.acquireLease({
      projectId: c.req.param('id'), sessionId: body.sessionId, path: body.path,
      purpose: body.purpose, ttlSeconds: body.ttlSeconds
    });
    return c.json({ lease }, 201);
  } catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not acquire file lease.' }, 409); }
});
app.delete('/api/projects/:id/development/leases/:leaseId', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  try {
    const released = developmentCoordinator.releaseLease(c.req.param('id'), body.sessionId, c.req.param('leaseId'));
    return released ? c.json({ ok: true }) : c.json({ error: 'Lease not found or not owned by this session.' }, 404);
  } catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not release file lease.' }, 409); }
});

app.post('/api/projects/:id/runs', async (c) => {
  const projectId = c.req.param('id');
  const body: { prompt?: string; mode?: string; model?: string } = await c.req.json<{ prompt?: string; mode?: string; model?: string }>().catch(() => ({}));
  const prompt = String(body.prompt || '').trim().slice(0, 6000);
  const mode = (body.mode || 'codex') as RunMode;
  if (!prompt) return c.json({ error: 'Enter a build request.' }, 400);
  if (mode !== 'codex' && mode !== 'fake') return c.json({ error: 'Unknown agent mode.' }, 400);
  const model = String(body.model || 'gpt-6-luna').trim();
  const allowedModels = new Set(['gpt-6-luna', 'gpt-5.6-luna']);
  if (!allowedModels.has(model)) return c.json({ error: 'Choose a model from the locally supported Codex catalog.' }, 400);
  const [project] = await db.select().from(schema.projects).where(eq(schema.projects.id, projectId)).limit(1);
  if (!project) return c.json({ error: 'Project not found.' }, 404);
  const projectPath = resolve(project.path);
  if (!projectPath.startsWith(projectsRoot + sep) || !await exists(projectPath)) return c.json({ error: 'Project path is outside the local workspace.' }, 400);
  const runId = startRun({ id: project.id, path: projectPath, agent_runtime: project.agentRuntime, agent_thread_id: project.agentThreadId }, prompt, mode, model || undefined);
  return c.json({ run: getRun(runId) }, 202);
});

app.get('/api/runs/:id', (c) => {
  const run = getRun(c.req.param('id'));
  return run ? c.json({ run }) : c.json({ error: 'Run not found.' }, 404);
});

app.post('/api/runs/:id/cancel', (c) => {
  const id = c.req.param('id');
  const run = getRun(id);
  if (!run) return c.json({ error: 'Run not found.' }, 404);
  if (!cancelRun(id)) return c.json({ error: 'Run is no longer active.' }, 409);
  return c.json({ ok: true, status: 'cancelling' }, 202);
});

app.get('/api/runs/:id/events', (c) => {
  const id = c.req.param('id');
  if (!getRun(id)) return c.json({ error: 'Run not found.' }, 404);
  return streamSSE(c, async (stream) => {
    let aborted = false;
    let lastSeq = resolveSseCursor(c.req.query('after'), c.req.header('last-event-id'));
    stream.onAbort(() => { aborted = true; });
    while (!aborted) {
      const events = getRunEvents(id, lastSeq);
      for (const event of events) {
        await stream.writeSSE({ id: String(event.seq), event: event.kind, data: event.payload_json });
        lastSeq = event.seq;
      }
      const run = getRun(id);
      if (!run || ['unverified', 'verified', 'failed', 'cancelled'].includes(run.status)) break;
      await stream.sleep(250);
    }
  });
});

app.post('/api/projects', async (c) => {
  const body: { name?: string } = await c.req.json<{ name?: string }>().catch(() => ({ name: '' }));
  const name = String(body.name || '').trim().slice(0, 80);
  const slug = slugify(name);
  if (!name || !slug) return c.json({ error: 'Enter a project name.' }, 400);
  await mkdir(projectsRoot, { recursive: true });
  const target = resolve(projectsRoot, slug);
  if (!target.startsWith(projectsRoot + sep) || await exists(target)) return c.json({ error: 'A project with that name already exists.' }, 409);
  if (!await exists(templateRoot)) return c.json({ error: 'The local project template is missing.' }, 500);
  try {
    await cp(templateRoot, target, {
      recursive: true,
      filter: (source) => {
        const rel = relative(templateRoot, source);
        const parts = rel.split(sep).filter(Boolean);
        return !parts.some(part => ['node_modules', 'dist', '.git', '.cache', 'coverage'].includes(part))
          && !/\.tsbuildinfo$/.test(source);
      }
    });
    const git = simpleGit(target);
    await git.init();
    await git.addConfig('user.name', 'MycoMind');
    await git.addConfig('user.email', 'mycomind@localhost');
    await git.add('.');
    await git.commit('mycomind: initial project');
    const now = new Date().toISOString();
    const project = { id: randomUUID(), slug, name, path: target, template: 'react-vite-tailwind', agentRuntime: 'antigravity', agentThreadId: null, previewPort: null, createdAt: now, updatedAt: now };
    await db.insert(schema.projects).values(project);
    return c.json({ project }, 201);
  } catch (error) {
    await import('node:fs/promises').then(({ rm }) => rm(target, { recursive: true, force: true }));
    return c.json({ error: error instanceof Error ? error.message : 'Project creation failed.' }, 500);
  }
});

app.post('/api/projects/import', async (c) => {
  const body: { path?: string; name?: string } = await c.req.json<{ path?: string; name?: string }>().catch(() => ({}));
  const sourceInput = String(body.path || '').trim();
  if (!sourceInput) return c.json({ error: 'Enter the full folder path of the project on this Mac.' }, 400);
  let source: string;
  try { source = await realpath(resolve(sourceInput.replace(/^~(?=\/|$)/, process.env.HOME || ''))); }
  catch { return c.json({ error: 'That folder could not be found or accessed.' }, 400); }
  const sourceInfo = await lstat(source);
  if (!sourceInfo.isDirectory()) return c.json({ error: 'Choose a project folder, not an individual file.' }, 400);
  if (source === projectsRoot || source.startsWith(projectsRoot + sep)) return c.json({ error: 'This folder is already inside the MycoMind workspace. Select it from Projects instead.' }, 409);
  const name = String(body.name || basename(source)).trim().slice(0, 80) || basename(source);
  const slug = slugify(name);
  if (!slug) return c.json({ error: 'The project name must contain letters or numbers.' }, 400);
  await mkdir(projectsRoot, { recursive: true });
  const target = resolve(projectsRoot, slug);
  if (!target.startsWith(projectsRoot + sep) || await exists(target)) return c.json({ error: 'A project with that name already exists in MycoMind.' }, 409);
  try {
    await cp(source, target, { recursive: true, dereference: false, filter: (entry) => {
      const relative = entry.slice(source.length).split(sep).filter(Boolean);
      return !relative.some(part => ignoredImportParts.has(part) || part === '.DS_Store');
    }});
    const git = simpleGit(target);
    if (!await git.checkIsRepo()) {
      await git.init();
      await git.addConfig('user.name', 'MycoMind');
      await git.addConfig('user.email', 'mycomind@localhost');
      await git.add('.');
      await git.commit('mycomind: imported project snapshot');
    } else {
      if (!(await git.getConfig('user.name')).value) await git.addConfig('user.name', 'MycoMind');
      if (!(await git.getConfig('user.email')).value) await git.addConfig('user.email', 'mycomind@localhost');
    }
    const now = new Date().toISOString();
    const project = { id: randomUUID(), slug, name, path: target, template: 'imported', agentRuntime: 'antigravity', agentThreadId: null, previewPort: null, createdAt: now, updatedAt: now };
    await db.insert(schema.projects).values(project);
    return c.json({ project, imported: true, gitHistoryPreserved: await git.checkIsRepo() }, 201);
  } catch (error) {
    await import('node:fs/promises').then(({ rm }) => rm(target, { recursive: true, force: true }));
    return c.json({ error: error instanceof Error ? error.message : 'Project import failed.' }, 500);
  }
});

app.post('/api/projects/import-github', async (c) => {
  const body = await c.req.json<{ repository?: string; name?: string }>().catch(() => ({} as { repository?: string; name?: string }));
  const repositoryInput = String(body.repository || '').trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9_.-]*\/[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(repositoryInput)) {
    return c.json({ error: 'Enter a GitHub repository as owner/repository.' }, 400);
  }

  let repository: string;
  let repositoryUrl = '';
  let defaultBranch = '';
  try {
    const { stdout } = await execFileAsync('gh', [
      'repo', 'view', repositoryInput,
      '--json', 'nameWithOwner,url,defaultBranchRef'
    ], { timeout: 30000, maxBuffer: 1024 * 1024 });
    const metadata = JSON.parse(stdout) as {
      nameWithOwner?: string;
      url?: string;
      defaultBranchRef?: { name?: string } | null;
    };
    repository = String(metadata.nameWithOwner || '');
    repositoryUrl = String(metadata.url || '');
    defaultBranch = String(metadata.defaultBranchRef?.name || '');
    if (!/^[A-Za-z0-9][A-Za-z0-9_.-]*\/[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(repository)) {
      return c.json({ error: 'GitHub did not return a valid repository identity.' }, 502);
    }
  } catch {
    return c.json({ error: 'GitHub could not access that repository. Check the owner/repository name and the authenticated GitHub CLI account.' }, 400);
  }

  const defaultName = repository.split('/')[1];
  const name = String(body.name || defaultName).trim().slice(0, 80) || defaultName;
  const slug = slugify(name);
  if (!slug) return c.json({ error: 'The project name must contain letters or numbers.' }, 400);

  await mkdir(projectsRoot, { recursive: true });
  const target = resolve(projectsRoot, slug);
  if (!target.startsWith(projectsRoot + sep) || await exists(target)) {
    return c.json({ error: 'A project with that name already exists in MycoMind.' }, 409);
  }

  try {
    await execFileAsync('gh', ['repo', 'clone', repository, target], {
      cwd: projectsRoot,
      timeout: 180000,
      maxBuffer: 4 * 1024 * 1024,
    });

    const projectRoot = await realpath(projectsRoot);
    const clonedRoot = await realpath(target);
    if (clonedRoot === projectRoot || !clonedRoot.startsWith(projectRoot + sep)) {
      throw new Error('The cloned repository did not resolve inside the MycoMind workspace.');
    }

    const git = simpleGit(clonedRoot);
    if (!await git.checkIsRepo()) throw new Error('The GitHub clone completed without a valid Git repository.');
    const remotes = await git.getRemotes(true);
    const origin = remotes.find(remote => remote.name === 'origin');
    const originUrl = origin?.refs.fetch || '';
    const normalizedOrigin = originUrl
      .replace(/^https:\/\/github\.com\//i, '')
      .replace(/^git@github\.com:/i, '')
      .replace(/\.git$/i, '')
      .replace(/\/$/, '')
      .toLowerCase();
    if (normalizedOrigin !== repository.toLowerCase()) {
      throw new Error('The cloned repository origin did not match the requested GitHub repository.');
    }

    if (!(await git.getConfig('user.name')).value) await git.addConfig('user.name', 'MycoMind');
    if (!(await git.getConfig('user.email')).value) await git.addConfig('user.email', 'mycomind@localhost');

    const now = new Date().toISOString();
    const project = {
      id: randomUUID(), slug, name, path: clonedRoot, template: 'imported',
      agentRuntime: 'antigravity', agentThreadId: null, previewPort: null,
      createdAt: now, updatedAt: now
    };
    await db.insert(schema.projects).values(project);
    return c.json({
      project,
      imported: true,
      sourceRepository: repository,
      repositoryUrl,
      defaultBranch,
      gitHistoryPreserved: true
    }, 201);
  } catch (error) {
    await import('node:fs/promises').then(({ rm }) => rm(target, { recursive: true, force: true })).catch(() => {});
    const message = error instanceof Error ? error.message : 'GitHub repository import failed.';
    return c.json({ error: message.includes('GitHub') ? message : 'GitHub repository clone failed. Check your network connection and repository permissions.' }, 400);
  }
});

app.get('/api/projects/:id/files', async (c) => {
  const [project] = await db.select().from(schema.projects).where(eq(schema.projects.id, c.req.param('id'))).limit(1);
  if (!project) return c.json({ error: 'Project not found.' }, 404);
  try { return c.json({ files: await listProjectFiles(project.path) }); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not list project files.' }, 400); }
});
app.get('/api/projects/:id/file', async (c) => {
  const [project] = await db.select().from(schema.projects).where(eq(schema.projects.id, c.req.param('id'))).limit(1);
  if (!project) return c.json({ error: 'Project not found.' }, 404);
  try {
    const { target } = safeProjectFile(project.path, c.req.query('path') || '');
    const info = await lstat(target);
    if (!info.isFile() || info.isSymbolicLink() || info.size > 1024 * 1024) return c.json({ error: 'Choose a text file smaller than 1 MB.' }, 400);
    const actual = await realpath(target);
    if (!actual.startsWith(await realpath(project.path) + sep)) return c.json({ error: 'File path resolves outside this project.' }, 400);
    const content = await readFile(target, 'utf8');
    if (content.includes('\0')) return c.json({ error: 'Binary files cannot be opened in the text editor.' }, 415);
    return c.json({ path: c.req.query('path'), content });
  } catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not open this file.' }, 400); }
});
app.post('/api/projects/:id/file', async (c) => {
  const [project] = await db.select().from(schema.projects).where(eq(schema.projects.id, c.req.param('id'))).limit(1);
  if (!project) return c.json({ error: 'Project not found.' }, 404);
  const body: { path?: string } = await c.req.json<{ path?: string }>().catch(() => ({}));
  try {
    const { target } = safeProjectFile(project.path, String(body.path || ''));
    const parent = await realpath(resolve(target, '..'));
    const projectRoot = await realpath(project.path);
    if (parent !== projectRoot && !parent.startsWith(projectRoot + sep)) return c.json({ error: 'New file must be inside this project.' }, 400);
    if (await exists(target)) return c.json({ error: 'A file already exists at that path.' }, 409);
    await writeFile(target, '', { flag: 'wx' });
    return c.json({ ok: true, created: body.path }, 201);
  } catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not create file.' }, 400); }
});
app.delete('/api/projects/:id/file', async (c) => {
  const [project] = await db.select().from(schema.projects).where(eq(schema.projects.id, c.req.param('id'))).limit(1);
  if (!project) return c.json({ error: 'Project not found.' }, 404);
  try {
    const { target } = safeProjectFile(project.path, c.req.query('path') || '');
    const info = await lstat(target);
    if (!info.isFile() || info.isSymbolicLink()) return c.json({ error: 'Only regular files can be deleted.' }, 400);
    const actual = await realpath(target);
    if (!actual.startsWith(await realpath(project.path) + sep)) return c.json({ error: 'File path resolves outside this project.' }, 400);
    await import('node:fs/promises').then(({ rm }) => rm(target));
    return c.json({ ok: true, deleted: c.req.query('path') });
  } catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not delete file.' }, 400); }
});

app.put('/api/projects/:id/file', async (c) => {
  const [project] = await db.select().from(schema.projects).where(eq(schema.projects.id, c.req.param('id'))).limit(1);
  if (!project) return c.json({ error: 'Project not found.' }, 404);
  const body: { path?: string; content?: string } = await c.req.json<{ path?: string; content?: string }>().catch(() => ({}));
  if (typeof body.content !== 'string' || body.content.length > 1024 * 1024) return c.json({ error: 'File content must be text smaller than 1 MB.' }, 400);
  try {
    const { target } = safeProjectFile(project.path, String(body.path || ''));
    const info = await lstat(target);
    if (!info.isFile() || info.isSymbolicLink()) return c.json({ error: 'Only existing regular files can be edited.' }, 400);
    const actualParent = await realpath(resolve(target, '..'));
    const projectRoot = await realpath(project.path);
    if (actualParent !== projectRoot && !actualParent.startsWith(projectRoot + sep)) return c.json({ error: 'File path resolves outside this project.' }, 400);
    await writeFile(target, body.content, 'utf8');
    return c.json({ ok: true, saved: body.path });
  } catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Could not save this file.' }, 400); }
});

import { getPreview, listPreviews, startPreview, stopPreview } from './preview-manager';


app.get('/api/projects/:id/checkpoints', async (c) => {
  const [project] = await db.select().from(schema.projects).where(eq(schema.projects.id, c.req.param('id'))).limit(1);
  if (!project) return c.json({ error: 'Project not found.' }, 404);
  const latest = sqlite.prepare("SELECT * FROM runs WHERE project_id = ? AND mode = 'codex' AND pre_ref IS NOT NULL ORDER BY started_at DESC LIMIT 1").get(project.id) as { id: string; pre_ref: string; post_ref: string | null; status: string } | undefined;
  if (!latest?.post_ref) return c.json({ checkpoint: null });
  const git = simpleGit(project.path);
  const raw = await git.raw(['diff', '--name-status', latest.pre_ref, latest.post_ref]);
  const changes = raw.split('\n').filter(Boolean).map(line => { const [status, ...parts] = line.split('\t'); return { status, path: parts.join(' → ') }; });
  const current = (await git.revparse(['HEAD'])).trim();
  const clean = (await git.status()).isClean();
  return c.json({ checkpoint: { runId: latest.id, preRef: latest.pre_ref, postRef: latest.post_ref, status: latest.status, changes, rollbackAvailable: latest.pre_ref !== latest.post_ref && current === latest.post_ref && clean, currentMatches: current === latest.post_ref, clean } });
});

app.post('/api/projects/:id/checkpoints/:runId/rollback', async (c) => {
  const [project] = await db.select().from(schema.projects).where(eq(schema.projects.id, c.req.param('id'))).limit(1);
  if (!project) return c.json({ error: 'Project not found.' }, 404);
  const run = sqlite.prepare("SELECT pre_ref, post_ref FROM runs WHERE id = ? AND project_id = ? AND mode = 'codex'").get(c.req.param('runId'), project.id) as { pre_ref: string | null; post_ref: string | null } | undefined;
  if (!run?.pre_ref || !run.post_ref) return c.json({ error: 'No complete Git checkpoint exists for this run.' }, 404);
  try {
    await rollbackRun(project.path, run.pre_ref, run.post_ref);
    return c.json({ ok: true, message: 'Project restored to its pre-run Git checkpoint.' });
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : 'Rollback was not completed.' }, 409);
  }
});

app.get('/api/previews', (c) => c.json({ previews: listPreviews() }));
app.get('/api/projects/:id/preview', async (c) => {
  const [project] = await db.select().from(schema.projects).where(eq(schema.projects.id, c.req.param('id'))).limit(1);
  if (!project) return c.json({ error: 'Project not found.' }, 404);
  return c.json({ preview: getPreview(project.id) });
});
app.post('/api/projects/:id/preview', async (c) => {
  const [project] = await db.select().from(schema.projects).where(eq(schema.projects.id, c.req.param('id'))).limit(1);
  if (!project) return c.json({ error: 'Project not found.' }, 404);
  try {
    const preview = await startPreview({ id: project.id, path: project.path }, projectsRoot);
    return c.json({ preview }, 202);
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : 'Preview could not start.' }, 400);
  }
});
app.delete('/api/projects/:id/preview', async (c) => {
  const [project] = await db.select().from(schema.projects).where(eq(schema.projects.id, c.req.param('id'))).limit(1);
  if (!project) return c.json({ error: 'Project not found.' }, 404);
  return c.json({ preview: stopPreview(project.id) });
});
app.get('/api/projects/:id/preview/events', async (c) => {
  const id = c.req.param('id');
  const [project] = await db.select().from(schema.projects).where(eq(schema.projects.id, id)).limit(1);
  if (!project) return c.json({ error: 'Project not found.' }, 404);
  return streamSSE(c, async (stream) => {
    let aborted = false;
    let lastSignature = '';
    stream.onAbort(() => { aborted = true; });
    while (!aborted) {
      const preview = getPreview(id);
      const signature = JSON.stringify({ status: preview.status, port: preview.port, url: preview.url, error: preview.error, logs: preview.logs });
      if (signature !== lastSignature) {
        await stream.writeSSE({ event: 'preview.update', data: JSON.stringify(preview) });
        lastSignature = signature;
      }
      if (['failed', 'stopped'].includes(preview.status)) break;
      await stream.sleep(300);
    }
  });
});

import { getLatestVerification, verifyProject } from './verification-manager';
app.get('/api/projects/:id/verification', (c) => c.json({ verification: getLatestVerification(c.req.param('id')) }));
app.post('/api/projects/:id/verification', async (c) => {
  const [project] = await db.select().from(schema.projects).where(eq(schema.projects.id, c.req.param('id'))).limit(1);
  if (!project) return c.json({ error: 'Project not found.' }, 404);
  try {
    const verification = await verifyProject({ id: project.id, path: project.path }, projectsRoot);
    return c.json({ verification }, verification.status === 'verified' ? 200 : 422);
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : 'Verification failed.' }, 400);
  }
});
