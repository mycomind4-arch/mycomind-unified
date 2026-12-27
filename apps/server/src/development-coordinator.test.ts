import Database from 'better-sqlite3';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDevelopmentCoordinator } from './development-coordinator';

describe('multi-conversation development coordinator', () => {
  let db: Database.Database;
  let coordinator: ReturnType<typeof createDevelopmentCoordinator>;

  beforeEach(() => {
    db = new Database(':memory:');
    db.exec("CREATE TABLE projects (id TEXT PRIMARY KEY, path TEXT NOT NULL); INSERT INTO projects VALUES ('project-a','/tmp/project-a'),('project-b','/tmp/project-b')");
    coordinator = createDevelopmentCoordinator(db);
  });
  afterEach(() => db.close());

  const register = (workerLabel: string, projectId = 'project-a') =>
    coordinator.registerSession({ projectId, workerLabel, conversationRef: workerLabel + ' conversation' });

  it('persists session/task/lease records and returns a recoverable task packet', () => {
    const session = register('Builder');
    const task = coordinator.createTask({
      projectId: 'project-a', title: 'Implement API', assignedSessionId: session.id,
      acceptanceCriteria: ['Typecheck passes', 'Lease conflict tests pass']
    });
    const packet = coordinator.getTaskPacket('project-a', task.id, session.id);
    expect(packet.task.acceptanceCriteria).toEqual(['Typecheck passes', 'Lease conflict tests pass']);
    expect(packet.instructions.join(' ')).toContain('independent review');
    expect(coordinator.getSnapshot('project-a').sessions).toHaveLength(1);
  });

  it('allows concurrent sessions to claim independent tasks and non-overlapping files', () => {
    const one = register('Worker one');
    const two = register('Worker two');
    const taskOne = coordinator.createTask({ projectId: 'project-a', title: 'API' });
    const taskTwo = coordinator.createTask({ projectId: 'project-a', title: 'UI' });
    expect(coordinator.claimTask('project-a', taskOne.id, one.id).assigned_session_id).toBe(one.id);
    expect(coordinator.claimTask('project-a', taskTwo.id, two.id).assigned_session_id).toBe(two.id);
    expect(coordinator.acquireLease({ projectId: 'project-a', sessionId: one.id, path: 'apps/server/src', ttlSeconds: 90 }).path).toBe('apps/server/src');
    expect(coordinator.acquireLease({ projectId: 'project-a', sessionId: two.id, path: 'apps/web/src', ttlSeconds: 90 }).path).toBe('apps/web/src');
  });

  it('rejects overlapping file and directory leases in either direction', () => {
    const one = register('One');
    const two = register('Two');
    coordinator.acquireLease({ projectId: 'project-a', sessionId: one.id, path: 'apps/server/src' });
    expect(() => coordinator.acquireLease({ projectId: 'project-a', sessionId: two.id, path: 'apps/server/src/app.ts' }))
      .toThrow(/already leased/);
    expect(() => coordinator.acquireLease({ projectId: 'project-a', sessionId: two.id, path: 'apps/server' }))
      .toThrow(/already leased/);
  });

  it('allows the same session to renew its exact lease but not overlapping subpaths', () => {
    const session = register('Owner');
    const first = coordinator.acquireLease({ projectId: 'project-a', sessionId: session.id, path: 'src/app.ts' });
    const renewed = coordinator.acquireLease({ projectId: 'project-a', sessionId: session.id, path: 'src/app.ts', purpose: 'Renewed' });
    expect(renewed.id).toBe(first.id);
    expect(renewed.purpose).toBe('Renewed');
    expect(() => coordinator.acquireLease({ projectId: 'project-a', sessionId: session.id, path: 'src/app.ts/child' })).toThrow(/already leased/);
  });

  it('rejects traversal, absolute, secret, Git and generated paths', () => {
    const session = register('Safe worker');
    for (const path of ['../outside', '/tmp/file', 'src/../secret', '.env', '.env.local', '.git/config', 'node_modules/pkg', 'src/credentials.json']) {
      expect(() => coordinator.acquireLease({ projectId: 'project-a', sessionId: session.id, path })).toThrow();
    }
  });

  it('does not let one session claim another session task or release its lease', () => {
    const one = register('One');
    const two = register('Two');
    const task = coordinator.createTask({ projectId: 'project-a', title: 'Private task', assignedSessionId: one.id });
    expect(() => coordinator.claimTask('project-a', task.id, two.id)).toThrow(/not available/);
    const lease = coordinator.acquireLease({ projectId: 'project-a', sessionId: one.id, path: 'src/private.ts' });
    expect(coordinator.releaseLease('project-a', two.id, lease.id)).toBe(false);
    expect(coordinator.listLeases('project-a')).toHaveLength(1);
  });

  it('isolates coordination state by project', () => {
    const session = register('Project A worker');
    expect(() => coordinator.getSession('project-b', session.id)).toThrow(/not found/);
    expect(coordinator.getSnapshot('project-b').sessions).toHaveLength(0);
    expect(() => coordinator.createTask({ projectId: 'missing-project', title: 'No access' })).toThrow(/Project not found/);
  });

  it('expires leases after their TTL and makes them reclaimable', () => {
    const one = register('One');
    const two = register('Two');
    const lease = coordinator.acquireLease({ projectId: 'project-a', sessionId: one.id, path: 'src/leased.ts', ttlSeconds: 15 });
    db.prepare('UPDATE development_file_leases SET expires_at=? WHERE id=?').run('2000-01-01T00:00:00.000Z', lease.id);
    expect(coordinator.acquireLease({ projectId: 'project-a', sessionId: two.id, path: 'src/leased.ts' }).session_id).toBe(two.id);
  });

  it('releases all file leases when a session is paused and blocks paused heartbeats', () => {
    const session = register('Worker');
    coordinator.acquireLease({ projectId: 'project-a', sessionId: session.id, path: 'src/a.ts' });
    coordinator.updateSession('project-a', session.id, 'paused');
    expect(coordinator.listLeases('project-a')).toHaveLength(0);
    expect(() => coordinator.heartbeat('project-a', session.id)).toThrow(/active sessions/);
  });

  it('rejects updates from a session that does not own the task', () => {
    const owner = register('Owner');
    const stranger = register('Stranger');
    const task = coordinator.createTask({ projectId: 'project-a', title: 'Assigned', assignedSessionId: owner.id });
    expect(() => coordinator.updateTask('project-a', task.id, stranger.id, { status: 'completed' })).toThrow(/assigned session/);
  });
});
