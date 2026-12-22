import { afterEach, describe, expect, it } from 'vitest';
import { sqlite } from './db';
import { cancelScheduledTask, createScheduledTask, deliverDueScheduledTasks, getScheduledTask, listTaskNotifications } from './scheduler';

const ids: string[] = [];
afterEach(() => {
  for (const id of ids.splice(0)) {
    sqlite.prepare('DELETE FROM task_notifications WHERE task_id=?').run(id);
    sqlite.prepare('DELETE FROM scheduled_tasks WHERE id=?').run(id);
  }
});

describe('native persistent scheduler', () => {
  it('creates a future reminder and validates timezone/date', () => {
    const task = createScheduledTask({
      title: 'scheduler test',
      note: 'durable note',
      scheduledAt: new Date(Date.now() + 60_000).toISOString(),
      timezone: 'America/Los_Angeles'
    });
    ids.push(task.id);
    expect(task.status).toBe('scheduled');
    expect(task.timezone).toBe('America/Los_Angeles');
    expect(() => createScheduledTask({ title: 'bad timezone', scheduledAt: new Date(Date.now() + 60_000).toISOString(), timezone: 'Mars/Olympus' })).toThrow(/timezone/i);
    expect(() => createScheduledTask({ title: 'past', scheduledAt: new Date(Date.now() - 60_000).toISOString(), timezone: 'UTC' })).toThrow(/future/i);
  });

  it('delivers a due reminder exactly once and stores its notification atomically', () => {
    const task = createScheduledTask({ title: 'deliver once', note: 'test body', scheduledAt: new Date(Date.now() + 60_000).toISOString(), timezone: 'UTC' });
    ids.push(task.id);
    const dueAt = new Date(Date.now() + 120_000).toISOString();
    expect(deliverDueScheduledTasks(dueAt)).toBe(1);
    expect(getScheduledTask(task.id)?.status).toBe('delivered');
    const notifications = listTaskNotifications(100) as Array<{ task_id: string; title: string; note: string }>;
    expect(notifications.filter(n => n.task_id === task.id)).toHaveLength(1);
    expect(notifications.find(n => n.task_id === task.id)).toMatchObject({ title: 'deliver once', note: 'test body' });
    expect(deliverDueScheduledTasks(dueAt)).toBe(0);
    expect((listTaskNotifications(100) as Array<{ task_id: string }>).filter(n => n.task_id === task.id)).toHaveLength(1);
  });

  it('does not deliver a cancelled reminder', () => {
    const task = createScheduledTask({ title: 'cancel me', scheduledAt: new Date(Date.now() + 60_000).toISOString(), timezone: 'UTC' });
    ids.push(task.id);
    expect(cancelScheduledTask(task.id)?.status).toBe('cancelled');
    expect(deliverDueScheduledTasks(new Date(Date.now() + 120_000).toISOString())).toBe(0);
    expect(getScheduledTask(task.id)?.status).toBe('cancelled');
  });
});
