import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { prepareAgentTeam } from './agent-team-bridge';

let directory = '';
afterEach(async () => {
  if (directory) await rm(directory, { recursive: true, force: true });
  directory = '';
});

describe('legacy Python agent-team bridge', () => {
  it('loads the existing roster, plans task-sized concurrency and installs project roles', async () => {
    directory = await mkdtemp(join(tmpdir(), 'mycomind-agent-team-'));
    const result = await prepareAgentTeam(directory, 'Integrate the specialist agents, implement workspace features, and verify the result');

    expect(result.roster.enabled).toBe(true);
    expect(result.roster.agents.map(agent => agent.name)).toContain('mycomind_developer');
    expect(result.plan.runtime).toBe('codex-native-subagents');
    expect(result.plan.max_concurrent_agents).toBeGreaterThanOrEqual(1);
    expect(result.plan.max_concurrent_agents).toBeLessThanOrEqual(6);
    expect(result.instructions).toContain('ADAPTIVE SWARM POLICY');
    expect(result.architectureContext).toContain('OWNER-APPROVED ARCHITECTURE DECISIONS');
    expect(result.architectureContext).toContain('Native persistent memory is a core service');

    const installed = await readFile(join(directory, '.codex', 'agents', 'developer.toml'), 'utf8');
    const metadata = JSON.parse(await readFile(join(directory, '.mycomind', 'agent-team.json'), 'utf8'));
    expect(installed).toContain('mycomind_developer');
    expect(metadata.agents).toHaveLength(result.roster.agents.length);
  });
});
