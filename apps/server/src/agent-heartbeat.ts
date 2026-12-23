import { randomUUID } from 'node:crypto';
import { sqlite } from './db';
import { listTaskHandoffs, type TaskHandoff } from './continuity-memory';

const HOUR = 60 * 60 * 1000;
const ACTIVE_STALE_MS = 2 * HOUR;
const PAUSED_STALE_MS = 24 * HOUR;

sqlite.exec(`
CREATE TABLE IF NOT EXISTS agent_heartbeat_notifications (
  id TEXT PRIMARY KEY,
  dedupe_key TEXT NOT NULL UNIQUE,
  handoff_id TEXT NOT NULL,
  severity TEXT NOT NULL CHECK(severity IN ('info','warning')),
  title TEXT NOT NULL,
  detail TEXT NOT NULL,
  created_at TEXT NOT NULL,
  read_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_agent_heartbeat_created ON agent_heartbeat_notifications(created_at DESC);
`);

export type HeartbeatFinding = {
  handoffId: string;
  severity: 'info' | 'warning';
  title: string;
  detail: string;
  dedupeKey: string;
};

/** Pure policy: heartbeat observes durable task state; it never resumes or mutates tasks. */
export function evaluateAgentHeartbeat(tasks: TaskHandoff[], now = new Date()): HeartbeatFinding[] {
  const nowMs = now.getTime();
  const findings: HeartbeatFinding[] = [];
  for (const task of tasks) {
    const updatedMs = Date.parse(task.updated_at);
    if (!Number.isFinite(updatedMs)) continue;
    const ageMs = Math.max(0, nowMs - updatedMs);
    let title = '';
    let severity: HeartbeatFinding['severity'] = 'info';
    if (task.status === 'blocked' || task.status === 'failed') {
      title = task.status === 'blocked' ? 'Task is blocked' : 'Task failed';
      severity = 'warning';
    } else if (task.status === 'active' && ageMs >= ACTIVE_STALE_MS) {
      title = 'Task may be stalled';
      severity = 'warning';
    } else if (task.status === 'paused' && ageMs >= PAUSED_STALE_MS) {
      title = 'Paused task needs review';
    }
    if (!title) continue;
    const hours = Math.floor(ageMs / HOUR);
    // Task titles, notes and next actions are user/model-authored data. Keep them
    // out of notification text so the heartbeat cannot turn stored prompt text
    // into an instruction when notifications are later summarized by an agent.
    const detail = `Task ${task.id.slice(0, 8)} is ${task.status}. Review its saved checkpoint and evidence before taking action. Last updated ${hours}h ago.`;
    findings.push({
      handoffId: task.id,
      severity,
      title,
      detail: detail.slice(0, 1800),
      dedupeKey: `${task.id}:${task.status}:${task.updated_at}`
    });
  }
  return findings;
}

export function runAgentHeartbeat(now = new Date()) {
  const tasks = listTaskHandoffs({ limit: 100 });
  const findings = evaluateAgentHeartbeat(tasks, now);
  const insert = sqlite.prepare(`INSERT OR IGNORE INTO agent_heartbeat_notifications
    (id,dedupe_key,handoff_id,severity,title,detail,created_at)
    VALUES (?,?,?,?,?,?,?)`);
  const save = sqlite.transaction((items: HeartbeatFinding[]) => {
    let created = 0;
    for (const item of items) {
      created += Number(insert.run(randomUUID(), item.dedupeKey, item.handoffId, item.severity, item.title, item.detail, now.toISOString()).changes > 0);
    }
    return created;
  });
  return { checked: tasks.length, findings: findings.length, notificationsCreated: save(findings), checkedAt: now.toISOString() };
}

export function listAgentHeartbeatNotifications(limit = 50) {
  return sqlite.prepare('SELECT * FROM agent_heartbeat_notifications ORDER BY created_at DESC LIMIT ?')
    .all(Math.max(1, Math.min(100, Math.floor(limit))));
}

export function markAgentHeartbeatNotificationRead(id: string): boolean {
  return sqlite.prepare('UPDATE agent_heartbeat_notifications SET read_at=COALESCE(read_at,?) WHERE id=?')
    .run(new Date().toISOString(), id).changes > 0;
}
