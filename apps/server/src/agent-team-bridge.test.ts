import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { materializeAgentProfiles, prepareAgentTeam, selectRelevantAgentProfiles } from './agent-team-bridge';
import { createAgentProfile, getAgentProfile } from './agents/agent-config';
import { sqlite } from './db';

let directory = '';
afterEach(async () => {
  if (directory) await rm(directory, { recursive: true, force: true });
  directory = '';
});

describe('legacy Python agent-team bridge', () => {
  it('passes owner-defined specialist profiles to providers without Codex profile materialization', async () => {
    directory = await mkdtemp(join(tmpdir(), 'mycomind-provider-neutral-team-'));
    const profile = createAgentProfile({
      name: 'Security Reviewer', description: 'Reviews security boundaries, permission checks, and test coverage.',
      systemPrompt: 'Review the security boundaries and verify permission checks without changing files.',
      role: 'reviewer', preferredProvider: 'antigravity', maxConcurrentAgents: 2, maxSpecialists: 1
    });
    const result = await prepareAgentTeam(directory, 'Audit the server security boundaries, research primary sources, implement the required fixes, and independently verify permission checks and test coverage across modules.', { maxSpecialists: 2, materialize: false });

    expect(result.plan.runtime).toBe('provider-native-if-supported');
    expect(result.selectedProfiles.map(selected => selected.id)).toContain(profile.id);
    expect(result.customAgents).toHaveLength(0);
    expect(result.instructions).toContain('OWNER-DEFINED SPECIALIST GUIDANCE SELECTED FOR THIS TASK');
    expect(result.instructions).toContain('Security Reviewer');
    expect(result.instructions).toContain('Review the security boundaries and verify permission checks');
    expect(result.instructions).toContain('PROVIDER-NEUTRAL DELEGATION');
    sqlite.prepare('DELETE FROM agents WHERE id=?').run(profile.id);
  });

  it('loads the existing roster, plans task-sized concurrency and installs project roles', async () => {
    directory = await mkdtemp(join(tmpdir(), 'mycomind-agent-team-'));
    const profile = createAgentProfile({
      name: 'Evidence Analyst', description: 'Investigates evidence quality and source provenance.',
      systemPrompt: 'You are an evidence analyst. Compare primary sources and report uncertainty.',
      role: 'research', preferredProvider: 'antigravity', maxConcurrentAgents: 2, maxSpecialists: 1
    });
    const result = await prepareAgentTeam(directory, 'Integrate the specialist agents, implement workspace features, and verify the result', { activeAgentId: profile.id });

    expect(result.roster.enabled).toBe(true);
    expect(result.roster.agents.map(agent => agent.name)).toContain('mycomind_developer');
    expect(result.plan.runtime).toBe('codex-native-subagents');
    expect(result.plan.max_concurrent_agents).toBeGreaterThanOrEqual(1);
    expect(result.plan.max_concurrent_agents).toBeLessThanOrEqual(6);
    expect(result.instructions).toContain('ADAPTIVE SWARM POLICY');
    expect(result.customAgents.some(agent => agent.id === profile.id)).toBe(false);
    expect(result.customAgents.some(agent => agent.id === 'autonomous-entrepreneur')).toBe(false);
    expect(result.customAgents.every(agent => agent.role === 'developer' || agent.role === 'reviewer')).toBe(true);
    expect(result.architectureContext).toContain('OWNER-APPROVED ARCHITECTURE DECISIONS');
    expect(result.architectureContext).toContain('Native persistent memory is a core service');

    const installed = await readFile(join(directory, '.codex', 'agents', 'developer.toml'), 'utf8');
    const metadata = JSON.parse(await readFile(join(directory, '.mycomind', 'agent-team.json'), 'utf8'));
    expect(installed).toContain('mycomind_developer');
    expect(installed.match(/developer_instructions/g)).toHaveLength(1);
    expect(metadata.agents).toHaveLength(result.roster.agents.length);
    expect(result.instructions).toContain('ADAPTIVE SWARM POLICY');
    sqlite.prepare('DELETE FROM agents WHERE id=?').run(profile.id);
  });
});


describe('owner-defined dynamic specialist profiles', () => {
  it('materializes only MycoMind-owned role files and never overwrites owner-authored files', async () => {
    directory = await mkdtemp(join(tmpdir(), 'mycomind-agent-profile-'));
    const profile = createAgentProfile({
      name: 'Custom Security Specialist', description: 'Reviews custom trust boundaries.',
      systemPrompt: 'You are a security specialist. Review trust boundaries and report actionable findings.',
      role: 'reviewer', maxConcurrentAgents: 2, maxSpecialists: 1
    });
    try {
      const agentsDir = join(directory, '.codex', 'agents');
      await mkdir(agentsDir, { recursive: true });
      const ownerFile = join(agentsDir, 'mycomind-profile-' + profile.id + '.toml');
      await writeFile(ownerFile, '# Owner-authored; must remain untouched\nname = "owner-custom"\n');
      const materialized = await materializeAgentProfiles(directory);
      expect(materialized.some(agent => agent.id === profile.id)).toBe(false);
      expect(await readFile(ownerFile, 'utf8')).toContain('owner-custom');
    } finally {
      sqlite.prepare('DELETE FROM agents WHERE id=?').run(profile.id);
    }
  });
});

describe('task-aware custom specialist selection', () => {
  it('selects the task-matched profile and honors planner, owner and active-agent limits', () => {
    const researcher = createAgentProfile({
      name: 'Legal Research Specialist', description: 'Researches legal authorities and primary source provenance.',
      systemPrompt: 'Research legal sources, verify jurisdiction and cite controlling authority.', role: 'research'
    });
    const content = createAgentProfile({
      name: 'Content Strategist', description: 'Writes reports and structures presentations.',
      systemPrompt: 'Create clear reports from verified evidence.', role: 'creative'
    });
    const security = createAgentProfile({
      name: 'Security Reviewer', description: 'Reviews authorization, credentials and trust boundaries.',
      systemPrompt: 'Review security and permission boundaries.', role: 'reviewer'
    });
    const generic = createAgentProfile({
      name: 'General MycoMind Main', description: 'Provides broad general assistance across many tasks.',
      systemPrompt: 'Coordinate general work and help the owner.', role: 'general'
    });
    try {
      const plan = {
        mode: 'balanced-swarm', max_concurrent_agents: 3,
        suggested_workstreams: ['research','verification','security'],
        suggested_specialists: [
          { agent: 'mycomind_researcher', name: 'Researcher', workstream: 'research', objective: 'Research authorities.' },
          { agent: 'mycomind_security_reviewer', name: 'Security Reviewer', workstream: 'security', objective: 'Review trust boundaries.' }
        ],
        bulk_work_detected: false, parallelism_reason: 'Independent research and security review.',
        execution_performed: false as const, runtime: 'codex-native-subagents'
      };
      const selected = selectRelevantAgentProfiles([researcher, content, security, generic], 'Research legal authorities and source provenance', plan, { maxSpecialists: 1 });
      expect(selected.map(profile => profile.id)).toEqual([researcher.id]);
      const builtinResearcher = { ...researcher, id: 'builtin-researcher-test', builtin: true };
      expect(selectRelevantAgentProfiles([builtinResearcher], 'Research legal authorities', plan, { maxSpecialists: 2 })).toEqual([]);
      expect(selectRelevantAgentProfiles([researcher, security], 'Research legal authorities', plan, { activeAgentId: researcher.id, maxSpecialists: 3 }).map(profile => profile.id)).not.toContain(researcher.id);
      expect(selectRelevantAgentProfiles([researcher, security], 'Research legal authorities', { ...plan, mode: 'single-agent', max_concurrent_agents: 1 }, { maxSpecialists: 3 })).toEqual([]);
    } finally {
      for (const profile of [researcher, content, security, generic]) sqlite.prepare('DELETE FROM agents WHERE id=?').run(profile.id);
    }
  });

  it('materializes MoneyMind as a persistent business teammate for project-level delegation', async () => {
    directory = await mkdtemp(join(tmpdir(), 'mycomind-moneymind-delegation-'));
    const moneyMind = getAgentProfile('autonomous-entrepreneur');
    expect(moneyMind?.name).toBe('MoneyMind');
    const plan = {
      mode: 'small-parallel', max_concurrent_agents: 2,
      suggested_workstreams: ['research', 'data'],
      suggested_specialists: [{ agent: 'mycomind_researcher', name: 'Researcher', workstream: 'research', objective: 'Validate demand.' }],
      bulk_work_detected: false, parallelism_reason: 'Business validation.',
      execution_performed: false as const, runtime: 'codex-native-subagents'
    };
    const selected = await materializeAgentProfiles(directory, {
      task: 'Find a business revenue opportunity and validate customer demand', plan, maxSpecialists: 2
    });
    expect(selected.map(agent => agent.id)).toContain('autonomous-entrepreneur');
    const file = await readFile(join(directory, '.codex', 'agents', 'mycomind-profile-autonomous-entrepreneur.toml'), 'utf8');
    expect(file).toContain('MoneyMind');
    expect(file).toContain('You are MoneyMind');
    expect(file).toContain('unit economics');
  });

  it('materializes only the owner profile selected for the current task and planner workstream', async () => {
    directory = await mkdtemp(join(tmpdir(), 'mycomind-agent-profile-selection-'));
    const researcher = createAgentProfile({
      name: 'Regulatory Researcher', description: 'Researches regulatory requirements and primary sources.',
      systemPrompt: 'Research the relevant regulations and cite primary sources.', role: 'research'
    });
    const designer = createAgentProfile({
      name: 'Book Designer', description: 'Designs book covers and interiors.',
      systemPrompt: 'Design book interiors and covers.', role: 'creative'
    });
    const plan = {
      mode: 'small-parallel',
      max_concurrent_agents: 2,
      suggested_workstreams: ['research'],
      suggested_specialists: [{ agent: 'mycomind_researcher', name: 'Researcher', workstream: 'research', objective: 'Research official requirements.' }],
      bulk_work_detected: false,
      parallelism_reason: 'Parallel source gathering.',
      execution_performed: false as const,
      runtime: 'codex-native-subagents'
    };
    try {
      const selected = await materializeAgentProfiles(directory, {
        task: 'Research state regulatory requirements and primary sources',
        plan,
        maxSpecialists: 1
      });
      expect(selected.map(agent => agent.id)).toContain(researcher.id);
      expect(selected.map(agent => agent.id)).not.toContain(designer.id);
      expect(await readFile(join(directory, '.codex', 'agents', 'mycomind-profile-' + researcher.id + '.toml'), 'utf8'))
        .toContain('Regulatory Researcher');
      await expect(readFile(join(directory, '.codex', 'agents', 'mycomind-profile-' + designer.id + '.toml'), 'utf8'))
        .rejects.toMatchObject({ code: 'ENOENT' });
    } finally {
      for (const profile of [researcher, designer]) sqlite.prepare('DELETE FROM agents WHERE id=?').run(profile.id);
    }
  });

  it('makes the persistent MoneyMind agent eligible for business delegation while excluding the primary coordinator', () => {
    const moneyMind = { id: 'autonomous-entrepreneur', name: 'MoneyMind', description: 'Discovers and validates business revenue opportunities.', systemPrompt: 'You are MoneyMind. Validate demand and business economics.', role: 'business' as const, version: 1, preferredProvider: 'auto' as const, defaultModel: null, reasoningEffort: 'medium' as const, maxConcurrentAgents: 2, maxSpecialists: 2, timeoutMs: 900000, enabled: true, builtin: true, skills: [], engines: [], toolPolicy: { mode: 'inherit' as const, allowedTools: [], deniedTools: [] }, createdAt: '', updatedAt: '' };
    const mycoMind = { ...moneyMind, id: 'mycomind-main', name: 'MyCoMind', role: 'general' as const };
    const plan = {
      mode: 'small-parallel', max_concurrent_agents: 2,
      suggested_workstreams: ['research', 'data'],
      suggested_specialists: [{ agent: 'mycomind_researcher', name: 'Researcher', workstream: 'research', objective: 'Validate demand.' }],
      bulk_work_detected: false, parallelism_reason: 'Business validation work.',
      execution_performed: false as const, runtime: 'codex-native-subagents'
    };
    const selected = selectRelevantAgentProfiles([mycoMind, moneyMind], 'Find a business revenue opportunity and validate customer demand', plan, { maxSpecialists: 2 });
    expect(selected.map(profile => profile.id)).toContain('autonomous-entrepreneur');
    expect(selected.map(profile => profile.id)).not.toContain('mycomind-main');
    expect(selectRelevantAgentProfiles([moneyMind], 'Research legal authorities and jurisdiction', plan)).toEqual([]);
  });

  it('selects a business profile for a matching research/data workstream without loading unrelated creative profiles', () => {
    const business = createAgentProfile({
      name: 'Acquisition Analyst', description: 'Finds acquisition targets and evaluates business market opportunities.',
      systemPrompt: 'Research acquisition targets and validate business economics.', role: 'business'
    });
    const creative = createAgentProfile({
      name: 'Book Designer', description: 'Designs book interiors and cover layouts.',
      systemPrompt: 'Create book layouts and publishing assets.', role: 'creative'
    });
    try {
      const plan = {
        mode: 'small-parallel', max_concurrent_agents: 2,
        suggested_workstreams: ['research','data'],
        suggested_specialists: [{ agent: 'mycomind_researcher', name: 'Researcher', workstream: 'research', objective: 'Research targets.' }],
        bulk_work_detected: false, parallelism_reason: 'Target research.',
        execution_performed: false as const, runtime: 'codex-native-subagents'
      };
      const selected = selectRelevantAgentProfiles([business, creative], 'Research business acquisition targets and market opportunities', plan);
      expect(selected.map(profile => profile.id)).toContain(business.id);
      expect(selected.map(profile => profile.id)).not.toContain(creative.id);
      expect(selectRelevantAgentProfiles([business], 'Research legal authorities and jurisdiction', plan))
        .not.toContain(business);
    } finally {
      for (const profile of [business, creative]) sqlite.prepare('DELETE FROM agents WHERE id=?').run(profile.id);
    }
  });
});


describe('provider-neutral specialist planning', () => {
  it('routes a substantial project business workstream to MoneyMind through the real planner', async () => {
    directory = await mkdtemp(join(tmpdir(), 'mycomind-real-business-team-plan-'));
    const result = await prepareAgentTeam(directory,
      'Conduct market research across several industries, identify and compare five legitimate business opportunities, validate customer demand with primary sources, estimate startup costs and unit economics, and prepare a prioritized launch strategy with low-cost experiments.',
      { activeAgentId: 'mycomind-main', maxSpecialists: 4, materialize: true });
    expect(result.plan.mode).not.toBe('single-agent');
    expect(result.selectedProfiles.map(profile => profile.id)).toContain('autonomous-entrepreneur');
    expect(result.customAgents.map(agent => agent.id)).toContain('autonomous-entrepreneur');
    expect(result.instructions).toContain('MoneyMind');
    expect(await readFile(join(directory, '.codex', 'agents', 'mycomind-profile-autonomous-entrepreneur.toml'), 'utf8'))
      .toContain('You are MoneyMind');
  });

  it('creates a task plan without configuring Codex or materializing Codex files', async () => {
    directory = await mkdtemp(join(tmpdir(), 'mycomind-agent-plan-only-'));
    const result = await prepareAgentTeam(directory, 'Research and compare independent source workstreams', { materialize: false });
    expect(result.plan.runtime).toBe('provider-native-if-supported');
    expect(result.plan.suggested_workstreams.length).toBeGreaterThan(0);
    expect(result.customAgents).toEqual([]);
    expect(result.instructions).toContain('Never claim a specialist was spawned unless the runtime confirms it.');
    await expect(readFile(join(directory, '.codex', 'agents', 'developer.toml'), 'utf8')).rejects.toMatchObject({ code: 'ENOENT' });
  });
});
