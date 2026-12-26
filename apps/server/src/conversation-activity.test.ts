import { describe, expect, it } from 'vitest';
import {
  beginConversationActivity,
  finishConversationActivity,
  publishConversationActivity,
  publishConversationFailure,
  readConversationActivity
} from './conversation-activity';

describe('conversation activity stream', () => {
  it('replays specialist, command and file events in sequence until completion', () => {
    const id = 'test-conversation-stream';
    beginConversationActivity(id);
    publishConversationActivity(id, {
      kind: 'agent_activity',
      payload: { action: 'spawn', agents: [{ id: 'a1', name: 'Developer', role: 'developer', status: 'working' }] }
    });
    publishConversationActivity(id, {
      kind: 'command',
      payload: { command: 'npm test', status: 'started' }
    });
    publishConversationActivity(id, {
      kind: 'file_change',
      payload: { changes: [{ path: 'src/App.tsx', kind: 'update' }] }
    });

    const running = readConversationActivity(id);
    expect(running.started).toBe(true);
    expect(running.finished).toBe(false);
    expect(running.events.map(event => event.kind)).toEqual(['agent_activity', 'command', 'file_change']);

    finishConversationActivity(id, { status: 'completed' });
    const completed = readConversationActivity(id, 2);
    expect(completed.finished).toBe(true);
    expect(completed.events.map(event => event.kind)).toEqual(['file_change', 'conversation.finished']);
    expect(JSON.parse(completed.events[1].payload_json)).toEqual({ status: 'completed' });
  });

  it('publishes actionable failures into the live conversation stream', () => {
    const id = 'test-conversation-failure';
    beginConversationActivity(id);
    publishConversationFailure(id, 'Provider authentication failed.');
    const snapshot = readConversationActivity(id);
    expect(snapshot.events).toHaveLength(1);
    expect(snapshot.events[0].kind).toBe('agent.error');
    expect(JSON.parse(snapshot.events[0].payload_json)).toEqual({ message: 'Provider authentication failed.' });
  });

  it('starts a fresh event sequence for a subsequent turn in the same conversation', () => {
    const id = 'test-conversation-reused';
    beginConversationActivity(id);
    publishConversationActivity(id, { kind: 'message', payload: { text: 'first turn' } });
    finishConversationActivity(id, { status: 'completed' });

    beginConversationActivity(id);
    publishConversationActivity(id, { kind: 'message', payload: { text: 'second turn' } });
    const current = readConversationActivity(id);
    expect(current.events).toHaveLength(1);
    expect(current.events[0].seq).toBe(1);
    expect(JSON.parse(current.events[0].payload_json)).toEqual({ text: 'second turn' });
    expect(current.finished).toBe(false);
  });
});
