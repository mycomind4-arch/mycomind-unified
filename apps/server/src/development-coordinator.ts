import type Database from 'better-sqlite3';
import { randomUUID } from 'node:crypto';

type SessionStatus = 'active' | 'paused' | 'completed' | 'abandoned';
type TaskStatus = 'queued' | 'claimed' | 'in_progress' | 'review' | 'blocked' | 'completed' | 'cancelled';
type SessionRow = {
  id: string; project_id: string; worker_label: string; conversation_ref: string | null;
  branch: string | null; worktree_path: string | null; status: SessionStatus;
  heartbeat_at: string; created_at: string; updated_at: string; metadata_json: string;
};
type TaskRow = {
  id: string; project_id: string; title: string; description: string; priority: number;
  status: TaskStatus; assigned_session_id: string | null; acceptance_json: string;
  evidence_json: string; created_at: string; updated_at: string;
};
type LeaseRow = {
  id: string; project_id: string; path: string; session_id: string; purpose: string;
  acquired_at: string; expires_at: string;
};

const now = () => new Date().toISOString();
const json = (value: unknown, fallback = '[]') => {
  const encoded = JSON.stringify(value ?? JSON.parse(fallback));
  if (encoded === undefined) throw new Error('Value must be JSON serializable.');
  return encoded;
};
const parseJson = <T>(value: string): T => JSON.parse(value) as T;

function normalizeProjectPath(input: string): string {
  if (typeof input !== 'string' || !input.trim()) throw new Error('A project-relative path is required.');
  const path = input.trim().replace(/\\/g, '/');
  if (path.startsWith('/') || /^[a-z]:/i.test(path) || path.includes('\0')) throw new Error('Lease paths must be project-relative.');
  const parts = path.split('/');
  if (parts.some(part => !part || part === '.' || part === '..')) throw new Error('Invalid project-relative path.');
  if (parts.some(part => part === '.git' || part === 'node_modules' || /^\.env($|\.)/i.test(part) || /^(credentials|secrets?)(\.|$)/i.test(part))) {
    throw new Error('Sensitive or generated paths cannot be leased.');
  }
  return parts.join('/');
}

function overlaps(a: string, b: string): boolean {
  return a === b || a.startsWith(b + '/') || b.startsWith(a + '/');
}

export function createDevelopmentCoordinator(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS development_sessions (
      id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      worker_label TEXT NOT NULL, conversation_ref TEXT, branch TEXT, worktree_path TEXT,
      status TEXT NOT NULL CHECK(status IN ('active','paused','completed','abandoned')),
      heartbeat_at TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
      metadata_json TEXT NOT NULL DEFAULT '{}'
    );
    CREATE INDEX IF NOT EXISTS idx_development_sessions_project_status ON development_sessions(project_id,status,updated_at DESC);
    CREATE TABLE IF NOT EXISTS development_tasks (
      id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', priority INTEGER NOT NULL DEFAULT 3,
      status TEXT NOT NULL CHECK(status IN ('queued','claimed','in_progress','review','blocked','completed','cancelled')),
      assigned_session_id TEXT REFERENCES development_sessions(id) ON DELETE SET NULL,
      acceptance_json TEXT NOT NULL DEFAULT '[]', evidence_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_development_tasks_project_status ON development_tasks(project_id,status,priority DESC,created_at);
    CREATE TABLE IF NOT EXISTS development_file_leases (
      id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      path TEXT NOT NULL, session_id TEXT NOT NULL REFERENCES development_sessions(id) ON DELETE CASCADE,
      purpose TEXT NOT NULL DEFAULT '', acquired_at TEXT NOT NULL, expires_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_development_file_leases_project_expiry ON development_file_leases(project_id,expires_at);
    CREATE INDEX IF NOT EXISTS idx_development_file_leases_session ON development_file_leases(session_id);
  `);

  const project = (projectId: string) => {
    const row = db.prepare('SELECT id,path FROM projects WHERE id=?').get(projectId) as { id: string; path: string } | undefined;
    if (!row) throw new Error('Project not found.');
    return row;
  };
  const session = (projectId: string, sessionId: string) => {
    const row = db.prepare('SELECT * FROM development_sessions WHERE id=? AND project_id=?').get(sessionId, projectId) as SessionRow | undefined;
    if (!row) throw new Error('Development session not found in this project.');
    return row;
  };
  const task = (projectId: string, taskId: string) => {
    const row = db.prepare('SELECT * FROM development_tasks WHERE id=? AND project_id=?').get(taskId, projectId) as TaskRow | undefined;
    if (!row) throw new Error('Development task not found in this project.');
    return row;
  };

  function registerSession(input: {
    projectId: string; workerLabel: string; conversationRef?: string; branch?: string;
    worktreePath?: string; metadata?: Record<string, unknown>;
  }) {
    project(input.projectId);
    const workerLabel = String(input.workerLabel || '').trim().slice(0, 100);
    if (!workerLabel) throw new Error('Worker label is required.');
    const conversationRef = String(input.conversationRef || '').trim().slice(0, 200) || null;
    const branch = String(input.branch || '').trim().slice(0, 200) || null;
    const worktreePath = String(input.worktreePath || '').trim().slice(0, 1000) || null;
    const timestamp = now();
    const id = randomUUID();
    db.prepare(`INSERT INTO development_sessions
      (id,project_id,worker_label,conversation_ref,branch,worktree_path,status,heartbeat_at,created_at,updated_at,metadata_json)
      VALUES (?,?,?,?,?,?,'active',?,?,?,?)`)
      .run(id, input.projectId, workerLabel, conversationRef, branch, worktreePath, timestamp, timestamp, timestamp, json(input.metadata, '{}'));
    return getSession(input.projectId, id);
  }

  function getSession(projectId: string, sessionId: string) {
    const row = session(projectId, sessionId);
    return { ...row, metadata: parseJson<Record<string, unknown>>(row.metadata_json) };
  }

  function listSessions(projectId: string) {
    project(projectId);
    return (db.prepare('SELECT * FROM development_sessions WHERE project_id=? ORDER BY updated_at DESC').all(projectId) as SessionRow[])
      .map(row => ({ ...row, metadata: parseJson<Record<string, unknown>>(row.metadata_json) }));
  }

  function updateSession(projectId: string, sessionId: string, status: SessionStatus) {
    if (!['active','paused','completed','abandoned'].includes(status)) throw new Error('Unsupported session status.');
    session(projectId, sessionId);
    const timestamp = now();
    db.prepare('UPDATE development_sessions SET status=?,updated_at=? WHERE id=? AND project_id=?').run(status, timestamp, sessionId, projectId);
    if (status !== 'active') db.prepare('DELETE FROM development_file_leases WHERE session_id=?').run(sessionId);
    return getSession(projectId, sessionId);
  }

  function heartbeat(projectId: string, sessionId: string, leaseTtlSeconds = 90) {
    const current = session(projectId, sessionId);
    if (current.status !== 'active') throw new Error('Only active sessions can heartbeat.');
    const ttl = Math.max(15, Math.min(900, Math.floor(Number(leaseTtlSeconds) || 90)));
    const timestamp = now();
    const expires = new Date(Date.now() + ttl * 1000).toISOString();
    db.prepare('UPDATE development_sessions SET heartbeat_at=?,updated_at=? WHERE id=?').run(timestamp, timestamp, sessionId);
    db.prepare('UPDATE development_file_leases SET expires_at=? WHERE session_id=?').run(expires, sessionId);
    return { session: getSession(projectId, sessionId), leaseExpiresAt: expires };
  }

  function createTask(input: {
    projectId: string; title: string; description?: string; priority?: number;
    acceptanceCriteria?: unknown[]; assignedSessionId?: string;
  }) {
    project(input.projectId);
    const title = String(input.title || '').trim().slice(0, 200);
    if (!title) throw new Error('Task title is required.');
    const priority = Math.max(1, Math.min(5, Math.floor(Number(input.priority) || 3)));
    if (input.assignedSessionId) {
      const owner = session(input.projectId, input.assignedSessionId);
      if (owner.status !== 'active') throw new Error('Tasks can only be assigned to active sessions.');
    }
    const timestamp = now();
    const id = randomUUID();
    db.prepare(`INSERT INTO development_tasks
      (id,project_id,title,description,priority,status,assigned_session_id,acceptance_json,evidence_json,created_at,updated_at)
      VALUES (?,?,?,?,? ,?,?,?,'{}',?,?)`)
      .run(id, input.projectId, title, String(input.description || '').slice(0, 12000), priority,
        input.assignedSessionId ? 'claimed' : 'queued', input.assignedSessionId || null,
        json(input.acceptanceCriteria, '[]'), timestamp, timestamp);
    return getTask(input.projectId, id);
  }

  function getTask(projectId: string, taskId: string) {
    const row = task(projectId, taskId);
    return { ...row, acceptanceCriteria: parseJson<unknown[]>(row.acceptance_json), evidence: parseJson<Record<string, unknown>>(row.evidence_json) };
  }

  function listTasks(projectId: string) {
    project(projectId);
    return (db.prepare('SELECT * FROM development_tasks WHERE project_id=? ORDER BY priority DESC,created_at').all(projectId) as TaskRow[])
      .map(row => ({ ...row, acceptanceCriteria: parseJson<unknown[]>(row.acceptance_json), evidence: parseJson<Record<string, unknown>>(row.evidence_json) }));
  }

  function claimTask(projectId: string, taskId: string, sessionId: string) {
    const claim = db.transaction(() => {
      const owner = session(projectId, sessionId);
      if (owner.status !== 'active') throw new Error('Only active sessions can claim tasks.');
      const current = task(projectId, taskId);
      if (current.status !== 'queued' && !(current.status === 'claimed' && current.assigned_session_id === sessionId)) {
        throw new Error('Task is not available to claim.');
      }
      const timestamp = now();
      db.prepare("UPDATE development_tasks SET status='claimed',assigned_session_id=?,updated_at=? WHERE id=? AND project_id=?")
        .run(sessionId, timestamp, taskId, projectId);
      return getTask(projectId, taskId);
    });
    return claim.immediate();
  }

  function updateTask(projectId: string, taskId: string, sessionId: string, patch: {
    status?: TaskStatus; evidence?: Record<string, unknown>; description?: string;
  }) {
    const current = task(projectId, taskId);
    if (current.assigned_session_id !== sessionId) throw new Error('Only the assigned session can update this task.');
    session(projectId, sessionId);
    const allowed: TaskStatus[] = ['claimed','in_progress','review','blocked','completed','cancelled'];
    if (patch.status && !allowed.includes(patch.status)) throw new Error('Unsupported task status.');
    const nextEvidence = patch.evidence ? { ...parseJson<Record<string, unknown>>(current.evidence_json), ...patch.evidence } : parseJson<Record<string, unknown>>(current.evidence_json);
    db.prepare('UPDATE development_tasks SET status=?,description=?,evidence_json=?,updated_at=? WHERE id=?')
      .run(patch.status || current.status, patch.description === undefined ? current.description : String(patch.description).slice(0, 12000),
        json(nextEvidence, '{}'), now(), taskId);
    return getTask(projectId, taskId);
  }

  function acquireLease(input: { projectId: string; sessionId: string; path: string; purpose?: string; ttlSeconds?: number }) {
    const normalizedPath = normalizeProjectPath(input.path);
    const ttl = Math.max(15, Math.min(900, Math.floor(Number(input.ttlSeconds) || 90)));
    const acquire = db.transaction(() => {
      const owner = session(input.projectId, input.sessionId);
      if (owner.status !== 'active') throw new Error('Only active sessions can acquire file leases.');
      const timestamp = now();
      db.prepare('DELETE FROM development_file_leases WHERE project_id=? AND expires_at<=?').run(input.projectId, timestamp);
      const active = db.prepare('SELECT * FROM development_file_leases WHERE project_id=? AND expires_at>?').all(input.projectId, timestamp) as LeaseRow[];
      const conflict = active.find(lease => overlaps(lease.path, normalizedPath));
      if (conflict) {
        if (conflict.session_id === input.sessionId && conflict.path === normalizedPath) {
          const expiresAt = new Date(Date.now() + ttl * 1000).toISOString();
          db.prepare('UPDATE development_file_leases SET expires_at=?,purpose=? WHERE id=?')
            .run(expiresAt, String(input.purpose || '').slice(0, 500), conflict.id);
          return db.prepare('SELECT * FROM development_file_leases WHERE id=?').get(conflict.id) as LeaseRow;
        }
        throw new Error('Path is already leased by another active session: ' + conflict.path);
      }
      const expiresAt = new Date(Date.now() + ttl * 1000).toISOString();
      const id = randomUUID();
      db.prepare('INSERT INTO development_file_leases (id,project_id,path,session_id,purpose,acquired_at,expires_at) VALUES (?,?,?,?,?,?,?)')
        .run(id, input.projectId, normalizedPath, input.sessionId, String(input.purpose || '').slice(0, 500), timestamp, expiresAt);
      return db.prepare('SELECT * FROM development_file_leases WHERE id=?').get(id) as LeaseRow;
    });
    return acquire.immediate();
  }

  function listLeases(projectId: string) {
    project(projectId);
    const timestamp = now();
    db.prepare('DELETE FROM development_file_leases WHERE expires_at<=?').run(timestamp);
    return db.prepare('SELECT * FROM development_file_leases WHERE project_id=? AND expires_at>? ORDER BY path')
      .all(projectId, timestamp) as LeaseRow[];
  }

  function releaseLease(projectId: string, sessionId: string, leaseId: string) {
    session(projectId, sessionId);
    return db.prepare('DELETE FROM development_file_leases WHERE id=? AND project_id=? AND session_id=?')
      .run(leaseId, projectId, sessionId).changes === 1;
  }

  function getSnapshot(projectId: string) {
    return { project: project(projectId), sessions: listSessions(projectId), tasks: listTasks(projectId), leases: listLeases(projectId) };
  }

  function getTaskPacket(projectId: string, taskId: string, sessionId: string) {
    const owner = session(projectId, sessionId);
    const assignedTask = getTask(projectId, taskId);
    if (assignedTask.assigned_session_id !== sessionId) throw new Error('Task packet is only available to its assigned session.');
    return {
      projectId, session: owner, task: assignedTask,
      instructions: [
        'Work only inside the assigned project and isolated worktree.',
        'Acquire a MycoMind file lease before editing any file or directory.',
        'Do not edit paths leased by another active session.',
        'Preserve unrelated and pre-existing changes.',
        'Report changed paths, commits, tests and exact results, risks, blockers, and next steps.',
        'A completion claim is not verification; MycoMind performs independent review.'
      ]
    };
  }

  return {
    registerSession, getSession, listSessions, updateSession, heartbeat,
    createTask, getTask, listTasks, claimTask, updateTask,
    acquireLease, listLeases, releaseLease, getSnapshot, getTaskPacket
  };
}
