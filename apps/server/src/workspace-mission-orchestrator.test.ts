import { randomUUID } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import { sqlite } from './db';
import {
  createWorkspaceMission, getWorkspaceMission, planWorkspaceMission,
  MissionCapabilityUnavailableError, recordWorkspaceMissionVerification, runWorkspaceMission
} from './workspace-mission-orchestrator';

const createdIds: string[] = [];
function create(tasks: Array<{ workspaceId: 'web-research' | 'book-studio' | 'development'; title: string; objective: string; dependsOn?: number[] }>) {
  const id = 'mission-test-' + randomUUID();
  createdIds.push(id);
  return createWorkspaceMission({
    id, runId: 'run-' + id, projectId: 'project-' + id, conversationId: 'conversation-' + id,
    objective: 'Test a durable multi-workspace mission', tasks
  });
}
afterEach(() => {
  for (const id of createdIds.splice(0)) sqlite.prepare('DELETE FROM workspace_missions WHERE id=?').run(id);
});

describe('persistent workspace mission orchestration', () => {
  it('plans real multi-stage book, application and creative workflows', () => {
    expect(planWorkspaceMission('Get this book ready for publication')?.map(task => task.workspaceId))
      .toEqual(['web-research', 'book-studio', 'book-studio']);
    expect(planWorkspaceMission('Build and test this web application')?.map(task => task.workspaceId))
      .toEqual(['development', 'browser', 'live-preview']);
    expect(planWorkspaceMission('Produce a video and prepare the marketing campaign')?.map(task => task.workspaceId))
      .toEqual(['web-research', 'media-studio', 'marketing']);
    expect(planWorkspaceMission('What is the weather?')).toBeNull();
  });

  it('dispatches dependency-ordered stages and passes completed outputs downstream', async () => {
    const mission = create([
      { workspaceId: 'web-research', title: 'Research', objective: 'Collect evidence.' },
      { workspaceId: 'book-studio', title: 'Prepare', objective: 'Use research.', dependsOn: [0] },
      { workspaceId: 'book-studio', title: 'Quality check', objective: 'Inspect prepared work.', dependsOn: [1] }
    ]);
    const order: string[] = [];
    const result = await runWorkspaceMission({
      missionId: mission.id,
      execute: async (task, prior) => {
        order.push(task.title);
        if (task.sequence === 1) expect(prior[0]?.result).toBe('Evidence collected.');
        if (task.sequence === 2) expect(prior).toHaveLength(2);
        return task.sequence === 0 ? 'Evidence collected.' : task.title + ' output.';
      }
    });
    expect(order).toEqual(['Research', 'Prepare', 'Quality check']);
    expect(result.status).toBe('awaiting_verification');
    expect(result.verificationStatus).toBe('unverified');
    expect(result.tasks.every(task => task.status === 'completed')).toBe(true);
    expect(recordWorkspaceMissionVerification(mission.id, 'verified', 'Independent checks passed.').status).toBe('verified');
  });

  it('resumes an interrupted running stage without repeating completed stages', async () => {
    const mission = create([
      { workspaceId: 'web-research', title: 'Research', objective: 'Collect evidence.' },
      { workspaceId: 'development', title: 'Build', objective: 'Use evidence.', dependsOn: [0] }
    ]);
    sqlite.prepare("UPDATE workspace_mission_tasks SET status='completed',result='Already done.' WHERE id=?").run(mission.tasks[0].id);
    sqlite.prepare("UPDATE workspace_mission_tasks SET status='running',attempts=1 WHERE id=?").run(mission.tasks[1].id);
    const executed: string[] = [];
    const result = await runWorkspaceMission({
      missionId: mission.id, recoverRunning: true,
      execute: async task => { executed.push(task.title); return 'Recovered and checked.'; }
    });
    expect(executed).toEqual(['Build']);
    expect(result.status).toBe('awaiting_verification');
    expect(result.tasks[0].result).toBe('Already done.');
    expect(result.tasks[1].attempts).toBe(2);
  });

  it('retries a failed stage on explicit resume and never marks an empty result complete', async () => {
    const mission = create([{ workspaceId: 'web-research', title: 'Research', objective: 'Collect evidence.' }, { workspaceId: 'book-studio', title: 'Prepare', objective: 'Use evidence.', dependsOn: [0] }]);
    await expect(runWorkspaceMission({ missionId: mission.id, execute: async task => task.sequence === 0 ? 'Evidence.' : Promise.reject(new Error('provider interrupted')) })).rejects.toThrow('provider interrupted');
    const failed = getWorkspaceMission(mission.id)!;
    expect(failed.tasks[1].status).toBe('failed');
    const resumed = await runWorkspaceMission({ missionId: mission.id, execute: async () => 'Recovered output.' });
    expect(resumed.status).toBe('awaiting_verification');
    expect(resumed.tasks.every(task => task.status === 'completed')).toBe(true);
  });

  it('rejects invalid dependency graphs and reuses the same durable mission for an idempotent run id', () => {
    const mission = create([{ workspaceId: 'web-research', title: 'Research', objective: 'Collect evidence.' }, { workspaceId: 'book-studio', title: 'Prepare', objective: 'Use evidence.', dependsOn: [0] }]);
    expect(() => createWorkspaceMission({
      runId: mission.runId + '-invalid', projectId: mission.projectId, objective: 'Invalid',
      tasks: [{ workspaceId: 'book-studio', title: 'Bad dependency', objective: 'Bad', dependsOn: [1] }, { workspaceId: 'web-research', title: 'Later', objective: 'Later' }]
    })).toThrow('invalid dependency');
    const duplicate = createWorkspaceMission({
      id: 'different-id', runId: mission.runId, projectId: mission.projectId, conversationId: mission.conversationId,
      objective: 'Duplicate', tasks: [{ workspaceId: 'web-research', title: 'Other', objective: 'Other' }, { workspaceId: 'book-studio', title: 'Other 2', objective: 'Other 2' }]
    });
    expect(duplicate.id).toBe(mission.id);
    expect(duplicate.tasks).toHaveLength(2);
  });
  it('runs independent tasks in parallel without claiming two writers for the same workspace', async () => {
    const mission = create([
      { workspaceId: 'web-research', title: 'Research A', objective: 'Collect evidence A.' },
      { workspaceId: 'development', title: 'Research B', objective: 'Collect evidence B.' }
    ]);
    let active = 0;
    let peak = 0;
    const result = await runWorkspaceMission({
      missionId: mission.id, maxConcurrency: 2,
      execute: async task => {
        active++;
        peak = Math.max(peak, active);
        await new Promise(resolve => setTimeout(resolve, 20));
        active--;
        return task.title + ' complete.';
      }
    });
    expect(peak).toBe(2);
    expect(result.status).toBe('awaiting_verification');
  });

  it('records unavailable specialist capabilities as blocked rather than failed or fabricated', async () => {
    const mission = create([
      { workspaceId: 'web-research', title: 'Research', objective: 'Collect evidence.' },
      { workspaceId: 'development', title: 'Unsupported specialist', objective: 'Use a missing agent.', dependsOn: [0] }
    ]);
    await expect(runWorkspaceMission({
      missionId: mission.id,
      execute: async task => {
        if (task.sequence === 1) throw new MissionCapabilityUnavailableError('No matching executable specialist exists.');
        return 'Research completed.';
      }
    })).rejects.toThrow('No matching executable specialist');
    const blocked = getWorkspaceMission(mission.id)!;
    expect(blocked.status).toBe('blocked');
    expect(blocked.tasks[1].status).toBe('blocked');
    expect(blocked.tasks[1].error).toContain('No matching executable specialist');
  });

  it('does not recover a task whose heartbeat is still fresh', async () => {
    const mission = create([{ workspaceId: 'web-research', title: 'Research', objective: 'Collect evidence.' }, { workspaceId: 'development', title: 'Build', objective: 'Use evidence.', dependsOn: [0] }]);
    sqlite.prepare("UPDATE workspace_mission_tasks SET status='completed',result='Already done.' WHERE id=?").run(mission.tasks[0].id);
    sqlite.prepare("UPDATE workspace_mission_tasks SET status='running',attempts=1,started_at=?,heartbeat_at=? WHERE id=?")
      .run(new Date().toISOString(), new Date().toISOString(), mission.tasks[1].id);
    const result = await runWorkspaceMission({ missionId: mission.id, recoverRunning: true, execute: async () => 'Should not run.' });
    expect(result.status).toBe('active');
    expect(result.tasks[1].status).toBe('running');
    expect(result.tasks[1].attempts).toBe(1);
  });

});
