import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { materializeAgentProfiles, prepareAgentTeam } from './agent-team-bridge';
import { createAgentProfile } from './agents/agent-config';
import { sqlite } from './db';

let directory = '';
afterEach(async () => {
  if (directory) await rm(directory, { recursive: true, force: true });
  directory = '';
});

describe('legacy Python agent-team bridge', () => {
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
    expect(result.customAgents.some(agent => agent.id === 'autonomous-entrepreneur')).toBe(true);
    expect(result.instructions).toContain('OWNER-DEFINED SPECIALIST PROFILES AVAILABLE TO THIS RUN');
    expect(result.architectureContext).toContain('OWNER-APPROVED ARCHITECTURE DECISIONS');
    expect(result.architectureContext).toContain('Native persistent memory is a core service');

    const installed = await readFile(join(directory, '.codex', 'agents', 'developer.toml'), 'utf8');
    const metadata = JSON.parse(await readFile(join(directory, '.mycomind', 'agent-team.json'), 'utf8'));
    expect(installed).toContain('mycomind_developer');
    expect(metadata.agents).toHaveLength(result.roster.agents.length);
    const customFile = result.customAgents.find(agent => agent.id === 'autonomous-entrepreneur');
    expect(customFile).toBeDefined();
    const customRole = await readFile(join(directory, '.codex', 'agents', customFile!.file), 'utf8');
    expect(customRole).toContain('Autonomous Entrepreneur');
    expect(customRole).toContain('business');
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
