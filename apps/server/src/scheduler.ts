import { randomUUID } from 'node:crypto';
import { sqlite } from './db';

sqlite.exec(`
CREATE TABLE IF NOT EXISTS scheduled_tasks (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  scheduled_at TEXT NOT NULL,
  timezone TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('scheduled','delivered','cancelled')),
  created_at TEXT NOT NULL,
  delivered_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_scheduled_tasks_due ON scheduled_tasks(status, scheduled_at);
CREATE TABLE IF NOT EXISTS task_notifications (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL UNIQUE REFERENCES scheduled_tasks(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  note TEXT NOT NULL,
  created_at TEXT NOT NULL,
  read_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_task_notifications_created ON task_notifications(created_at DESC);
`);

export type ScheduledTask = {
  id: string; title: string; note: string; scheduled_at: string; timezone: string;
  status: 'scheduled' | 'delivered' | 'cancelled'; created_at: string; delivered_at: string | null;
};

function validTimezone(timezone: string): boolean {
  try { new Intl.DateTimeFormat('en-US', { timeZone: timezone }).format(); return true; }
  catch { return false; }
}

export function createScheduledTask(input: { title: string; note?: string; scheduledAt: string; timezone: string }): ScheduledTask {
  const title = input.title.trim().slice(0, 200);
  const note = (input.note || '').trim().slice(0, 2000);
  const scheduledAt = new Date(input.scheduledAt);
  if (!title) throw new Error('A reminder title is required.');
  if (!Number.isFinite(scheduledAt.getTime())) throw new Error('Choose a valid date and time.');
  if (scheduledAt.getTime() <= Date.now()) throw new Error('The reminder time must be in the future.');
  if (scheduledAt.getTime() > Date.now() + 366 * 24 * 60 * 60 * 1000) throw new Error('Reminders can be scheduled up to one year ahead.');
  if (!validTimezone(input.timezone)) throw new Error('Choose a valid IANA timezone.');
  const id = randomUUID(), now = new Date().toISOString();
  sqlite.prepare("INSERT INTO scheduled_tasks (id,title,note,scheduled_at,timezone,status,created_at) VALUES (?,?,?,?,?,'scheduled',?)")
    .run(id, title, note, scheduledAt.toISOString(), input.timezone, now);
  return getScheduledTask(id)!;
}

export function getScheduledTask(id: string): ScheduledTask | null {
  return (sqlite.prepare('SELECT * FROM scheduled_tasks WHERE id=?').get(id) as ScheduledTask | undefined) || null;
}

export function listScheduledTasks(limit = 100): ScheduledTask[] {
  return sqlite.prepare('SELECT * FROM scheduled_tasks ORDER BY CASE status WHEN \'scheduled\' THEN 0 WHEN \'delivered\' THEN 1 ELSE 2 END, scheduled_at ASC LIMIT ?')
    .all(Math.max(1, Math.min(200, Math.floor(limit)))) as ScheduledTask[];
}

export function cancelScheduledTask(id: string): ScheduledTask | null {
  const task = getScheduledTask(id);
  if (!task || task.status !== 'scheduled') return null;
  sqlite.prepare("UPDATE scheduled_tasks SET status='cancelled' WHERE id=? AND status='scheduled'").run(id);
  return getScheduledTask(id);
}

/**
 * Durable, idempotent delivery. Claim, status transition and inbox insert share
 * one SQLite transaction, so a crash cannot leave a delivered task without its
 * notification, and the UNIQUE task_id constraint prevents duplicate delivery.
 */
export function deliverDueScheduledTasks(now = new Date().toISOString()): number {
  const due = sqlite.prepare("SELECT id,title,note FROM scheduled_tasks WHERE status='scheduled' AND scheduled_at<=? ORDER BY scheduled_at ASC").all(now) as Array<{id:string;title:string;note:string}>;
  const deliver = sqlite.transaction((items: typeof due) => {
    let count = 0;
    for (const task of items) {
      const deliveredAt = new Date(now).toISOString();
      const changed = sqlite.prepare("UPDATE scheduled_tasks SET status='delivered',delivered_at=? WHERE id=? AND status='scheduled' AND scheduled_at<=?").run(deliveredAt, task.id, now);
      if (!changed.changes) continue;
      sqlite.prepare('INSERT OR IGNORE INTO task_notifications (id,task_id,title,note,created_at) VALUES (?,?,?,?,?)')
        .run(randomUUID(), task.id, task.title, task.note, deliveredAt);
      count++;
    }
    return count;
  });
  return deliver(due);
}

export function listTaskNotifications(limit = 50) {
  return sqlite.prepare('SELECT * FROM task_notifications ORDER BY created_at DESC LIMIT ?')
    .all(Math.max(1, Math.min(100, Math.floor(limit))));
}

export function markTaskNotificationRead(id: string): boolean {
  return sqlite.prepare('UPDATE task_notifications SET read_at=COALESCE(read_at,?) WHERE id=?').run(new Date().toISOString(), id).changes > 0;
}
