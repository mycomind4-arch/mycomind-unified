import { execFile } from 'node:child_process';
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

/** Connects the existing Python agent roster/planner to the active TypeScript run. */
export async function prepareAgentTeam(projectPath: string, task: string): Promise<AgentTeamContext> {
  const project = resolve(projectPath);
  const repositoryRoot = resolve(process.env.MYCOMIND_SOURCE_ROOT || process.cwd());
  const python = process.env.MYCOMIND_PYTHON?.trim() || 'python3';
  const { stdout } = await execFileAsync(python, ['-c', bridgeScript, project, task], {
    cwd: repositoryRoot,
    timeout: 15_000,
    maxBuffer: 1024 * 1024,
    env: process.env
  });
  const parsed = JSON.parse(stdout) as AgentTeamContext;
  if (!parsed.roster?.enabled || !Array.isArray(parsed.roster.agents) || !parsed.plan || !parsed.instructions) {
    throw new Error('The legacy agent team returned an incomplete configuration.');
  }
  return parsed;
}
