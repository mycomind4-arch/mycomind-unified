import { afterEach, describe, expect, it, vi } from 'vitest';
import { mapCodexEvent, resolveCodexTaskClass, resolveSubagentModel } from './codex';
import type { ThreadEvent } from '@openai/codex-sdk';

describe('Codex specialist runtime', () => {
  it('uses the raw coordinator task class instead of words in its composed context', () => {
    const composedPrompt = 'MycoMind internal security review and verification instructions. User request: Tell me a joke.';
    expect(resolveCodexTaskClass(composedPrompt, { taskClass: 'simple' })).toBe('simple');
    expect(resolveCodexTaskClass('Audit the project security controls')).toBe('review');
    expect(resolveCodexTaskClass('Research competitors', { researchMode: true })).toBe('deep-research');
  });

  it('defaults routine specialists to the current efficient model and honors explicit overrides', () => {
    expect(resolveSubagentModel(undefined)).toBe('gpt-6-luna');
    expect(resolveSubagentModel('  ')).toBe('gpt-6-luna');
    expect(resolveSubagentModel('gpt-6.1-terra')).toBe('gpt-6.1-terra');
  });

  it('maps current sub_agent_activity lifecycle events into workspace activity', () => {
    const event = {
      type: 'item.completed',
      item: {
        id: 'activity-1',
        type: 'sub_agent_activity',
        kind: 'started',
        agent_thread_id: 'child-thread-12345',
        agent_path: '/root/researcher',
        model: 'gpt-6-luna',
        reasoning_effort: 'low'
      }
    } as unknown as ThreadEvent;

    expect(mapCodexEvent(event)).toEqual({
      kind: 'agent_activity',
      payload: {
        action: 'started',
        agents: [{
          id: 'child-thread-12345',
          name: 'researcher',
          role: '/root/researcher',
          status: 'working',
          model: 'gpt-6-luna',
          reasoningEffort: 'low'
        }]
      }
    });
  });

  it('maps specialist completion without inventing a child identifier', () => {
    const event = {
      type: 'item.completed',
      item: {
        id: 'activity-2',
        type: 'sub_agent_activity',
        kind: 'completed',
        agent_thread_id: 'child-thread-12345',
        agent_path: '/root/reviewer'
      }
    } as unknown as ThreadEvent;

    expect(mapCodexEvent(event)).toMatchObject({
      kind: 'agent_activity',
      payload: {
        action: 'completed',
        agents: [{ id: 'child-thread-12345', name: 'reviewer', status: 'completed' }]
      }
    });
  });
});


describe('subagent model economy policy', () => {
  it('uses configured economy/quality aliases only when no explicit subagent model is set', () => {
    vi.stubEnv('MYCOMIND_ECONOMICAL_MODEL', 'gpt-6-mini');
    vi.stubEnv('MYCOMIND_QUALITY_MODEL', 'gpt-6-pro');
    expect(resolveSubagentModel(undefined, 'implementation')).toBe('gpt-6-mini');
    expect(resolveSubagentModel(undefined, 'deep-research')).toBe('gpt-6-pro');
    expect(resolveSubagentModel('owner-specialist-model', 'deep-research')).toBe('owner-specialist-model');
  });
  afterEach(() => vi.unstubAllEnvs());
});

describe('Codex incremental answer events', () => {
  it('streams partial/final answer snapshots but never exposes commentary as user text', () => {
    const partial = mapCodexEvent({ type: 'item.updated', item: { id: 'message-1', type: 'agent_message', text: 'The answer is', phase: 'partial_answer' } } as Parameters<typeof mapCodexEvent>[0]);
    expect(partial).toEqual({ kind: 'message_partial', payload: { text: 'The answer is' } });
    const commentary = mapCodexEvent({ type: 'item.updated', item: { id: 'message-2', type: 'agent_message', text: 'Internal commentary', phase: 'commentary' } } as Parameters<typeof mapCodexEvent>[0]);
    expect(commentary).toBeNull();
    const final = mapCodexEvent({ type: 'item.completed', item: { id: 'message-1', type: 'agent_message', text: 'The answer is complete.', phase: 'final_answer' } } as Parameters<typeof mapCodexEvent>[0]);
    expect(final).toEqual({ kind: 'message', payload: { text: 'The answer is complete.' } });
  });
});
