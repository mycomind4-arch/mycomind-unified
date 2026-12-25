import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

const env = vi.hoisted(() => {
  const dir = (process.env.TMPDIR || '/tmp') + '/mycomind-agent-performance-' + process.pid + '-' + Date.now();
  process.env.MYCOMIND_HOME = dir;
  process.env.MYCOMIND_DB_PATH = dir + '/db.sqlite';
  return { dir };
});
import { sqlite } from './db';
import { createAgentProfile } from './agents/agent-config';
import { createConversation } from './ai-provider';
import { buildAgentImprovementSignals, finishAgentRun, getAgentPerformanceSummary, listAgentRunMetrics, recordAgentFeedback, recordAgentRunEvent, startAgentRun } from './agent-performance';

beforeEach(() => { sqlite.prepare('DELETE FROM agent_feedback').run(); sqlite.prepare('DELETE FROM agent_runs').run(); sqlite.prepare("DELETE FROM agents WHERE id LIKE 'agent-%'").run(); });
afterAll(() => sqlite.close());

describe('agent performance telemetry and improvement signals', () => {
  it('records task outcomes, provider, duration, specialist and file activity', () => {
    const agent = createAgentProfile({
      name: 'Telemetry Researcher', description: 'Researches and validates evidence.',
      systemPrompt: 'You are a telemetry test researcher. Preserve evidence and report uncertainty.',
      role: 'research'
    });
    const conversation = createConversation('Metrics thread', agent.id);
    const runId = startAgentRun({ agentId: agent.id, conversationId: conversation.id, provider: 'codex', model: 'gpt-6-luna', taskClass: 'research', maxConcurrentAgents: 2, maxSpecialists: 1 });
    recordAgentRunEvent(runId, { kind: 'agent_activity', payload: { agents: [{ id: 'specialist-1', name: 'Researcher', role: 'research', status: 'working' }] } });
    recordAgentRunEvent(runId, { kind: 'agent_activity', payload: { agents: [{ id: 'specialist-1', name: 'Researcher', role: 'research', status: 'completed' }] } });
    recordAgentRunEvent(runId, { kind: 'command', payload: { status: 'started' } });
    recordAgentRunEvent(runId, { kind: 'file_change', payload: { changes: [{ path: 'report.md' }, { path: 'sources.md' }] } });
    finishAgentRun(runId, { status: 'succeeded', provider: 'codex', model: 'gpt-6-luna', durationMs: 125000 });
    const metrics = listAgentRunMetrics(agent.id, 30);
    expect(metrics.summary).toMatchObject({ totalRuns: 1, successfulRuns: 1, failedRuns: 0, specialistsSpawned: 1, toolCalls: 1, filesChanged: 2 });
    expect(metrics.recentRuns[0]).toMatchObject({ id: runId, provider: 'codex', status: 'succeeded', duration_ms: 125000 });
    expect(getAgentPerformanceSummary(30).some((row: any) => row.id === agent.id && row.totalRuns === 1)).toBe(true);
    sqlite.prepare('DELETE FROM conversations WHERE id=?').run(conversation.id);
    sqlite.prepare('DELETE FROM agents WHERE id=?').run(agent.id);
  });

  it('records owner feedback and produces advisory improvement signals without changing the profile', () => {
    const agent = createAgentProfile({
      name: 'Quality Reviewer', description: 'Reviews task outcomes and reports defects.',
      systemPrompt: 'You are a quality reviewer. Verify results and report uncertainty.',
      role: 'reviewer'
    });
    const conversation = createConversation('Feedback thread', agent.id);
    const runIds: string[] = [];
    for (let i = 0; i < 4; i++) {
      const runId = startAgentRun({ agentId: agent.id, conversationId: conversation.id, provider: 'antigravity', taskClass: 'verification', maxConcurrentAgents: 1, maxSpecialists: 0 });
      runIds.push(runId);
      if (i < 2) recordAgentRunEvent(runId, { kind: 'error', payload: { message: 'Provider rate limit exceeded' } });
      finishAgentRun(runId, { status: i < 2 ? 'failed' : 'succeeded', provider: 'antigravity', durationMs: 80000, error: i < 2 ? 'Provider rate limit exceeded' : null });
    }
    const feedback = recordAgentFeedback({ agentId: agent.id, runId: runIds[0], rating: 1, category: 'accuracy', note: 'Needs stronger source checks.' });
    const updatedFeedback = recordAgentFeedback({ agentId: agent.id, runId: runIds[0], rating: 2, category: 'accuracy', note: 'Source checks improved.' });
    expect((updatedFeedback as any).id).toBe((feedback as any).id);
    expect((updatedFeedback as any).rating).toBe(2);
    const signals = buildAgentImprovementSignals(agent.id, 30);
    expect(signals.signals.some(signal => signal.source === 'failure_rate' && signal.priority === 'high')).toBe(true);
    expect(signals.signals.some(signal => signal.source === 'owner_feedback:accuracy')).toBe(true);
    expect(signals.signals.some(signal => signal.source === 'delegation')).toBe(false);
    expect(agent.version).toBe(1);
    expect(agent.systemPrompt).toContain('Verify results');
    sqlite.prepare('DELETE FROM conversations WHERE id=?').run(conversation.id);
    sqlite.prepare('DELETE FROM agent_feedback WHERE agent_id=?').run(agent.id);
    sqlite.prepare('DELETE FROM agent_runs WHERE agent_id=?').run(agent.id);
    sqlite.prepare('DELETE FROM agents WHERE id=?').run(agent.id);
  });
});
