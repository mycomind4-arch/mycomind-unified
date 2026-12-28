import { execFile } from 'node:child_process';
import { lstat, mkdir, readFile, readdir, realpath, rm, writeFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { resolve, relative, sep } from 'node:path';
import { listAgentProfiles, type AgentProfile } from './agents/agent-config';
import { resolvePythonExecutable } from './providers/python-runtime';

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
    suggested_specialists: Array<{ agent: string; name: string; workstream: string; objective: string }>;
    bulk_work_detected: boolean;
    parallelism_reason: string;
    execution_performed: false;
    runtime: string;
  };
  instructions: string;
  architectureContext: string;
  customAgents: Array<{ id: string; name: string; role: string; file: string }>;
  selectedProfiles: AgentProfile[];
};

const bridgeScript = String.raw`
import json, sys
from pathlib import Path
from backend.app.agent_team import configure_project, roster
from backend.app.swarm_orchestrator import plan_swarm, coordinator_instructions
project_path, task, should_configure = sys.argv[1], sys.argv[2], sys.argv[3] == '1'
if should_configure:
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
  const python = resolvePythonExecutable();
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
const ROLE_WORKSTREAMS: Record<string, string[]> = {
  research: ['research', 'publishing'],
  developer: ['implementation'],
  reviewer: ['verification', 'publishing', 'security'],
  creative: ['content'],
  specialist: ['data'],
  editorial: ['publishing', 'content'],
  production: ['publishing', 'data'],
  portfolio: ['publishing', 'content'],
  business: ['research', 'data']
};
const PROFILE_STOP_WORDS = new Set(['the','and','for','with','from','that','this','into','about','agent','agents','specialist','specialists','mycomind','expert','assistant','system','work']);
const BUSINESS_INTENT_WORDS = new Set(['business','acquisition','revenue','deal','finance','company','startup','sales','customer','investment','profit','pricing','offer','pipeline','cashflow','cash-flow','fundflow']);

function profileTokens(value: string): Set<string> {
  return new Set((value.toLowerCase().match(/[a-z0-9][a-z0-9._/-]{2,}/g) || []).filter(token => !PROFILE_STOP_WORDS.has(token)));
}

/** Rank custom owner profiles against the task and Python planner workstreams. */
export function selectRelevantAgentProfiles(
  profiles: readonly AgentProfile[],
  task: string,
  plan: AgentTeamContext['plan'],
  options: { activeAgentId?: string; maxSpecialists?: number } = {}
): AgentProfile[] {
  const plannerLimit = Math.max(0, Math.min(6, Math.floor(plan.max_concurrent_agents || 0)));
  const configuredLimit = Number.isFinite(options.maxSpecialists) ? Math.max(0, Math.floor(options.maxSpecialists!)) : plannerLimit;
  const limit = Math.min(plannerLimit, configuredLimit, 6);
  if (!limit || plan.mode === 'single-agent') return [];

  const taskWords = profileTokens(task);
  const recommendations = plan.suggested_specialists || [];
  const ranked = profiles.flatMap(profile => {
    // Built-in coordinator profiles are not specialists, but MoneyMind is a persistent
    // project teammate and must be eligible for business work alongside custom agents.
    const persistentBusinessSpecialist = profile.id === 'autonomous-entrepreneur' && profile.role === 'business';
    if (!profile.enabled || (profile.builtin && !persistentBusinessSpecialist) || profile.id === options.activeAgentId || profile.role === 'general') return [];
    const roleWorkstreams = ROLE_WORKSTREAMS[profile.role] || [];
    if (profile.role === 'business' && ![...taskWords].some(token => BUSINESS_INTENT_WORDS.has(token))) return [];
    const matchedWorkstreams = recommendations.filter(item => roleWorkstreams.includes(item.workstream));
    const matchedName = [...profileTokens(profile.name)].filter(token => taskWords.has(token)).length;
    const matchedDescription = [...profileTokens(profile.description)].filter(token => taskWords.has(token)).length;
    const matchedSkills = profile.skills.reduce((count, skill) => count + ([...profileTokens(skill)].some(token => taskWords.has(token)) ? 1 : 0), 0);
    const matchedEngines = profile.engines.reduce((count, engine) => count + ([...profileTokens(engine)].some(token => taskWords.has(token)) ? 1 : 0), 0);
    const score = matchedWorkstreams.length * 100 + matchedName * 14 + matchedSkills * 18 + matchedEngines * 12 + matchedDescription * 6;
    if (score < 16) return [];
    return [{ profile, score, matchedWorkstreams: matchedWorkstreams.length }];
  }).sort((a, b) => b.score - a.score || b.matchedWorkstreams - a.matchedWorkstreams || a.profile.name.localeCompare(b.profile.name));
  return ranked.slice(0, limit).map(item => item.profile);
}

export async function materializeAgentProfiles(
  projectPath: string,
  options: { activeAgentId?: string; task?: string; plan?: AgentTeamContext['plan']; maxSpecialists?: number } = {}
): Promise<AgentTeamContext['customAgents']> {
  const agentsDir = resolve(projectPath, '.codex', 'agents');
  const codexDir = resolve(projectPath, '.codex');
  await mkdir(codexDir, { recursive: true });
  const codexInfo = await lstat(codexDir);
  if (!codexInfo.isDirectory() || codexInfo.isSymbolicLink()) throw new Error('Project .codex directory must be a real directory.');
  await mkdir(agentsDir, { recursive: true });
  const agentsInfo = await lstat(agentsDir);
  if (!agentsInfo.isDirectory() || agentsInfo.isSymbolicLink()) throw new Error('Project .codex/agents directory must be a real directory.');
  const fallbackPlan: AgentTeamContext['plan'] = options.plan || {
    mode: 'single-agent', max_concurrent_agents: 1, suggested_workstreams: [], suggested_specialists: [],
    bulk_work_detected: false, parallelism_reason: 'No task plan was supplied.', execution_performed: false, runtime: 'codex-native-subagents'
  };
  const profiles = selectRelevantAgentProfiles(listAgentProfiles(), options.task || '', fallbackPlan, options);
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
export async function prepareAgentTeam(projectPath: string, task: string, options: { activeAgentId?: string; maxSpecialists?: number; materialize?: boolean } = {}): Promise<AgentTeamContext> {
  const project = await realpath(resolve(projectPath));
  const projectInfo = await lstat(project);
  if (!projectInfo.isDirectory() || projectInfo.isSymbolicLink()) throw new Error('Agent-team project path must resolve to a real directory.');
  const shouldMaterialize = options.materialize !== false;
  if (shouldMaterialize) {
    const codexDir = resolve(project, '.codex');
    const existingCodex = await lstat(codexDir).catch(() => null);
    if (existingCodex && (!existingCodex.isDirectory() || existingCodex.isSymbolicLink())) throw new Error('Project .codex path is not a safe directory.');
    const existingAgents = await lstat(resolve(codexDir, 'agents')).catch(() => null);
    if (existingAgents && (!existingAgents.isDirectory() || existingAgents.isSymbolicLink())) throw new Error('Project .codex/agents path is not a safe directory.');
  }
  const repositoryRoot = resolve(process.env.MYCOMIND_SOURCE_ROOT || process.cwd());
  const python = resolvePythonExecutable();
  const [{ stdout }, architectureContext] = await Promise.all([
    execFileAsync(python, ['-c', bridgeScript, project, task, shouldMaterialize ? '1' : '0'], {
      cwd: repositoryRoot,
      timeout: 15_000,
      maxBuffer: 1024 * 1024,
      env: process.env
    }),
    loadArchitectureContext(repositoryRoot)
  ]);
  const parsed = JSON.parse(stdout) as Omit<AgentTeamContext, 'architectureContext' | 'customAgents' | 'selectedProfiles'>;
  if (!parsed.roster?.enabled || !Array.isArray(parsed.roster.agents) || !parsed.plan || !parsed.instructions) {
    throw new Error('The legacy agent-team bridge returned an incomplete configuration.');
  }
  const selectedProfiles = selectRelevantAgentProfiles(listAgentProfiles(), task, parsed.plan, options);
  const customAgents = shouldMaterialize ? await materializeAgentProfiles(project, { ...options, task, plan: parsed.plan }) : [];
  const plan = shouldMaterialize ? parsed.plan : { ...parsed.plan, runtime: 'provider-native-if-supported' };
  const selectedProfileGuidance = selectedProfiles.map(profile => [
    '### ' + profile.name + ' (' + profile.role + ')',
    'Description: ' + profile.description,
    'Owner-defined mandate: ' + profile.systemPrompt.slice(0, 900),
    'Preferred model: ' + (profile.defaultModel || 'inherit coordinator model') + '; reasoning: ' + profile.reasoningEffort + '.',
    'Worker ceiling: ' + profile.maxSpecialists + ' assignments; ' + profile.maxConcurrentAgents + ' concurrent workers; ' + Math.round(profile.timeoutMs / 60000) + ' minutes.',
    'Skills: ' + (profile.skills.join(', ') || 'select verified skills relevant to the objective') + '.',
    'Engines: ' + (profile.engines.join(', ') || 'select verified engines relevant to the objective') + '.',
    'Tool policy: ' + profile.toolPolicy.mode + '; allowed: ' + profile.toolPolicy.allowedTools.join(', ') + '; denied: ' + profile.toolPolicy.deniedTools.join(', ') + '.'
  ].join('\n')).join('\n\n');
  const dynamicInstructions = [
    selectedProfileGuidance ? 'OWNER-DEFINED SPECIALIST GUIDANCE SELECTED FOR THIS TASK\n' + selectedProfileGuidance + '\nUse these mandates only for matching independent workstreams. Do not assign the active coordinator profile to itself. Per-profile tool policies are guidance unless the active runtime can enforce per-worker restrictions; they are not a security boundary.' : '',
    customAgents.length ? 'CODEX SPECIALIST PROFILES MATERIALIZED IN THIS PROJECT\n' + customAgents.map(agent => '- ' + agent.name + ' (' + agent.role + '): ' + agent.file).join('\n') + '\nUse only profiles that match independent workstreams.' : '',
    !shouldMaterialize ? 'PROVIDER-NEUTRAL DELEGATION: Use these workstreams and selected owner profiles as the execution plan. Delegate only if the active provider exposes a real native specialist runtime; otherwise execute the workstreams in a sensible sequence. Never claim a specialist was spawned unless the runtime confirms it. Specialists inherit the coordinator permissions and approval gates; this plan does not create a security sandbox.' : ''
  ].filter(Boolean).join('\n\n');
  return { ...parsed, plan, instructions: parsed.instructions + (dynamicInstructions ? '\n\n' + dynamicInstructions : ''), architectureContext, customAgents, selectedProfiles };
}
