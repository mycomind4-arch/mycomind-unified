import { randomUUID } from 'node:crypto';
import { sqlite } from './db';
import { interruptStaleMissionTaskExecution } from './workspace-mission-runtime';
import { getWorkspaceById, resolveWorkspaceIntent, type WorkspaceId } from '../../../packages/shared/src/workspace-contract';

export type WorkspaceMissionTaskStatus = 'queued' | 'running' | 'completed' | 'failed' | 'blocked';
export type WorkspaceMissionStatus = 'active' | 'awaiting_verification' | 'verified' | 'failed' | 'blocked' | 'paused';
export type WorkspaceMissionTask = {
  id: string; missionId: string; sequence: number; workspaceId: WorkspaceId; title: string;
  objective: string; dependsOn: string[]; status: WorkspaceMissionTaskStatus; attempts: number;
  result: string | null; error: string | null; startedAt: string | null; finishedAt: string | null;
  executionId: string | null; heartbeatAt: string | null;
};
export type WorkspaceMission = {
  id: string; runId: string; projectId: string; conversationId: string | null; objective: string;
  status: WorkspaceMissionStatus; verificationStatus: 'verified' | 'unverified' | 'failed';
  verificationSummary: string; tasks: WorkspaceMissionTask[]; createdAt: string; updatedAt: string;
};
export type WorkspaceMissionTaskPlan = Pick<WorkspaceMissionTask, 'workspaceId' | 'title' | 'objective'> & { dependsOn?: number[] };

sqlite.exec(`
CREATE TABLE IF NOT EXISTS workspace_missions (
 id TEXT PRIMARY KEY, run_id TEXT NOT NULL UNIQUE, project_id TEXT NOT NULL,
 conversation_id TEXT, objective TEXT NOT NULL, status TEXT NOT NULL,
 verification_status TEXT NOT NULL DEFAULT 'unverified', verification_summary TEXT NOT NULL DEFAULT '',
 created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_workspace_missions_scope ON workspace_missions(project_id, conversation_id, created_at DESC);
CREATE TABLE IF NOT EXISTS workspace_mission_tasks (
 id TEXT PRIMARY KEY, mission_id TEXT NOT NULL REFERENCES workspace_missions(id) ON DELETE CASCADE,
 sequence INTEGER NOT NULL, workspace_id TEXT NOT NULL, title TEXT NOT NULL, objective TEXT NOT NULL,
 depends_on_json TEXT NOT NULL DEFAULT '[]', status TEXT NOT NULL DEFAULT 'queued',
 attempts INTEGER NOT NULL DEFAULT 0, result TEXT, error TEXT, started_at TEXT, finished_at TEXT,
 execution_id TEXT, heartbeat_at TEXT, UNIQUE(mission_id, sequence)
);
CREATE INDEX IF NOT EXISTS idx_workspace_mission_tasks_ready ON workspace_mission_tasks(mission_id, status, sequence);
`);

// Backward-compatible migration for databases created before verification fields existed.
const taskColumns = sqlite.pragma('table_info(workspace_mission_tasks)') as Array<{ name: string }>;
if (!taskColumns.some(column => column.name === 'execution_id')) sqlite.exec('ALTER TABLE workspace_mission_tasks ADD COLUMN execution_id TEXT');
if (!taskColumns.some(column => column.name === 'heartbeat_at')) sqlite.exec('ALTER TABLE workspace_mission_tasks ADD COLUMN heartbeat_at TEXT');
const missionColumns = sqlite.pragma('table_info(workspace_missions)') as Array<{ name: string }>;
if (!missionColumns.some(column => column.name === 'verification_status')) sqlite.exec("ALTER TABLE workspace_missions ADD COLUMN verification_status TEXT NOT NULL DEFAULT 'unverified'");
if (!missionColumns.some(column => column.name === 'verification_summary')) sqlite.exec("ALTER TABLE workspace_missions ADD COLUMN verification_summary TEXT NOT NULL DEFAULT ''");


type MissionRow = {
  id: string; run_id: string; project_id: string; conversation_id: string | null; objective: string;
  status: WorkspaceMissionStatus; verification_status: 'verified' | 'unverified' | 'failed';
  verification_summary: string; created_at: string; updated_at: string;
};
type TaskRow = {
  id: string; mission_id: string; sequence: number; workspace_id: WorkspaceId; title: string; objective: string;
  depends_on_json: string; status: WorkspaceMissionTaskStatus; attempts: number; result: string | null;
  error: string | null; started_at: string | null; finished_at: string | null;
  execution_id: string | null; heartbeat_at: string | null;
};
function decodeTask(row: TaskRow): WorkspaceMissionTask {
  return {
    id: row.id, missionId: row.mission_id, sequence: row.sequence, workspaceId: row.workspace_id,
    title: row.title, objective: row.objective, dependsOn: JSON.parse(row.depends_on_json),
    status: row.status, attempts: row.attempts, result: row.result, error: row.error,
    startedAt: row.started_at, finishedAt: row.finished_at, executionId: row.execution_id, heartbeatAt: row.heartbeat_at
  };
}
function decodeMission(row: MissionRow): WorkspaceMission {
  const tasks = sqlite.prepare('SELECT * FROM workspace_mission_tasks WHERE mission_id=? ORDER BY sequence').all(row.id) as TaskRow[];
  return {
    id: row.id, runId: row.run_id, projectId: row.project_id, conversationId: row.conversation_id,
    objective: row.objective, status: row.status, verificationStatus: row.verification_status,
    verificationSummary: row.verification_summary, tasks: tasks.map(decodeTask),
    createdAt: row.created_at, updatedAt: row.updated_at
  };
}

/** Build a small, explicit multi-workspace pipeline. Ordinary single-workspace chat bypasses it. */
export function planWorkspaceMission(prompt: string): WorkspaceMissionTaskPlan[] | null {
  const text = prompt.toLowerCase();
  const book = /\b(book|manuscript|novel|kdp|ebook|publish(?:ing)? a book)\b/.test(text);
  const app = /\b(build|create|develop|implement|ship)\b/.test(text) && /\b(app|application|website|web site|software|product|interface)\b/.test(text);
  const creative = /\b(video|film|creative production|soundscape|podcast|music video|media production)\b/.test(text);
  const campaign = /\b(marketing|campaign|launch|promotion|promote)\b/.test(text);
  const tasks: WorkspaceMissionTaskPlan[] = [];
  if (book) {
    tasks.push(
      { workspaceId: 'web-research', title: 'Publishing requirements and market research', objective: 'Research current, relevant publishing requirements and market context for this manuscript. Prefer primary sources; preserve source links and distinguish requirements from recommendations.' },
      { workspaceId: 'book-studio', title: 'Manuscript preparation', objective: 'Inspect the actual manuscript and project assets. Prepare the manuscript against the objective and research findings. Make concrete edits only in the approved project workspace; preserve originals and record actual artifact paths.', dependsOn: [0] },
      { workspaceId: 'book-studio', title: 'Publishing quality assurance', objective: 'Independently inspect the prepared manuscript and available exports. Check structure, consistency, front/back matter, formatting, metadata readiness and export integrity. Fix verifiable defects; report missing inputs. Do not claim publication or upload.', dependsOn: [1] }
    );
    if (campaign) tasks.push({ workspaceId: 'marketing', title: 'Book launch marketing preparation', objective: 'Using the prepared manuscript and research outputs, prepare positioning, audience, metadata/SEO and a draft launch campaign. Do not publish or spend money.', dependsOn: [2] });
  } else if (app) {
    tasks.push(
      { workspaceId: 'development', title: 'Application implementation', objective: 'Inspect the active project and implement the requested application or feature. Reuse existing architecture and components; preserve unrelated work.' },
      { workspaceId: 'browser', title: 'Browser acceptance testing', objective: 'Use the available browser runtime to exercise the implemented application against the user objective. Record actual navigation, interactions, runtime errors and screenshots where supported. Do not claim tests that were not run.', dependsOn: [0] },
      { workspaceId: 'live-preview', title: 'Preview and delivery verification', objective: 'Start or inspect the project preview using the existing preview lifecycle. Confirm the actual URL and rendered state; report startup failures and remaining gaps.', dependsOn: [1] }
    );
  } else if (creative) {
    tasks.push(
      { workspaceId: 'web-research', title: 'Creative brief and source research', objective: 'Research the subject, audience, references and factual constraints. Produce a source-backed creative brief; do not copy protected material.' },
      { workspaceId: 'media-studio', title: 'Media asset production and assembly', objective: 'Inspect available media tools and project assets. Create or process requested assets using available, authorized tools. Record real output files; do not substitute a plan for production.', dependsOn: [0] },
      { workspaceId: campaign ? 'marketing' : 'media-studio', title: campaign ? 'Campaign packaging' : 'Media quality assurance', objective: campaign ? 'Prepare campaign positioning, copy and distribution assets based on the actual produced media. Do not publish or spend money.' : 'Inspect actual generated media files, formats, durations and render integrity. Repair defects where possible and report verified outputs.', dependsOn: [1] }
    );
  } else {
    const matches = resolveWorkspaceIntent(prompt).filter(item => item.score > 0).slice(0, 3);
    const unique = [...new Map(matches.map(item => [item.workspace.id, item.workspace])).values()];
    if (unique.length < 2) return null;
    unique.forEach((workspace, index) => tasks.push({
      workspaceId: workspace.id, title: workspace.name + ' task',
      objective: 'Complete the portion of the owner objective that belongs to this workspace. Inspect real project context and tools, create concrete outputs, and report evidence and blockers.',
      ...(index ? { dependsOn: [index - 1] } : {})
    }));
  }
  return tasks.length > 1 ? tasks : null;
}

/** Add the registered workspace's real capabilities, boundaries and acceptance criteria to each dispatched stage. */
export function buildWorkspaceMissionTaskPrompt(
  basePrompt: string,
  missionObjective: string,
  task: Pick<WorkspaceMissionTask, 'workspaceId' | 'title' | 'objective'>,
  priorResults: Array<{ title: string; workspaceId: string; result: string }>
): string {
  const workspace = getWorkspaceById(task.workspaceId);
  const contract = workspace ? {
    name: workspace.name,
    purpose: workspace.purpose,
    capabilities: workspace.capabilities,
    requiredInputs: workspace.requiredInputs,
    outputs: workspace.outputs,
    permissions: workspace.permissions,
    agentActions: workspace.agentActions,
    verification: workspace.verification
  } : null;
  return [
    basePrompt,
    'DISPATCHED WORKSPACE MISSION TASK',
    'Mission objective: ' + missionObjective,
    'Task workspace: ' + task.workspaceId,
    'REGISTERED WORKSPACE OPERATING CONTRACT\\n' + JSON.stringify(contract, null, 2),
    'Task: ' + task.title,
    'Task objective: ' + task.objective,
    'This is an actual execution assignment, not a planning exercise. Use the active project workspace and the registered capabilities and permissions above. Create concrete outputs, verify them against the workspace acceptance criteria, and return evidence, artifact references and blockers. Do not claim completion without performing the task.',
    priorResults.length ? 'PRIOR COMPLETED STAGE RESULTS\\n' + priorResults.map(result => 'Workspace ' + result.workspaceId + ' — ' + result.title + '\\n' + result.result).join('\\n\\n') : ''
  ].filter(Boolean).join('\\n\\n');
}

export function createWorkspaceMission(input: {
  id?: string; runId: string; projectId: string; conversationId?: string | null; objective: string; tasks: WorkspaceMissionTaskPlan[];
}): WorkspaceMission {
  if (!input.runId.trim() || !input.projectId.trim() || !input.objective.trim() || input.tasks.length < 2) throw new Error('A workspace mission requires a run, project, objective and at least two tasks.');
  input.tasks.forEach((task, index) => {
    if (!getWorkspaceById(task.workspaceId)) throw new Error(`Unknown workspace in task ${index + 1}.`);
    if (!task.title.trim() || !task.objective.trim()) throw new Error(`Task ${index + 1} requires a title and objective.`);
    if ((task.dependsOn || []).some(dep => !Number.isInteger(dep) || dep < 0 || dep >= index)) throw new Error(`Task ${index + 1} has an invalid dependency.`);
  });
  const now = new Date().toISOString();
  const id = input.id || randomUUID();
  const existing = sqlite.prepare('SELECT * FROM workspace_missions WHERE id=? OR run_id=?').get(id, input.runId) as MissionRow | undefined;
  if (existing) return decodeMission(existing);
  sqlite.transaction(() => {
    sqlite.prepare('INSERT INTO workspace_missions (id,run_id,project_id,conversation_id,objective,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)')
      .run(id, input.runId, input.projectId, input.conversationId ?? null, input.objective, 'active', now, now);
    const insert = sqlite.prepare('INSERT INTO workspace_mission_tasks (id,mission_id,sequence,workspace_id,title,objective,depends_on_json,status) VALUES (?,?,?,?,?,?,?,?)');
    input.tasks.forEach((task, sequence) => insert.run(`${id}:task:${sequence + 1}`, id, sequence, task.workspaceId, task.title, task.objective, JSON.stringify((task.dependsOn || []).map(dep => `${id}:task:${dep + 1}`)), 'queued'));
  })();
  return getWorkspaceMission(id)!;
}

export function getWorkspaceMission(id: string): WorkspaceMission | null {
  const row = sqlite.prepare('SELECT * FROM workspace_missions WHERE id=?').get(id) as MissionRow | undefined;
  return row ? decodeMission(row) : null;
}
export function listWorkspaceMissions(projectId: string, limit = 20): WorkspaceMission[] {
  if (!projectId.trim()) return [];
  const rows = sqlite.prepare('SELECT * FROM workspace_missions WHERE project_id=? ORDER BY created_at DESC LIMIT ?').all(projectId, Math.max(1, Math.min(100, Math.floor(limit)))) as MissionRow[];
  return rows.map(decodeMission);
}
function refreshMissionStatus(missionId: string): void {
  const statuses = (sqlite.prepare('SELECT status FROM workspace_mission_tasks WHERE mission_id=?').all(missionId) as Array<{ status: WorkspaceMissionTaskStatus }>).map(row => row.status);
  const status: WorkspaceMissionStatus = statuses.every(value => value === 'completed') ? 'awaiting_verification'
    : statuses.some(value => value === 'failed') ? 'failed'
    : statuses.some(value => value === 'blocked') ? 'blocked' : 'active';
  sqlite.prepare('UPDATE workspace_missions SET status=?,updated_at=? WHERE id=?').run(status, new Date().toISOString(), missionId);
}
function claimReadyTasks(missionId: string, limit: number): WorkspaceMissionTask[] {
  return sqlite.transaction(() => {
    const rows = sqlite.prepare("SELECT * FROM workspace_mission_tasks WHERE mission_id=? AND status IN ('queued','failed','blocked') AND attempts < 2 ORDER BY sequence").all(missionId) as TaskRow[];
    const claimed: WorkspaceMissionTask[] = [];
    const claimedWorkspaces = new Set<string>();
    for (const row of rows) {
      if (claimed.length >= limit) break;
      if (claimedWorkspaces.has(row.workspace_id)) continue;
      const dependencies = JSON.parse(row.depends_on_json) as string[];
      if (dependencies.some(id => (sqlite.prepare('SELECT status FROM workspace_mission_tasks WHERE id=?').get(id) as { status: string } | undefined)?.status !== 'completed')) continue;
      const now = new Date().toISOString();
      const changed = sqlite.prepare("UPDATE workspace_mission_tasks SET status='running',attempts=attempts+1,error=NULL,started_at=?,finished_at=NULL,execution_id=NULL,heartbeat_at=? WHERE id=? AND status IN ('queued','failed','blocked')").run(now, now, row.id).changes;
      if (changed) {
        sqlite.prepare("UPDATE workspace_missions SET status='active',updated_at=? WHERE id=?").run(now, missionId);
        claimed.push(decodeTask(sqlite.prepare('SELECT * FROM workspace_mission_tasks WHERE id=?').get(row.id) as TaskRow));
        claimedWorkspaces.add(row.workspace_id);
      }
    }
    return claimed;
  })();
}

function completeTask(taskId: string, result: string): void {
  const task = sqlite.prepare("SELECT mission_id FROM workspace_mission_tasks WHERE id=? AND status='running'").get(taskId) as { mission_id: string } | undefined;
  if (!task) throw new Error('Workspace mission task is not claimed by this worker.');
  sqlite.prepare("UPDATE workspace_mission_tasks SET status='completed',result=?,error=NULL,finished_at=?,heartbeat_at=?,execution_id=NULL WHERE id=? AND status='running'")
    .run(result.slice(0, 80_000), new Date().toISOString(), new Date().toISOString(), taskId);
  refreshMissionStatus(task.mission_id);
}
function failTask(taskId: string, error: string): void {
  const task = sqlite.prepare('SELECT mission_id FROM workspace_mission_tasks WHERE id=?').get(taskId) as { mission_id: string } | undefined;
  if (!task) return;
  sqlite.prepare("UPDATE workspace_mission_tasks SET status='failed',error=?,finished_at=?,heartbeat_at=?,execution_id=NULL WHERE id=? AND status='running'")
    .run(error.slice(0, 4000), new Date().toISOString(), new Date().toISOString(), taskId);
  refreshMissionStatus(task.mission_id);
}

function blockTask(taskId: string, error: string): void {
  const task = sqlite.prepare('SELECT mission_id FROM workspace_mission_tasks WHERE id=?').get(taskId) as { mission_id: string } | undefined;
  if (!task) return;
  sqlite.prepare("UPDATE workspace_mission_tasks SET status='blocked',error=?,finished_at=?,heartbeat_at=?,execution_id=NULL WHERE id=? AND status='running'")
    .run(error.slice(0, 4000), new Date().toISOString(), new Date().toISOString(), taskId);
  refreshMissionStatus(task.mission_id);
}

export class MissionCapabilityUnavailableError extends Error {
  constructor(message: string) { super(message); this.name = 'MissionCapabilityUnavailableError'; }
}

export function heartbeatWorkspaceMissionTask(taskId: string, executionId: string): void {
  sqlite.prepare("UPDATE workspace_mission_tasks SET execution_id=?,heartbeat_at=? WHERE id=? AND status='running'")
    .run(executionId, new Date().toISOString(), taskId);
}

export async function runWorkspaceMission(input: {
  missionId: string; recoverRunning?: boolean; maxConcurrency?: number;
  execute: (task: WorkspaceMissionTask, priorResults: Array<{ title: string; workspaceId: string; result: string }>) => Promise<string>;
  onTask?: (task: WorkspaceMissionTask, stage: 'started' | 'completed' | 'failed' | 'blocked') => void;
}): Promise<WorkspaceMission> {
  let mission = getWorkspaceMission(input.missionId);
  if (!mission) throw new Error('Workspace mission not found.');
  if (mission.status === 'verified' || mission.status === 'awaiting_verification') return mission;
  if (input.recoverRunning) {
    const cutoff = Date.now() - 90_000;
    const running = sqlite.prepare("SELECT id,heartbeat_at,started_at FROM workspace_mission_tasks WHERE mission_id=? AND status='running'").all(input.missionId) as Array<{ id: string; heartbeat_at: string | null; started_at: string | null }>;
    for (const row of running) {
      const last = Date.parse(row.heartbeat_at || row.started_at || '');
      if (Number.isFinite(last) && last > cutoff) continue;
      interruptStaleMissionTaskExecution(row.id);
      sqlite.prepare("UPDATE workspace_mission_tasks SET status='queued',execution_id=NULL,error='Recovered stale execution after heartbeat timeout; this stage is safe to retry only after checking its workspace.' WHERE id=? AND status='running'").run(row.id);
    }
    sqlite.prepare("UPDATE workspace_missions SET status='active',updated_at=? WHERE id=?").run(new Date().toISOString(), input.missionId);
  }
  const concurrency = Math.max(1, Math.min(6, Math.floor(input.maxConcurrency || 1)));
  while (true) {
    const readyTasks = claimReadyTasks(input.missionId, concurrency);
    if (!readyTasks.length) break;
    const outcomes = await Promise.allSettled(readyTasks.map(async task => {
      input.onTask?.(task, 'started');
      try {
        const priorResults = (getWorkspaceMission(input.missionId)?.tasks || [])
          .filter(item => item.status === 'completed' && item.sequence < task.sequence)
          .map(item => ({ title: item.title, workspaceId: item.workspaceId, result: item.result || '' }));
        const result = await input.execute(task, priorResults);
        if (!result.trim()) throw new Error('The workspace task returned no result; it cannot be marked complete.');
        completeTask(task.id, result);
        input.onTask?.({ ...task, status: 'completed', result, finishedAt: new Date().toISOString() }, 'completed');
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown workspace task error.';
        if (error instanceof MissionCapabilityUnavailableError) {
          blockTask(task.id, message);
          input.onTask?.({ ...task, status: 'blocked', error: message }, 'blocked');
        } else {
          failTask(task.id, message);
          input.onTask?.({ ...task, status: 'failed', error: message }, 'failed');
        }
        throw error;
      }
    }));
    const failure = outcomes.find((outcome): outcome is PromiseRejectedResult => outcome.status === 'rejected');
    if (failure) throw failure.reason;
  }
  mission = getWorkspaceMission(input.missionId)!;
  if (mission.tasks.some(task => task.status !== 'completed' && task.attempts >= 2)) {
    sqlite.prepare("UPDATE workspace_missions SET status='failed',updated_at=? WHERE id=?").run(new Date().toISOString(), input.missionId);
    return getWorkspaceMission(input.missionId)!;
  }
  if (mission.tasks.some(task => task.status === 'running')) return mission;
  if (mission.tasks.some(task => task.status !== 'completed')) {
    sqlite.prepare("UPDATE workspace_missions SET status='blocked',updated_at=? WHERE id=?").run(new Date().toISOString(), input.missionId);
    return getWorkspaceMission(input.missionId)!;
  }
  refreshMissionStatus(input.missionId);
  return getWorkspaceMission(input.missionId)!;
}

/** A mission is only verified when the workflow's independent verifier reports success. */
export function recordWorkspaceMissionVerification(missionId: string, status: 'verified' | 'unverified' | 'failed', summary: string): WorkspaceMission {
  const mission = getWorkspaceMission(missionId);
  if (!mission) throw new Error('Workspace mission not found.');
  const missionStatus: WorkspaceMissionStatus = status === 'verified' ? 'verified' : status === 'failed' ? 'failed' : 'awaiting_verification';
  sqlite.prepare('UPDATE workspace_missions SET status=?,verification_status=?,verification_summary=?,updated_at=? WHERE id=?')
    .run(missionStatus, status, summary.slice(0, 4000), new Date().toISOString(), missionId);
  return getWorkspaceMission(missionId)!;
}
