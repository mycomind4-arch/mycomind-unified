import { homedir, tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { mkdtemp, mkdir, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';

type SkillCandidate = { name: string; path: string; source: 'codex' | 'agents'; score: number; description: string };
export type FilteredCodexRuntimeHome = { env: Record<string, string>; selectedSkills: string[]; cleanup: () => Promise<void> };

const STOP_WORDS = new Set(['the','and','for','with','from','that','this','into','about','your','you','are','was','were','have','has','had','please','help','make','made','need','want','should','could','would','will','what','when','where','which','while','agent','agents','specialist','specialists','mycomind','task','work','system','using','use','build','create','implement']);

function queryTokens(value: string) {
  return [...new Set((value.toLowerCase().match(/[a-z0-9][a-z0-9._/-]{2,}/g) || []).filter(token => !STOP_WORDS.has(token)))].slice(0, 60);
}

function frontmatterValue(content: string, key: string) {
  const frontmatter = content.match(/^---\s*\n([\s\S]*?)\n---/);
  if (!frontmatter) return '';
  const match = frontmatter[1].match(new RegExp('^' + key + ':\\s*(.+)$', 'mi'));
  return match?.[1]?.trim().replace(/^['"]|['"]$/g, '') || '';
}

export async function selectRelevantCodexSkills(query: string, roots: Array<{ path: string; source: 'codex' | 'agents' }>, limit = 8): Promise<SkillCandidate[]> {
  const terms = queryTokens(query);
  if (!terms.length) return [];
  const candidates: SkillCandidate[] = [];
  for (const root of roots) {
    const entries = await readdir(root.path, { withFileTypes: true }).catch(() => []);
    for (const entry of entries) {
      if (!entry.isDirectory() && !entry.isSymbolicLink()) continue;
      const skillPath = join(root.path, entry.name);
      const skillFile = join(skillPath, 'SKILL.md');
      const content = await readFile(skillFile, 'utf8').catch(() => '');
      if (!content) continue;
      const name = frontmatterValue(content, 'name') || entry.name;
      const description = frontmatterValue(content, 'description') || content.slice(0, 900);
      const searchable = `${entry.name} ${name} ${description} ${content.slice(0, 1800)}`.toLowerCase();
      const searchableTokens = new Set(searchable.match(/[a-z0-9]+/g) || []);
      const matches = terms.filter(term => searchableTokens.has(term));
      const score = matches.length + (name.toLowerCase().split(/[-_ ]+/).some(part => terms.includes(part)) ? 1.5 : 0);
      if (score > 0) candidates.push({ name, path: skillPath, source: root.source, score, description });
    }
  }
  const seen = new Set<string>();
  return candidates.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name)).filter(item => {
    const key = item.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, Math.max(0, Math.min(12, limit)));
}

function stripExternalToolSections(config: string) {
  const excluded = /^(?:mcp_servers|plugins|marketplaces|skills)(?:\.|$)/;
  let skip = false;
  return config.split('\n').filter(line => {
    const section = line.match(/^\s*\[([^\]]+)\]\s*$/);
    if (section) skip = excluded.test(section[1].trim());
    return !skip;
  }).join('\n');
}

async function symlinkIfPresent(source: string, destination: string) {
  try { await symlink(source, destination); } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT' && (error as NodeJS.ErrnoException).code !== 'EEXIST' && (error as NodeJS.ErrnoException).code !== 'EPERM') throw error;
  }
}

/**
 * Build a per-run CODEX_HOME view that retains auth/session continuity but exposes
 * only task-relevant skills. MycoMind separately injects its own ranked skill
 * procedures; the CLI must not flood every prompt with the entire global catalog.
 */
export async function createFilteredCodexRuntimeHome(query: string, options: { originalHome?: string; originalCodexHome?: string; maxSkills?: number } = {}): Promise<FilteredCodexRuntimeHome> {
  const originalHome = options.originalHome || process.env.HOME || homedir();
  const originalCodexHome = options.originalCodexHome || process.env.CODEX_HOME || join(originalHome, '.codex');
  const runtimeHome = await mkdtemp(join(tmpdir(), 'mycomind-codex-home-'));
  const runtimeCodexHome = join(runtimeHome, '.codex');
  const runtimeAgentsHome = join(runtimeHome, '.agents');
  const runtimeCodexSkills = join(runtimeCodexHome, 'skills');
  const runtimeAgentSkills = join(runtimeAgentsHome, 'skills');
  await mkdir(runtimeCodexSkills, { recursive: true, mode: 0o700 });
  await mkdir(runtimeAgentSkills, { recursive: true, mode: 0o700 });

  const codexEntries = await readdir(originalCodexHome, { withFileTypes: true }).catch(() => []);
  const excludedCodexEntries = new Set(['skills','config.toml','plugins','.tmp','marketplaces']);
  for (const entry of codexEntries) {
    if (excludedCodexEntries.has(entry.name)) continue;
    await symlinkIfPresent(join(originalCodexHome, entry.name), join(runtimeCodexHome, entry.name));
  }
  const originalConfig = await readFile(join(originalCodexHome, 'config.toml'), 'utf8').catch(() => '');
  await writeFile(join(runtimeCodexHome, 'config.toml'), stripExternalToolSections(originalConfig), { encoding: 'utf8', mode: 0o600 });

  const originalAgentsHome = join(originalHome, '.agents');
  const agentEntries = await readdir(originalAgentsHome, { withFileTypes: true }).catch(() => []);
  for (const entry of agentEntries) {
    if (entry.name === 'skills') continue;
    await symlinkIfPresent(join(originalAgentsHome, entry.name), join(runtimeAgentsHome, entry.name));
  }

  const selected = await selectRelevantCodexSkills(query, [
    { path: join(originalCodexHome, 'skills'), source: 'codex' },
    { path: join(originalAgentsHome, 'skills'), source: 'agents' }
  ], options.maxSkills ?? 8);
  for (const skill of selected) {
    const destination = join(skill.source === 'codex' ? runtimeCodexSkills : runtimeAgentSkills, basename(skill.path));
    await symlinkIfPresent(skill.path, destination);
  }

  const env = Object.fromEntries(Object.entries(process.env).filter((entry): entry is [string, string] => typeof entry[1] === 'string'));
  env.HOME = runtimeHome;
  env.CODEX_HOME = runtimeCodexHome;
  return {
    env,
    selectedSkills: selected.map(skill => skill.name),
    cleanup: async () => { await rm(runtimeHome, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); }
  };
}
