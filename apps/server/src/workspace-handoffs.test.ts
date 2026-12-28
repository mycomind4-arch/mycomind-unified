import { describe, it, expect } from 'vitest';
import { saveWorkspaceHandoff, listWorkspaceHandoffs, buildWorkspaceHandoffContext } from './workspace-handoffs';
import { WORKSPACE_CONTRACT_VERSION } from '../../../packages/shared/src/workspace-contract';
import { randomUUID } from 'node:crypto';
const projectId = 'test-' + randomUUID();
const context = () => ({ contractVersion: WORKSPACE_CONTRACT_VERSION, workspaceId: 'book-studio', missionId: 'mission-1', projectId, conversationId: 'conversation-1', objective: 'Prepare manuscript', lifecycle: 'active', artifacts: [{id:'draft',kind:'document',name:'Draft'}], decisions: ['Use existing draft'], updatedAt: new Date().toISOString() });
describe('workspace handoffs', () => {
  it('persists a scoped transfer and exposes it to the coordinator', () => {
    const h = saveWorkspaceHandoff('web-research', 'book-studio', context());
    expect(listWorkspaceHandoffs(projectId, 'conversation-1')[0]).toEqual(h);
    expect(listWorkspaceHandoffs(projectId, 'other')).toEqual([]);
    expect(listWorkspaceHandoffs('other', 'conversation-1')).toEqual([]);
    expect(buildWorkspaceHandoffContext(projectId, 'conversation-1')).toContain('Use existing draft');
  });
  it('carries three representative missions across multiple workspace stages', () => {
    const scenarios = [
      { missionId: 'publish-book', stages: ['web-research', 'book-studio', 'marketing'], objective: 'Prepare and launch a researched book' },
      { missionId: 'build-app', stages: ['development', 'browser', 'live-preview'], objective: 'Build and verify an application' },
      { missionId: 'produce-media', stages: ['soundscape', 'media-studio', 'marketing'], objective: 'Produce and package a soundscape release' },
    ];
    for (const scenario of scenarios) {
      const scopedProject = projectId + '-' + scenario.missionId;
      for (let index = 1; index < scenario.stages.length; index += 1) {
        const sourceWorkspace = scenario.stages[index - 1];
        const targetWorkspace = scenario.stages[index];
        const payload = {
          ...context(), workspaceId: targetWorkspace, missionId: scenario.missionId,
          projectId: scopedProject, objective: scenario.objective,
          artifacts: [{ id: scenario.missionId + '-artifact', kind: 'deliverable', name: 'Verified intermediate output' }],
          decisions: ['Reuse verified output from the previous workspace'],
        };
        saveWorkspaceHandoff(sourceWorkspace, targetWorkspace, payload);
      }
      const serialized = buildWorkspaceHandoffContext(scopedProject, 'conversation-1');
      expect(serialized).toContain(scenario.missionId);
      expect(serialized).toContain(scenario.objective);
      expect(serialized).toContain('Verified intermediate output');
      expect(listWorkspaceHandoffs(scopedProject, 'conversation-1')).toHaveLength(2);
    }
  });
  it('rejects invalid or mismatched transfers', () => {
    expect(() => saveWorkspaceHandoff('unknown', 'book-studio', context())).toThrow();
    expect(() => saveWorkspaceHandoff('book-studio', 'book-studio', context())).toThrow();
    expect(() => saveWorkspaceHandoff('web-research', 'marketing', context())).toThrow();
    expect(() => saveWorkspaceHandoff('web-research', 'book-studio', {...context(), projectId:null})).toThrow();
  });
});
