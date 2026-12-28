import { createHash, randomUUID } from 'node:crypto';
import { realpath, stat } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { open } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { extname, isAbsolute, relative, resolve, sep } from 'node:path';
import { sqlite } from './db';
import { listAgentProfiles, type AgentProfile } from './agents/agent-config';
import type { WorkspaceMissionTask } from './workspace-mission-orchestrator';

export type MissionSpecialistAssignment = {
  agentId: string;
  name: string;
  role: string;
  systemPrompt: string;
  skills: string[];
  engines: string[];
  preferredProvider: AgentProfile['preferredProvider'] | 'auto';
  model: string | null;
  reasoningEffort: 'low' | 'medium' | 'high';
  timeoutMs: number;
  maxConcurrentAgents: number;
  maxSpecialists: number;
  toolPolicy: AgentProfile['toolPolicy'] | null;
  source: 'registered-agent-profile' | 'native-roster';
};

export type MissionArtifact = {
  id: string;
  missionId: string;
  taskId: string;
  producingAgentId: string;
  workspaceId: string;
  path: string;
  type: string;
  sizeBytes: number;
  sha256: string;
  createdAt: string;
  verificationStatus: 'verified' | 'missing' | 'invalid';
  consumers: string[];
};

function hashFile(path: string): Promise<string> {
  return new Promise((resolveHash, reject) => {
    const hash = createHash('sha256');
    const stream = createReadStream(path);
    stream.on('data', chunk => hash.update(chunk));
    stream.on('error', reject);
    stream.on('end', () => resolveHash(hash.digest('hex')));
  });
}

sqlite.exec(`
CREATE TABLE IF NOT EXISTS workspace_mission_task_executions (
 id TEXT PRIMARY KEY, mission_id TEXT NOT NULL, task_id TEXT NOT NULL, attempt INTEGER NOT NULL,
 agent_id TEXT NOT NULL, agent_name TEXT NOT NULL, agent_role TEXT NOT NULL,
 provider TEXT NOT NULL, status TEXT NOT NULL, execution_mode TEXT NOT NULL DEFAULT 'pending',
 session_id TEXT, started_at TEXT NOT NULL, heartbeat_at TEXT NOT NULL, finished_at TEXT,
 tool_calls INTEGER NOT NULL DEFAULT 0, files_changed INTEGER NOT NULL DEFAULT 0, error TEXT,
 UNIQUE(task_id, attempt)
);
CREATE INDEX IF NOT EXISTS idx_workspace_mission_execution_task ON workspace_mission_task_executions(task_id, attempt DESC);
CREATE TABLE IF NOT EXISTS workspace_mission_task_sessions (
 task_id TEXT NOT NULL, provider TEXT NOT NULL, session_id TEXT NOT NULL, updated_at TEXT NOT NULL,
 PRIMARY KEY(task_id, provider)
);
CREATE TABLE IF NOT EXISTS workspace_mission_artifacts (
 id TEXT PRIMARY KEY, mission_id TEXT NOT NULL, task_id TEXT NOT NULL, producing_agent_id TEXT NOT NULL,
 workspace_id TEXT NOT NULL, path TEXT NOT NULL, type TEXT NOT NULL, size_bytes INTEGER NOT NULL,
 sha256 TEXT NOT NULL, created_at TEXT NOT NULL, verification_status TEXT NOT NULL,
 consumers_json TEXT NOT NULL DEFAULT '[]', UNIQUE(mission_id, task_id, path)
);
CREATE INDEX IF NOT EXISTS idx_workspace_mission_artifacts_mission ON workspace_mission_artifacts(mission_id, created_at);
`);

const execFileAsync = promisify(execFile);

const ROLE_BY_WORKSPACE: Record<string, { role: string; name: string; prompt: string }> = {
  'web-research': {
    role: 'mycomind_researcher', name: 'Researcher',
    prompt: 'Use the native mycomind_researcher specialist. Verify version-specific facts against authoritative sources, inspect primary documents, preserve source URLs and dates, seek counter-evidence, and report uncertainty. Do not edit project files.'
  },
  development: {
    role: 'mycomind_developer', name: 'Developer',
    prompt: 'Use the native mycomind_developer specialist as the single writer for this implementation stage. Inspect before editing, reuse existing architecture, preserve unrelated work, add focused tests, and do not deploy, publish, push, or commit.'
  },
  browser: {
    role: 'mycomind_qa_reviewer', name: 'QA Reviewer',
    prompt: 'Use the native mycomind_qa_reviewer specialist. Independently test the actual running application and acceptance criteria. Do not edit implementation files. Report only observed behavior and checks actually run.'
  },
  'live-preview': {
    role: 'mycomind_qa_reviewer', name: 'QA Reviewer',
    prompt: 'Use the native mycomind_qa_reviewer specialist. Independently inspect the actual preview URL, rendered page, navigation and runtime state. Do not infer that a preview works from a successful build.'
  },
  marketing: {
    role: 'mycomind_content_strategist', name: 'Content Strategist',
    prompt: 'Use the native mycomind_content_strategist specialist to prepare evidence-grounded positioning, audience, messaging and draft marketing assets. Do not publish, send outreach or spend money.'
  }
};

function registeredBookSpecialist(task: Pick<WorkspaceMissionTask, 'title' | 'objective'>): AgentProfile | undefined {
  const profiles = listAgentProfiles();
  const text = (task.title + ' ' + task.objective).toLowerCase();
  const preferred = /quality|assurance|preflight|production|export|format/.test(text)
    ? ['book-production-specialist', 'publishing-portfolio-manager']
    : /research|fact|source|citation/.test(text)
      ? ['book-research-auditor', 'publishing-portfolio-manager']
      : /copy|proof|grammar|edit|manuscript/.test(text)
        ? ['book-copy-editor', 'book-developmental-editor', 'publishing-portfolio-manager']
        : ['publishing-portfolio-manager', 'book-developmental-editor'];
  for (const id of preferred) {
    const profile = profiles.find(item => item.id === id && item.enabled);
    if (profile) return profile;
  }
  return undefined;
}

/** Resolve only to a real enabled profile or a role in the installed native Codex roster. */
export function resolveMissionSpecialist(task: Pick<WorkspaceMissionTask, 'workspaceId' | 'title' | 'objective'>): MissionSpecialistAssignment | null {
  if (task.workspaceId === 'book-studio') {
    const profile = registeredBookSpecialist(task);
    if (!profile) return null;
    return {
      agentId: profile.id, name: profile.name, role: profile.role, systemPrompt: profile.systemPrompt,
      skills: profile.skills, engines: profile.engines, preferredProvider: profile.preferredProvider,
      model: profile.defaultModel, reasoningEffort: profile.reasoningEffort, timeoutMs: profile.timeoutMs,
      maxConcurrentAgents: profile.maxConcurrentAgents, maxSpecialists: profile.maxSpecialists,
      toolPolicy: profile.toolPolicy, source: 'registered-agent-profile'
    };
  }
  const native = ROLE_BY_WORKSPACE[task.workspaceId];
  if (!native) return null;
  return {
    agentId: native.role, name: native.name, role: native.role, systemPrompt: native.prompt,
    skills: [], engines: [], preferredProvider: 'auto', model: null,
    reasoningEffort: task.workspaceId === 'development' ? 'medium' : 'high',
    timeoutMs: 15 * 60_000, maxConcurrentAgents: 1, maxSpecialists: 0,
    toolPolicy: null, source: 'native-roster'
  };
}

export function getMissionTaskSession(taskId: string, provider: string): string | null {
  const row = sqlite.prepare('SELECT session_id FROM workspace_mission_task_sessions WHERE task_id=? AND provider=?').get(taskId, provider) as { session_id: string } | undefined;
  return row?.session_id || null;
}
export function saveMissionTaskSession(taskId: string, provider: string, sessionId: string): void {
  sqlite.prepare('INSERT INTO workspace_mission_task_sessions (task_id,provider,session_id,updated_at) VALUES (?,?,?,?) ON CONFLICT(task_id,provider) DO UPDATE SET session_id=excluded.session_id,updated_at=excluded.updated_at')
    .run(taskId, provider, sessionId, new Date().toISOString());
}
export function startMissionTaskExecution(input: {
  missionId: string; taskId: string; attempt: number; assignment: MissionSpecialistAssignment; provider: string;
}): string {
  const id = randomUUID();
  const now = new Date().toISOString();
  sqlite.prepare(`INSERT INTO workspace_mission_task_executions
    (id,mission_id,task_id,attempt,agent_id,agent_name,agent_role,provider,status,execution_mode,started_at,heartbeat_at)
    VALUES (?,?,?,?,?,?,?,?,'running','native-specialist-pending',?,?)`)
    .run(id, input.missionId, input.taskId, input.attempt, input.assignment.agentId, input.assignment.name, input.assignment.role, input.provider, now, now);
  return id;
}
export function heartbeatMissionTaskExecution(executionId: string, event?: { kind: string; payload: Record<string, any> }): void {
  const tool = event?.kind === 'command' && ['started', 'in_progress'].includes(String(event.payload.status || ''));
  const files = event?.kind === 'file_change' && Array.isArray(event.payload.changes) ? event.payload.changes.length : 0;
  sqlite.prepare('UPDATE workspace_mission_task_executions SET heartbeat_at=?,tool_calls=tool_calls+?,files_changed=files_changed+? WHERE id=? AND status=\'running\'')
    .run(new Date().toISOString(), tool ? 1 : 0, files, executionId);
}
export function finishMissionTaskExecution(input: {
  executionId: string; status: 'completed' | 'failed' | 'interrupted'; executionMode: 'native-specialist' | 'coordinator-fallback' | 'failed' | 'interrupted';
  provider: string; sessionId?: string | null; error?: string | null;
}): void {
  sqlite.prepare(`UPDATE workspace_mission_task_executions SET status=?,execution_mode=?,provider=?,
    session_id=COALESCE(?,session_id),error=?,finished_at=?,heartbeat_at=? WHERE id=?`)
    .run(input.status, input.executionMode, input.provider, input.sessionId || null, (input.error || '').slice(0, 3000) || null,
      new Date().toISOString(), new Date().toISOString(), input.executionId);
}

export function interruptStaleMissionTaskExecution(taskId: string): void {
  const now = new Date().toISOString();
  sqlite.prepare("UPDATE workspace_mission_task_executions SET status='interrupted',execution_mode='interrupted',error='Worker heartbeat expired; execution was interrupted during recovery.',finished_at=?,heartbeat_at=? WHERE task_id=? AND status='running'")
    .run(now, now, taskId);
}

export function listMissionTaskExecutions(missionId: string) {
  return sqlite.prepare('SELECT id,task_id AS taskId,attempt,agent_id AS agentId,agent_name AS agentName,agent_role AS agentRole,provider,status,execution_mode AS executionMode,started_at AS startedAt,heartbeat_at AS heartbeatAt,finished_at AS finishedAt,tool_calls AS toolCalls,files_changed AS filesChanged,error FROM workspace_mission_task_executions WHERE mission_id=? ORDER BY started_at')
    .all(missionId);
}

export function getMissionArtifactContext(missionId: string, taskId: string): string {
  const rows = sqlite.prepare('SELECT id,task_id,producing_agent_id,workspace_id,path,type,size_bytes,sha256,verification_status FROM workspace_mission_artifacts WHERE mission_id=? AND task_id IN (SELECT id FROM workspace_mission_tasks WHERE mission_id=? AND id<>? AND status=\'completed\') ORDER BY created_at')
    .all(missionId, missionId, taskId) as Array<Record<string, unknown>>;
  return rows.length ? 'VERIFIED PRIOR MISSION ARTIFACTS (consume these exact files; preserve originals):\n' + rows.map(row =>
    JSON.stringify({ artifactId: row.id, taskId: row.task_id, producingAgentId: row.producing_agent_id, workspaceId: row.workspace_id, path: row.path, type: row.type, sizeBytes: row.size_bytes, sha256: row.sha256, verificationStatus: row.verification_status })
  ).join('\n') : 'No verified file artifacts have been registered by prior stages. Use prior stage text only as context, not as proof of a file.';
}

export async function registerMissionArtifacts(input: {
  missionId: string; taskId: string; workspaceId: string; producingAgentId: string; projectRoot: string; candidates: string[];
}): Promise<MissionArtifact[]> {
  const root = await realpath(resolve(input.projectRoot));
  const taskRows = sqlite.prepare('SELECT id,depends_on_json FROM workspace_mission_tasks WHERE mission_id=?').all(input.missionId) as Array<{ id: string; depends_on_json: string }>;
  const consumers = taskRows.filter(row => (JSON.parse(row.depends_on_json) as string[]).includes(input.taskId)).map(row => row.id);
  const saved: MissionArtifact[] = [];
  for (const candidate of [...new Set(input.candidates)].slice(0, 80)) {
    if (!candidate || candidate.includes('\0')) continue;
    const absolute = isAbsolute(candidate) ? resolve(candidate) : resolve(root, candidate);
    let actualPath: string;
    try { actualPath = await realpath(absolute); } catch { continue; }
    const rel = relative(root, actualPath);
    if (!rel || rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel)) continue;
    const info = await stat(actualPath).catch(() => null);
    if (!info?.isFile() || info.size <= 0) continue;
    const sha256 = await hashFile(actualPath);
    const id = randomUUID();
    const createdAt = new Date().toISOString();
    const type = extname(actualPath).slice(1).toLowerCase() || 'file';
    sqlite.prepare(`INSERT INTO workspace_mission_artifacts
      (id,mission_id,task_id,producing_agent_id,workspace_id,path,type,size_bytes,sha256,created_at,verification_status,consumers_json)
      VALUES (?,?,?,?,?,?,?,?,?,?,'verified',?) ON CONFLICT(mission_id,task_id,path) DO UPDATE SET
      producing_agent_id=excluded.producing_agent_id,workspace_id=excluded.workspace_id,type=excluded.type,
      size_bytes=excluded.size_bytes,sha256=excluded.sha256,created_at=excluded.created_at,verification_status='verified',consumers_json=excluded.consumers_json`)
      .run(id, input.missionId, input.taskId, input.producingAgentId, input.workspaceId, actualPath, type, info.size, sha256, createdAt, JSON.stringify(consumers));
    const row = sqlite.prepare('SELECT * FROM workspace_mission_artifacts WHERE mission_id=? AND task_id=? AND path=?').get(input.missionId, input.taskId, actualPath) as any;
    saved.push({ id: row.id, missionId: row.mission_id, taskId: row.task_id, producingAgentId: row.producing_agent_id, workspaceId: row.workspace_id, path: row.path, type: row.type, sizeBytes: row.size_bytes, sha256: row.sha256, createdAt: row.created_at, verificationStatus: row.verification_status, consumers: JSON.parse(row.consumers_json) });
  }
  return saved;
}
export function listMissionArtifacts(missionId: string): MissionArtifact[] {
  const rows = sqlite.prepare('SELECT * FROM workspace_mission_artifacts WHERE mission_id=? ORDER BY created_at').all(missionId) as any[];
  return rows.map(row => ({ id: row.id, missionId: row.mission_id, taskId: row.task_id, producingAgentId: row.producing_agent_id, workspaceId: row.workspace_id, path: row.path, type: row.type, sizeBytes: row.size_bytes, sha256: row.sha256, createdAt: row.created_at, verificationStatus: row.verification_status, consumers: JSON.parse(row.consumers_json) }));
}
async function verifyArtifactFormat(path: string, sizeBytes: number): Promise<{ status: 'verified' | 'unverified' | 'failed'; detail: string }> {
  const extension = extname(path).toLowerCase();
  if (extension === '.pdf') {
    const handle = await open(path, 'r');
    try {
      const header = Buffer.alloc(5);
      const tail = Buffer.alloc(Math.min(sizeBytes, 2048));
      await handle.read(header, 0, header.length, 0);
      await handle.read(tail, 0, tail.length, Math.max(0, sizeBytes - tail.length));
      if (header.toString('ascii') !== '%PDF-' || !tail.toString('latin1').includes('%%EOF')) {
        return { status: 'failed', detail: 'PDF header or end-of-file marker is invalid.' };
      }
      try {
        const result = await execFileAsync('pdfinfo', [path], { timeout: 15_000, maxBuffer: 256 * 1024 });
        const pages = Number(result.stdout.match(/Pages:\s+(\d+)/)?.[1] || 0);
        return pages > 0
          ? { status: 'verified', detail: 'PDF signature, EOF marker and pdfinfo page count verified (' + pages + ' pages).' }
          : { status: 'unverified', detail: 'PDF signature and EOF marker verified; pdfinfo did not return a page count.' };
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { status: 'verified', detail: 'PDF signature and EOF marker verified; pdfinfo is not installed for deeper inspection.' };
        return { status: 'failed', detail: 'PDF parser rejected the file: ' + (error instanceof Error ? error.message : 'unknown parser error') };
      }
    } finally { await handle.close(); }
  }
  if (['.epub', '.docx', '.pptx', '.xlsx', '.odt'].includes(extension)) {
    try {
      const result = await execFileAsync('unzip', ['-t', path], { timeout: 20_000, maxBuffer: 512 * 1024 });
      if (!/No errors detected/i.test(result.stdout + result.stderr)) return { status: 'failed', detail: 'ZIP container test did not report a clean archive.' };
      if (extension === '.epub') {
        const mime = await execFileAsync('unzip', ['-p', path, 'mimetype'], { timeout: 10_000, maxBuffer: 1024 });
        if (mime.stdout.trim() !== 'application/epub+zip') return { status: 'failed', detail: 'EPUB mimetype entry is missing or invalid.' };
      }
      if (extension === '.docx') {
        const entries = await execFileAsync('unzip', ['-Z1', path], { timeout: 10_000, maxBuffer: 256 * 1024 });
        if (!entries.stdout.includes('[Content_Types].xml') || !entries.stdout.includes('word/document.xml')) return { status: 'failed', detail: 'DOCX package is missing required Word document parts.' };
      }
      return { status: 'verified', detail: extension.slice(1).toUpperCase() + ' archive integrity and required package structure verified.' };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { status: 'unverified', detail: 'unzip is unavailable; container integrity could not be independently tested.' };
      return { status: 'failed', detail: 'Container validation failed: ' + (error instanceof Error ? error.message : 'unknown validation error') };
    }
  }
  if (['.mp4', '.mov', '.m4v', '.mp3', '.m4a', '.wav', '.webm', '.mkv'].includes(extension)) {
    try {
      const result = await execFileAsync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', path], { timeout: 20_000, maxBuffer: 16 * 1024 });
      const duration = Number(result.stdout.trim());
      return Number.isFinite(duration) && duration > 0
        ? { status: 'verified', detail: 'ffprobe parsed media container and reported duration ' + duration.toFixed(3) + ' seconds.' }
        : { status: 'failed', detail: 'ffprobe did not report a valid positive media duration.' };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { status: 'unverified', detail: 'ffprobe is unavailable; media duration and stream integrity could not be checked.' };
      return { status: 'failed', detail: 'ffprobe rejected the media file: ' + (error instanceof Error ? error.message : 'unknown parser error') };
    }
  }
  if (['.ts', '.tsx', '.js', '.jsx', '.css', '.html', '.json', '.md', '.txt'].includes(extension)) {
    return { status: 'verified', detail: 'Non-empty project text/source file confirmed; semantic correctness requires project or domain-specific tests.' };
  }
  return { status: 'unverified', detail: 'File exists and is non-empty, but no independent format validator is configured for this extension.' };
}

export async function verifyMissionArtifacts(missionId: string, projectRoot: string): Promise<{ status: 'verified' | 'unverified' | 'failed'; summary: string; evidence: Array<{ kind: string; description: string; reference?: string }> }> {
  const root = await realpath(resolve(projectRoot));
  const artifacts = listMissionArtifacts(missionId);
  if (!artifacts.length) return { status: 'unverified', summary: 'No actual project files were registered as mission artifacts; text responses alone do not prove output creation.', evidence: [] };
  const evidence: Array<{ kind: string; description: string; reference?: string }> = [];
  let failures = 0;
  let unverified = 0;
  for (const artifact of artifacts) {
    try {
      const actual = await realpath(artifact.path);
      const rel = relative(root, actual);
      if (rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel)) throw new Error('Artifact path is outside the active project.');
      const info = await stat(actual);
      if (!info.isFile() || info.size <= 0) throw new Error('Artifact is missing, empty or not a regular file.');
      const currentHash = await hashFile(actual);
      if (currentHash !== artifact.sha256) throw new Error('Artifact content changed after it was registered; the original artifact was not preserved.');
      const format = await verifyArtifactFormat(actual, info.size);
      if (format.status === 'failed') failures++;
      if (format.status === 'unverified') unverified++;
      const description = `${artifact.workspaceId}: ${rel} · ${info.size} bytes · ${artifact.sha256} · ${format.detail}`;
      evidence.push({ kind: format.status === 'failed' ? 'file-format-failure' : format.status === 'unverified' ? 'file-format-unverified' : 'file-integrity', description, reference: artifact.id });
    } catch (error) {
      failures++;
      evidence.push({ kind: 'file-integrity-failure', description: artifact.path + ': ' + (error instanceof Error ? error.message : 'unavailable'), reference: artifact.id });
    }
  }
  const status = failures ? 'failed' : unverified ? 'unverified' : 'verified';
  return { status, summary: `${artifacts.length - failures - unverified}/${artifacts.length} artifacts passed configured format checks; ${unverified} require a validator that is not installed or configured; ${failures} failed. File checks do not prove editorial, factual, visual, accessibility or retailer compliance.`, evidence };
}
