import { describe, expect, it } from 'vitest';
import { buildAgentTriadContext, createAgentTriadState } from './agent-triad';

describe('MycoMind Soul / Heart / Brain triad', () => {
  it('keeps integrity constant while adapting motivation and cognition to the task', () => {
    const ordinary = createAgentTriadState('Fix a typo in this paragraph.');
    const ambitious = createAgentTriadState('Invent an extraordinary experimental architecture to investigate an unknown problem and discover emergent properties.');
    expect(ordinary.soul.integrityPriority).toBe(1);
    expect(ambitious.soul.integrityPriority).toBe(1);
    expect(ambitious.heart.curiosity).toBeGreaterThan(ordinary.heart.curiosity);
    expect(ambitious.brain.modes).toContain('diverge');
    expect(ambitious.emergent.synthesisInvitation).toBe(true);
  });
  it('responds to blocked work with persistence and recovery thinking', () => {
    const state = createAgentTriadState('The build failed and the task is blocked. Diagnose and recover.');
    expect(state.heart.persistence).toBeGreaterThan(0.9);
    expect(state.brain.modes).toContain('recover');
    expect(state.brain.modes).toContain('verify');
  });
  it('does not force emergent experiments on simple work', () => {
    const state = createAgentTriadState('Rename this variable.');
    expect(state.emergent.synthesisInvitation).toBe(false);
    expect(state.emergent.experimentBudget).toBe(0);
  });
  it('explains the triad as operational guidance without claiming human emotions', () => {
    const context = buildAgentTriadContext('Create an experimental learning system to investigate an unknown problem.');
    expect(context).toContain('MYCOMIND TRIAD');
    expect(context).toContain('not claims of human feelings');
    expect(context).toContain('falsifiable test');
  });
});
