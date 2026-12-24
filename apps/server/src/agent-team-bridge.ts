import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { resolve } from 'node:path';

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

/** Connects the existing Python agent roster/planner and canonical architecture records to an active run. */
export async function prepareAgentTeam(projectPath: string, task: string): Promise<AgentTeamContext> {
  const project = resolve(projectPath);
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
  const parsed = JSON.parse(stdout) as Omit<AgentTeamContext, 'architectureContext'>;
  if (!parsed.roster?.enabled || !Array.isArray(parsed.roster.agents) || !parsed.plan || !parsed.instructions) {
    throw new Error('The legacy agent-team bridge returned an incomplete configuration.');
  }
  return { ...parsed, architectureContext };
}
