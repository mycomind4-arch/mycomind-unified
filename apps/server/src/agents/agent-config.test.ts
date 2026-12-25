import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

const env = vi.hoisted(() => {
  const dir = (process.env.TMPDIR || '/tmp') + '/mycomind-agent-config-' + process.pid + '-' + Date.now();
  process.env.MYCOMIND_HOME = dir;
  process.env.MYCOMIND_DB_PATH = dir + '/db.sqlite';
  return { dir };
});
import { sqlite } from '../db';
import { createAgentProfile, getAgentProfile, listAgentProfiles, updateAgentProfile } from './agent-config';

beforeEach(() => {
  sqlite.prepare("DELETE FROM agents WHERE id LIKE 'agent-%'").run();
});
afterAll(() => {
  sqlite.close();
});

describe('persistent agent identity and configuration', () => {
  it('migrates and preserves the built-in Autonomous Entrepreneur identity', () => {
    expect(getAgentProfile('mycomind-main')).toMatchObject({ id: 'mycomind-main', role: 'general', builtin: true, enabled: false });
    expect(getAgentProfile('autonomous-entrepreneur')).toMatchObject({
      id: 'autonomous-entrepreneur', role: 'business', builtin: true, enabled: true,
      preferredProvider: 'auto', defaultModel: 'gpt-6-luna', maxConcurrentAgents: 2, maxSpecialists: 2
    });
  });

  it('creates an independent specialist identity with bounded runtime configuration', () => {
    const agent = createAgentProfile({
      name: 'Research Specialist', description: 'Investigates source material and compares evidence.',
      systemPrompt: 'You are a careful research specialist. Preserve citations and report uncertainty.',
      role: 'research', preferredProvider: 'antigravity', defaultModel: 'gpt-5.6-luna',
      reasoningEffort: 'high', maxConcurrentAgents: 3, maxSpecialists: 2, timeoutMs: 600000,
      skills: ['research-os'], engines: ['search-knowledge-engine'],
      toolPolicy: { mode: 'restricted', allowedTools: ['mycomind_memory_search'], deniedTools: ['mycomind_memory_save'] }
    });
    expect(agent).toMatchObject({
      name: 'Research Specialist', role: 'research', preferredProvider: 'antigravity',
      defaultModel: 'gpt-5.6-luna', reasoningEffort: 'high', maxConcurrentAgents: 3,
      maxSpecialists: 2, timeoutMs: 600000, skills: ['research-os'], engines: ['search-knowledge-engine'], toolPolicy: { mode: 'restricted', allowedTools: ['mycomind_memory_search'], deniedTools: ['mycomind_memory_save'] },
      enabled: true, builtin: false, version: 1
    });
    expect(agent.id).toMatch(/^agent-research-specialist-/);
  });

  it('versions owner edits and hides disabled agents from the active list', () => {
    const created = createAgentProfile({
      name: 'Document Reviewer', description: 'Reviews document quality and evidence.',
      systemPrompt: 'You are a document reviewer. Check accuracy, completeness and source provenance.',
      role: 'reviewer'
    });
    const updated = updateAgentProfile(created.id, { description: 'Reviews document quality, evidence and completeness.', enabled: false });
    expect(updated).toMatchObject({ version: 2, enabled: false, role: 'reviewer' });
    expect(getAgentProfile(created.id)?.version).toBe(2);
    expect(listAgentProfiles().some(agent => agent.id === created.id)).toBe(false);
    expect(listAgentProfiles(true).some(agent => agent.id === created.id && !agent.enabled)).toBe(true);
  });

  it('rejects unsafe or unsupported provider, role, concurrency and permission fields', () => {
    const base = {
      name: 'Invalid Specialist', description: 'A test specialist for invalid settings.',
      systemPrompt: 'You are a test specialist. Do not execute unsafe actions.'
    };
    expect(() => createAgentProfile({ ...base, preferredProvider: 'unknown-provider' })).toThrow(/provider/);
    expect(() => createAgentProfile({ ...base, role: 'superuser' })).toThrow(/role/);
    expect(() => createAgentProfile({ ...base, maxConcurrentAgents: 1, maxSpecialists: 2 })).toThrow(/Max specialists/);
    expect(() => createAgentProfile({ ...base, toolPolicy: { allowAll: true } })).toThrow(/Unsupported tool policy field/);
    expect(() => createAgentProfile({ ...base, timeoutMs: 999999999 })).toThrow(/Timeout/);
    expect(() => createAgentProfile({ ...base, toolPolicy: { mode: 'restricted', allowedTools: ['bad tool'], deniedTools: [] } })).toThrow(/invalid or duplicate ID/);
  });
});
