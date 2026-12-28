import { afterEach, describe, expect, it, vi } from 'vitest';
import { classifyAgentTask, registerAgentSpawn, resolveAgentModelProfile } from './agent-runtime';

describe('provider-independent agent policy', () => {
  it('classifies simple, research, implementation, review and deep research tasks', () => {
    expect(classifyAgentTask('Hello')).toBe('simple');
    expect(classifyAgentTask('Research competitors and compare sources')).toBe('research');
    expect(classifyAgentTask('Research the project and verify the evidence. Do not modify, create, delete, or execute any project files.')).toBe('research');
    expect(classifyAgentTask("I don't want to build a website; just research the available sources.")).toBe('research');
    expect(classifyAgentTask('Build and implement a report workflow')).toBe('implementation');
    expect(classifyAgentTask('Make a landing page for Redact Desk')).toBe('implementation');
    expect(classifyAgentTask('Build a landing page and test it')).toBe('implementation');
    expect(classifyAgentTask('Create a website for my business')).toBe('implementation');
    expect(classifyAgentTask('Design a dashboard for this project')).toBe('implementation');
    expect(classifyAgentTask('Write a script to automate this workflow')).toBe('implementation');
    expect(classifyAgentTask('What is a landing page?')).toBe('simple');
    expect(classifyAgentTask('Prepare my books for publication and update the portfolio books section')).toBe('publishing');
    expect(classifyAgentTask('Make this manuscript KDP-ready and proofread it')).toBe('publishing');
    expect(classifyAgentTask('What is KDP publishing?')).toBe('simple');
    expect(classifyAgentTask('Audit and verify the security changes')).toBe('review');
    expect(classifyAgentTask('Review and test the website')).toBe('review');
    expect(classifyAgentTask('Summarize findings', true)).toBe('deep-research');
  });
  it('keeps task classification tied to the user request, not injected context', () => {
    const userTask = 'Tell me a joke.';
    const injectedGuidance = 'Security review, verification, audit and critique are required system procedures.';
    expect(classifyAgentTask(userTask)).toBe('simple');
    // This documents why callers must classify before composing the agent prompt.
    expect(classifyAgentTask(`${injectedGuidance} ${userTask}`)).toBe('review');
  });

  it('keeps simple tasks on the coordinator and bounds specialist concurrency', () => {
    expect(resolveAgentModelProfile({ taskClass: 'simple' })).toMatchObject({ maxSpecialists: 0, maxConcurrentAgents: 1, reasoningEffort: 'low' });
    expect(resolveAgentModelProfile({ taskClass: 'research', requestedConcurrency: 99 })).toMatchObject({ maxSpecialists: 3, maxConcurrentAgents: 3 });
    expect(resolveAgentModelProfile({ taskClass: 'implementation', requestedConcurrency: 1 })).toMatchObject({ maxSpecialists: 1, maxConcurrentAgents: 1 });
    expect(resolveAgentModelProfile({ taskClass: 'publishing', requestedConcurrency: 99, requestedSpecialists: 99 })).toMatchObject({ maxSpecialists: 5, maxConcurrentAgents: 5, reasoningEffort: 'high', timeoutMs: 30 * 60_000 });
  });
  it('enforces a total specialist assignment budget without double-counting activity events', () => {
    const ids = new Set<string>();
    expect(registerAgentSpawn(ids, 'agent-1', 2)).toBe(true);
    expect(registerAgentSpawn(ids, 'agent-1', 2)).toBe(true);
    expect(registerAgentSpawn(ids, 'agent-2', 2)).toBe(true);
    expect(registerAgentSpawn(ids, 'agent-3', 2)).toBe(false);
    expect(ids.size).toBe(2);
    expect(registerAgentSpawn(new Set(), 'agent-1', 0)).toBe(false);
  });
  it('honors model overrides and caps configured timeouts', () => {
    expect(resolveAgentModelProfile({ taskClass: 'review', configuredModel: '  custom-model  ', configuredTimeoutMs: 99 * 60_000 })).toMatchObject({ model: 'custom-model', timeoutMs: 30 * 60_000 });
    expect(resolveAgentModelProfile({ taskClass: 'deep-research', configuredTimeoutMs: 10_000 }).timeoutMs).toBe(60_000);
  });
});


afterEach(() => vi.unstubAllEnvs());

describe('task-aware model economy policy', () => {
  it('uses the configured economical model for simple tasks when no owner profile overrides it', () => {
    vi.stubEnv('MYCOMIND_ECONOMICAL_MODEL', 'gpt-6-mini');
    const profile = resolveAgentModelProfile({ taskClass: 'simple' });
    expect(profile.model).toBe('gpt-6-mini');
    expect(profile.modelSelection).toBe('economical-config');
    expect(profile.reasoningEffort).toBe('low');
    expect(profile.maxSpecialists).toBe(0);
  });

  it('uses the configured quality model for deep research when no owner profile overrides it', () => {
    vi.stubEnv('MYCOMIND_QUALITY_MODEL', 'gpt-6-pro');
    const profile = resolveAgentModelProfile({ taskClass: 'deep-research' });
    expect(profile.model).toBe('gpt-6-pro');
    expect(profile.modelSelection).toBe('quality-config');
    expect(profile.reasoningEffort).toBe('high');
  });

  it('never overrides an explicitly configured owner profile model', () => {
    vi.stubEnv('MYCOMIND_ECONOMICAL_MODEL', 'gpt-6-mini');
    vi.stubEnv('MYCOMIND_QUALITY_MODEL', 'gpt-6-pro');
    const profile = resolveAgentModelProfile({ taskClass: 'simple', configuredModel: 'owner-selected-model' });
    expect(profile.model).toBe('owner-selected-model');
    expect(profile.modelSelection).toBe('owner-profile');
  });
});
