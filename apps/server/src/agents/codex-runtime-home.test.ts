import { describe, expect, it } from 'vitest';
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createFilteredCodexRuntimeHome, selectRelevantCodexSkills } from './codex-runtime-home';

describe('filtered Codex runtime home', () => {
  it('selects task-relevant skills instead of exposing the entire global catalog', async () => {
    const base = await mkdtemp(join(tmpdir(), 'mycomind-codex-skills-'));
    const codexSkills = join(base, 'codex', 'skills');
    const agentSkills = join(base, '.agents', 'skills');
    await mkdir(join(codexSkills, 'typescript-review'), { recursive: true });
    await mkdir(join(codexSkills, 'gardening'), { recursive: true });
    await mkdir(join(agentSkills, 'web-research'), { recursive: true });
    await writeFile(join(codexSkills, 'typescript-review', 'SKILL.md'), '---\nname: typescript-review\ndescription: Review TypeScript code quality and find bugs.\n---\nReview TypeScript code.');
    await writeFile(join(codexSkills, 'gardening', 'SKILL.md'), '---\nname: gardening\ndescription: Plan seasonal vegetable gardens.\n---\nPlan a garden.');
    await writeFile(join(agentSkills, 'web-research', 'SKILL.md'), '---\nname: web-research\ndescription: Research authoritative web sources and cite findings.\n---\nResearch the web.');
    try {
      const selected = await selectRelevantCodexSkills('review TypeScript code and find bugs', [{ path: codexSkills, source: 'codex' }, { path: agentSkills, source: 'agents' }], 2);
      expect(selected.map(item => item.name)).toContain('typescript-review');
      expect(selected.map(item => item.name)).not.toContain('gardening');
      expect(selected).toHaveLength(1);
    } finally {
      await rm(base, { recursive: true, force: true });
    }
  });

  it('creates a private per-run Codex home with auth/session continuity and sanitized tool config', async () => {
    const base = await mkdtemp(join(tmpdir(), 'mycomind-codex-home-test-'));
    const home = join(base, 'home');
    const codexHome = join(home, '.codex');
    const agentsHome = join(home, '.agents');
    await mkdir(join(codexHome, 'skills', 'typescript-review'), { recursive: true });
    await mkdir(join(codexHome, 'sessions'), { recursive: true });
    await mkdir(join(agentsHome, 'skills', 'web-research'), { recursive: true });
    await writeFile(join(codexHome, 'skills', 'typescript-review', 'SKILL.md'), '---\nname: typescript-review\ndescription: Review TypeScript code.\n---\n');
    await writeFile(join(agentsHome, 'skills', 'web-research', 'SKILL.md'), '---\nname: web-research\ndescription: Research web sources.\n---\n');
    await writeFile(join(codexHome, 'auth.json'), '{"token":"test"}');
    await writeFile(join(codexHome, 'sessions', 'session.json'), '{}');
    await writeFile(join(codexHome, 'config.toml'), 'model = "test-model"\n[mcp_servers.legacy]\ncommand = "legacy"\n[plugins.legacy]\nenabled = true\n[features]\nmulti_agent_v2 = true\n');
    const runtime = await createFilteredCodexRuntimeHome('review TypeScript code', { originalHome: home, originalCodexHome: codexHome, maxSkills: 1 });
    try {
      expect(runtime.env.HOME).not.toBe(home);
      expect(runtime.env.CODEX_HOME).toContain(runtime.env.HOME);
      expect(runtime.selectedSkills).toEqual(['typescript-review']);
      const config = await readFile(join(runtime.env.CODEX_HOME, 'config.toml'), 'utf8');
      expect(config).toContain('model = "test-model"');
      expect(config).toContain('[features]');
      expect(config).not.toContain('mcp_servers');
      expect(config).not.toContain('[plugins');
      expect(await readFile(join(runtime.env.CODEX_HOME, 'auth.json'), 'utf8')).toContain('test');
      expect(await readFile(join(runtime.env.CODEX_HOME, 'sessions', 'session.json'), 'utf8')).toBe('{}');
      expect(await readdir(join(runtime.env.CODEX_HOME, 'skills'))).toEqual(['typescript-review']);
      expect(await readdir(join(runtime.env.HOME, '.agents', 'skills'))).toEqual([]);
    } finally {
      await runtime.cleanup();
      await expect(readFile(join(runtime.env.CODEX_HOME, 'auth.json'), 'utf8')).rejects.toMatchObject({ code: 'ENOENT' });
      expect(await readFile(join(codexHome, 'auth.json'), 'utf8')).toContain('test');
      await rm(base, { recursive: true, force: true });
    }
  });
});
