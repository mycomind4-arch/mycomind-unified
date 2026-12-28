import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';

const env = vi.hoisted(() => {
  const dir = (process.env.TMPDIR || '/tmp') + '/mycomind-mission-runtime-' + process.pid + '-' + Date.now();
  process.env.MYCOMIND_HOME = dir;
  process.env.MYCOMIND_DB_PATH = dir + '/db.sqlite';
  return { dir };
});

import { sqlite } from './db';
import { createWorkspaceMission } from './workspace-mission-orchestrator';
void env;

import {
  getMissionArtifactContext, listMissionArtifacts, listMissionTaskExecutions,
  registerMissionArtifacts, resolveMissionSpecialist, startMissionTaskExecution,
  heartbeatMissionTaskExecution, finishMissionTaskExecution, verifyMissionArtifacts
} from './workspace-mission-runtime';

const missionIds: string[] = [];
const tempDirs: string[] = [];
afterEach(async () => {
  for (const id of missionIds.splice(0)) sqlite.prepare('DELETE FROM workspace_missions WHERE id=?').run(id);
  await Promise.all(tempDirs.splice(0).map(dir => rm(dir, { recursive: true, force: true })));
});
afterAll(() => sqlite.close());

function makeMission() {
  const id = 'mission-runtime-' + randomUUID();
  missionIds.push(id);
  return createWorkspaceMission({
    id, runId: 'run-' + id, projectId: 'project-' + id, objective: 'Exercise real mission artifacts and specialist dispatch records.',
    tasks: [
      { workspaceId: 'web-research', title: 'Research', objective: 'Collect source evidence.' },
      { workspaceId: 'development', title: 'Implement', objective: 'Use the verified research.', dependsOn: [0] }
    ]
  });
}

describe('workspace mission specialist runtime and artifacts', () => {
  it('resolves only real registered profiles or installed native roster roles', () => {
    expect(resolveMissionSpecialist({ workspaceId: 'development', title: 'Build', objective: 'Implement the feature.' }))
      .toMatchObject({ agentId: 'mycomind_developer', source: 'native-roster' });
    expect(resolveMissionSpecialist({ workspaceId: 'book-studio', title: 'Manuscript preparation', objective: 'Prepare the manuscript.' }))
      .toMatchObject({ agentId: 'book-copy-editor', source: 'registered-agent-profile' });
    expect(resolveMissionSpecialist({ workspaceId: 'media-studio', title: 'Produce media', objective: 'Render a video.' })).toBeNull();
  });

  it('persists specialist execution IDs, heartbeats, tool usage and completion mode', () => {
    const mission = makeMission();
    const task = mission.tasks[0];
    const assignment = resolveMissionSpecialist(task)!;
    const executionId = startMissionTaskExecution({ missionId: mission.id, taskId: task.id, attempt: 1, assignment, provider: 'codex' });
    heartbeatMissionTaskExecution(executionId, { kind: 'command', payload: { status: 'started' } });
    heartbeatMissionTaskExecution(executionId, { kind: 'file_change', payload: { changes: [{ path: 'notes.md' }] } });
    finishMissionTaskExecution({ executionId, status: 'completed', executionMode: 'native-specialist', provider: 'codex', sessionId: 'native-session-1' });
    expect(listMissionTaskExecutions(mission.id)).toMatchObject([
      { id: executionId, taskId: task.id, agentId: 'mycomind_researcher', status: 'completed', executionMode: 'native-specialist', toolCalls: 1, filesChanged: 1 }
    ]);
  });

  it('registers only real files inside the active project and exposes downstream consumers', async () => {
    const mission = makeMission();
    const root = await mkdtemp(join(tmpdir(), 'mycomind-mission-artifacts-'));
    tempDirs.push(root);
    await mkdir(join(root, 'research'), { recursive: true });
    await writeFile(join(root, 'research', 'findings.md'), '# Findings\n\nVerified source notes.\n');
    const artifacts = await registerMissionArtifacts({
      missionId: mission.id, taskId: mission.tasks[0].id, workspaceId: 'web-research',
      producingAgentId: 'mycomind_researcher', projectRoot: root,
      candidates: ['research/findings.md', '../outside.txt', 'missing.md']
    });
    expect(artifacts).toHaveLength(1);
    sqlite.prepare("UPDATE workspace_mission_tasks SET status='completed',result='Research file saved.' WHERE id=?").run(mission.tasks[0].id);
    expect(artifacts[0].consumers).toContain(mission.tasks[1].id);
    expect(artifacts[0].verificationStatus).toBe('verified');
    expect(getMissionArtifactContext(mission.id, mission.tasks[1].id)).toContain('research/findings.md');
    expect(listMissionArtifacts(mission.id)).toHaveLength(1);
    const verification = await verifyMissionArtifacts(mission.id, root);
    expect(verification.status).toBe('verified');
    expect(verification.evidence[0].kind).toBe('file-integrity');
  });

  it('never treats a text-only mission as an artifact-verified mission', async () => {
    const mission = makeMission();
    const root = await mkdtemp(join(tmpdir(), 'mycomind-mission-empty-'));
    tempDirs.push(root);
    const verification = await verifyMissionArtifacts(mission.id, root);
    expect(verification.status).toBe('unverified');
    expect(verification.summary).toMatch(/No actual project files/);
  });
});
