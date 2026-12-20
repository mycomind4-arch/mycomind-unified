import { describe, expect, it } from 'vitest';
import { mapCodexEvent } from './codex';
import type { ThreadEvent } from '@openai/codex-sdk';

describe('Codex specialist activity mapping', () => {
  it('maps current sub_agent_activity lifecycle events into workspace activity', () => {
    const event = {
      type: 'item.completed',
      item: {
        id: 'activity-1',
        type: 'sub_agent_activity',
        kind: 'started',
        agent_thread_id: 'child-thread-12345',
        agent_path: '/root/researcher',
        model: 'gpt-5.6-luna',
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
          model: 'gpt-5.6-luna',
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
