import type { AdapterEvent } from './agents/fake';

export type ConversationActivityEvent = {
  seq: number;
  kind: string;
  payload_json: string;
};
type ActivityState = {
  events: ConversationActivityEvent[];
  started: boolean;
  finished: boolean;
  lastSeq: number;
};
const states = new Map<string, ActivityState>();

function stateFor(id: string): ActivityState {
  let state = states.get(id);
  if (!state) {
    state = { events: [], started: false, finished: false, lastSeq: 0 };
    states.set(id, state);
  }
  return state;
}

function append(id: string, kind: string, payload: unknown): void {
  const state = stateFor(id);
  const event = { seq: ++state.lastSeq, kind, payload_json: JSON.stringify(payload) };
  state.events.push(event);
  if (state.events.length > 500) state.events.splice(0, state.events.length - 500);
}

export function beginConversationActivity(id: string): void {
  const state = stateFor(id);
  state.events = [];
  state.started = true;
  state.finished = false;
  state.lastSeq = 0;
  // Keep this process-local replay buffer bounded across conversations.
  if (states.size > 100) {
    for (const [key, value] of states) {
      if (key !== id && value.finished) states.delete(key);
      if (states.size <= 100) break;
    }
  }
}

export function publishConversationActivity(id: string, event: AdapterEvent): void {
  append(id, event.kind === 'error' ? 'agent.error' : event.kind, event.payload);
}

export function publishConversationFailure(id: string, message: string): void {
  append(id, 'agent.error', { message: message.slice(0, 2000) });
}

export function finishConversationActivity(id: string, payload: { status: 'completed' | 'failed' | 'cancelled' }): void {
  const state = stateFor(id);
  append(id, 'conversation.finished', payload);
  state.finished = true;
}

export function readConversationActivity(id: string, after = 0): {
  events: ConversationActivityEvent[];
  started: boolean;
  finished: boolean;
  lastSeq: number;
} {
  const state = stateFor(id);
  return {
    events: state.events.filter(event => event.seq > after),
    started: state.started,
    finished: state.finished,
    lastSeq: state.lastSeq
  };
}
