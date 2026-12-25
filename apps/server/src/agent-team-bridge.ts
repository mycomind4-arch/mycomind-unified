import { execFile } from 'node:child_process';
import { lstat, mkdir, readFile, readdir, realpath, rm, writeFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { resolve, relative, sep } from 'node:path';
import { listAgentProfiles } from './agents/agent-config';

const execFileAsync = promisify(execFile);

export type AgentTeamContext = {
  roster: {
    enabled: boolean;
    backend: string;
    max_concurrent_specialists: number;
    agents: Array<{ name: string; title: string; description: string }>;
    coordination: string;
    permissions_note: string;
  };
  plan: {
    mode: string;
    max_concurrent_agents: number;
    suggested_workstreams: string[];
    bulk_work_detected: boolean;
    parallelism_reason: string;
    execution_performed: false;
    runtime: string;
  };
  instructions: string;
  architectureContext: string;
  customAgents: Array<{ id: string; name: string; role: string; file: string }>;
};

const bridgeScript = String.raw`
import json, sys
from pathlib import Path
from backend.app.agent_team import configure_project, roster
from backend.app.swarm_orchestrator import plan_swarm, coordinator_instructions
project_path, task = sys.argv[1], sys.argv[2]
configure_project(Path(project_path))
plan = plan_swarm(task)
print(json.dumps({"roster": roster(), "plan": plan, "instructions": coordinator_instructions(plan)}))
`;

async function loadArchitectureContext(repositoryRoot: string): Promise<string> {
  const docs = [
    ['OWNER-APPROVED ARCHITECTURE DECISIONS', 'ARCHITECTURE-DECISIONS.md'],
    ['VERIFIED CAPABILITY INVENTORY AND GAPS', 'CAPABILITY-INVENTORY.md']
  ];
  const sections: string[] = [];
  for (const [heading, filename] of docs) {
    try {
      const content = await readFile(resolve(repositoryRoot, 'docs', filename), 'utf8');
      sections.push(`## ${heading}\n${content.trim()}`);
    } catch {
      sections.push(`## ${heading}\nThe canonical architecture record could not be loaded for this run. Do not invent its contents; proceed cautiously and report the missing record.`);
    }
  }
  return [
    'MYCOMIND CANONICAL PROJECT CONTEXT',
    'The following owner-approved decisions and capability inventory are authoritative for this run. Consult them before proposing replacements or duplicate infrastructure. Preserve existing systems, distinguish implemented from unverified, and update the records when verified capabilities change.',
    ...sections
  ].join('\n\n');
}

/** Read-only metadata bridge to the canonical Python role roster; does not configure a project or spawn agents. */
export async function listAgentRoleMetadata(): Promise<Array<{ name: string; title: string; description: string }>> {
  const repositoryRoot = resolve(process.env.MYCOMIND_SOURCE_ROOT || process.cwd());
  const python = process.env.MYCOMIND_PYTHON?.trim() || 'python3';
  const script = 'import json; from backend.app.agent_team import roster; print(json.dumps(roster()["agents"]))';
  const { stdout } = await execFileAsync(python, ['-c', script], {
    cwd: repositoryRoot, timeout: 8_000, maxBuffer: 256 * 1024, env: process.env
  });
  const roles = JSON.parse(stdout) as Array<{ name?: string; title?: string; description?: string }>;
  return roles.filter(role => typeof role.name === 'string' && typeof role.title === 'string' && typeof role.description === 'string')
    .map(role => ({ name: role.name!, title: role.title!, description: role.description! }));
}

/**
 * Materialize enabled owner-defined profiles as project-local Codex specialists.
 * Only MycoMind-owned files are updated or retired; user-authored role files are
 * left untouched. These are prompts/configuration, not separate permission sandboxes.
 */
export async function materializeAgentProfiles(projectPath: string, activeAgentId?: string): Promise<AgentTeamContext['customAgents']> {
  const agentsDir = resolve(projectPath, '.codex', 'agents');
  const codexDir = resolve(projectPath, '.codex');
  await mkdir(codexDir, { recursive: true });
  const codexInfo = await lstat(codexDir);
  if (!codexInfo.isDirectory() || codexInfo.isSymbolicLink()) throw new Error('Project .codex directory must be a real directory.');
  await mkdir(agentsDir, { recursive: true });
  const agentsInfo = await lstat(agentsDir);
  if (!agentsInfo.isDirectory() || agentsInfo.isSymbolicLink()) throw new Error('Project .codex/agents directory must be a real directory.');
  const profiles = listAgentProfiles().filter(profile => profile.id !== activeAgentId).slice(0, 6);
  const desired = new Set(profiles.map(profile => 'mycomind-profile-' + profile.id + '.toml'));
  for (const entry of await readdir(agentsDir, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.startsWith('mycomind-profile-') || !entry.name.endsWith('.toml')) continue;
    if (desired.has(entry.name)) continue;
    const file = resolve(agentsDir, entry.name);
    const content = await readFile(file, 'utf8').catch(() => '');
    if (content.startsWith('# Managed by MycoMind; agent profile:')) await rm(file, { force: true });
  }
  const materialized: AgentTeamContext['customAgents'] = [];
  for (const profile of profiles) {
    if (!/^[a-z0-9][a-z0-9._-]{0,79}$/.test(profile.id)) continue;
    const filename = 'mycomind-profile-' + profile.id + '.toml';
    const target = resolve(agentsDir, filename);
    const rel = relative(agentsDir, target);
    if (!rel || rel.startsWith('..' + sep) || rel === '..') continue;
    const header = '# Managed by MycoMind; agent profile: ' + profile.id;
    const existing = await lstat(target).catch(() => null);
    if (existing && (!existing.isFile() || existing.isSymbolicLink() || !(await readFile(target, 'utf8').catch(() => '')).startsWith('# Managed by MycoMind; agent profile:'))) continue;
    const instructions = [
      'Agent identity: ' + profile.name + ' (profile v' + profile.version + ').',
      'Role: ' + profile.role + '.',
      profile.description,
      'Operating mandate:',
      profile.systemPrompt,
      'Preferred model: ' + (profile.defaultModel || 'inherit coordinator selection') + '; reasoning: ' + profile.reasoningEffort + '.',
      'Specialist budget: at most ' + profile.maxSpecialists + ' assignments and ' + profile.maxConcurrentAgents + ' concurrent workers; time budget ' + Math.round(profile.timeoutMs / 60000) + ' minutes.',
      'Assigned skill references: ' + (profile.skills.join(', ') || 'select relevant verified skills dynamically') + '.',
      'Assigned engine references: ' + (profile.engines.join(', ') || 'select relevant verified engines dynamically') + '.',
      'Work only on the narrow objective assigned by the parent coordinator. Return evidence, artifacts, uncertainty and blockers. Do not deploy, publish, send, purchase or perform other consequential external actions.',
      'This role inherits the parent session permissions and approval gates. It is not an independent security sandbox.'
    ].join('\n');
    const content = [
      header,
      'name = ' + JSON.stringify('mycomind_' + profile.id.replace(/[^a-z0-9_-]/g, '_')),
      'description = ' + JSON.stringify(profile.name + ' — ' + profile.description),
      'developer_instructions = ' + JSON.stringify(instructions),
      ''
    ].join('\n');
    await writeFile(target, content, { mode: 0o600 });
    materialized.push({ id: profile.id, name: profile.name, role: profile.role, file: filename });
  }
  return materialized;
}

/** Connects the existing Python agent roster/planner and canonical architecture records to an active run. */
export async function prepareAgentTeam(projectPath: string, task: string, options: { activeAgentId?: string } = {}): Promise<AgentTeamContext> {
  const project = await realpath(resolve(projectPath));
  const projectInfo = await lstat(project);
  if (!projectInfo.isDirectory() || projectInfo.isSymbolicLink()) throw new Error('Agent-team project path must resolve to a real directory.');
  const codexDir = resolve(project, '.codex');
  const existingCodex = await lstat(codexDir).catch(() => null);
  if (existingCodex && (!existingCodex.isDirectory() || existingCodex.isSymbolicLink())) throw new Error('Project .codex path is not a safe directory.');
  const existingAgents = await lstat(resolve(codexDir, 'agents')).catch(() => null);
  if (existingAgents && (!existingAgents.isDirectory() || existingAgents.isSymbolicLink())) throw new Error('Project .codex/agents path is not a safe directory.');
  const repositoryRoot = resolve(process.env.MYCOMIND_SOURCE_ROOT || process.cwd());
  const python = process.env.MYCOMIND_PYTHON?.trim() || 'python3';
  const [{ stdout }, architectureContext] = await Promise.all([
    execFileAsync(python, ['-c', bridgeScript, project, task], {
      cwd: repositoryRoot,
      timeout: 15_000,
      maxBuffer: 1024 * 1024,
      env: process.env
    }),
    loadArchitectureContext(repositoryRoot)
  ]);
  const parsed = JSON.parse(stdout) as Omit<AgentTeamContext, 'architectureContext' | 'customAgents'>;
  if (!parsed.roster?.enabled || !Array.isArray(parsed.roster.agents) || !parsed.plan || !parsed.instructions) {
    throw new Error('The legacy agent-team bridge returned an incomplete configuration.');
  }
  const customAgents = await materializeAgentProfiles(project, options.activeAgentId);
  const dynamicInstructions = customAgents.length
    ? '\n\nOWNER-DEFINED SPECIALIST PROFILES AVAILABLE TO THIS RUN\n' + customAgents.map(agent => '- ' + agent.name + ' (' + agent.role + '): ' + agent.file).join('\n') + '\nSelect only profiles that match independent workstreams. The active coordinator profile is excluded.'
    : '';
  return { ...parsed, instructions: parsed.instructions + dynamicInstructions, architectureContext, customAgents };
}
