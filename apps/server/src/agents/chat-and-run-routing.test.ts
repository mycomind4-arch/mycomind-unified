import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { chmodSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

const tempEnv = vi.hoisted(() => {
  const base = (process.env.TMPDIR || '/tmp').replace(/\/$/, '');
  const dir = `${base}/mycomind-routing-integration-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const projectsRoot = `${dir}/workspace/projects`;
  const invocationsPath = `${dir}/agy-calls.jsonl`;
  const fakeAgy = `${dir}/fake-agy`;

  process.env.MYCOMIND_HOME = dir;
  process.env.MYCOMIND_DB_PATH = `${dir}/db.sqlite`;
  process.env.MYCOMIND_APPROVAL_DB_PATH = `${dir}/approvals.sqlite`;
  process.env.MYCOMIND_APPROVAL_DB = `${dir}/approvals.sqlite`;
  process.env.MYCOMIND_PROJECTS_ROOT = projectsRoot;
  process.env.MYCOMIND_AGY_PATH = fakeAgy;
  return { dir, projectsRoot, invocationsPath, fakeAgy };
});

mkdirSync(tempEnv.projectsRoot, { recursive: true });
function writeDefaultFakeAgy() {
  writeFileSync(tempEnv.fakeAgy, `#!/usr/bin/env node
const fs = require('node:fs');
const readline = require('node:readline');
const argv = process.argv.slice(2);
const convIdx = argv.indexOf('--conversation');
const incomingConv = convIdx >= 0 ? argv[convIdx + 1] : null;
const convId = incomingConv || 'agy-session-' + Date.now();
const rl = readline.createInterface({ input: process.stdin });
rl.on('line', (line) => {
  let prompt = '';
  try { prompt = JSON.parse(line).message?.content || ''; } catch {}
  fs.appendFileSync(${JSON.stringify(tempEnv.invocationsPath)}, JSON.stringify({ incomingConv, convId, prompt }) + '\\n');
  console.log(JSON.stringify({ event: 'init', conversation_id: convId }));
  console.log(JSON.stringify({ event: 'result', result: { conversation_id: convId, status: 'SUCCESS', response: 'Antigravity reply\\n\\nSecond line' } }));
});
`, 'utf8');
  chmodSync(tempEnv.fakeAgy, 0o755);
}
writeDefaultFakeAgy();

import { sqlite } from '../db';
import { runCodexAdapter } from './codex';
import { recoverInterruptedConversationAgents, runConversationAgent } from './chat-agent';
import { startAgentRun } from '../agent-performance';
import { createTaskHandoff } from '../continuity-memory';
import { readConversationActivity } from '../conversation-activity';
import { createConversation, listConversationMessages, saveConversationMessage, searchConversations } from '../ai-provider';
import { createAgentProfile } from './agent-config';
import { prepareAgentTeam } from '../agent-team-bridge';
import { getRun, getRunEvents, recoverInterruptedRuns, startRun } from '../run-manager';

vi.mock('./codex', () => ({ runCodexAdapter: vi.fn() }));
vi.mock('../agent-team-bridge', () => ({
  prepareAgentTeam: vi.fn(async (_projectPath: string, _task: string, options: { materialize?: boolean } = {}) => ({
    roster: { enabled: true, backend: 'python', max_concurrent_specialists: 2, agents: [], coordination: 'test', permissions_note: 'Specialists inherit coordinator permissions.' },
    plan: { mode: 'parallel', max_concurrent_agents: 2, suggested_workstreams: ['research', 'implementation', 'verification'], suggested_specialists: [], bulk_work_detected: true, parallelism_reason: 'Independent workstreams', execution_performed: false, runtime: options.materialize === false ? 'provider-native-if-supported' : 'codex-native-subagents' },
    instructions: options.materialize === false ? 'PROVIDER-NEUTRAL DELEGATION: use native provider specialists when available.' : 'CODEX NATIVE SPECIALIST PROFILES AVAILABLE.',
    architectureContext: 'TEST ARCHITECTURE CONTEXT',
    customAgents: [],
    selectedProfiles: []
  }))
}));

function readCalls(): Array<{ incomingConv: string | null; convId: string; prompt: string }> {
  try {
    return readFileSync(tempEnv.invocationsPath, 'utf8').trim().split('\n').filter(Boolean).map(line => JSON.parse(line));
  } catch {
    return [];
  }
}

async function waitForRunEnd(runId: string) {
  for (let i = 0; i < 100; i++) {
    const run = getRun(runId);
    if (run && ['verified', 'unverified', 'failed', 'cancelled'].includes(run.status)) return run;
    await new Promise(resolve => setTimeout(resolve, 40));
  }
  throw new Error('Timed out waiting for project run to finish.');
}

beforeEach(() => {
  sqlite.prepare("DELETE FROM coding_provider_health").run();
  rmSync(tempEnv.invocationsPath, { force: true });
  writeDefaultFakeAgy();
  vi.clearAllMocks();
});

afterAll(() => {
  delete process.env.MYCOMIND_AGY_PATH;
  rmSync(tempEnv.dir, { recursive: true, force: true });
});

describe('Antigravity chat and project-run routing', () => {
  it('answers a pure greeting without invoking a coding provider', async () => {
    const conversation = createConversation('Greeting');
    const result = await runConversationAgent(conversation.id, 'hello');
    expect(result.provider).toBe('local-greeting');
    expect(result.answer).toContain("I'm MycoMind");
    expect(readCalls()).toHaveLength(0);
  });

  it('routes an agent-owned conversation with the persisted Autonomous Entrepreneur mandate', async () => {
    const conversation = createConversation('Business operator', 'autonomous-entrepreneur');
    const saved = sqlite.prepare('SELECT agent_id FROM conversations WHERE id=?').get(conversation.id) as { agent_id: string };
    expect(saved.agent_id).toBe('autonomous-entrepreneur');

    const result = await runConversationAgent(conversation.id, 'Find a practical first revenue opportunity.');
    expect(result.provider).toBe('antigravity');
    const call = readCalls()[0];
    expect(call.prompt).toContain('ACTIVE AGENT IDENTITY: MoneyMind');
    expect(call.prompt).toContain('Work from evidence, not hype.');
    expect(call.prompt).toContain('never represent projected income as earned income.');
    expect(call.prompt).toContain('Do not spend money');
  });

  it('gives implementation chat the real task budget and explicit project-access boundaries', async () => {
    const projectPath = join(tempEnv.projectsRoot, 'redact-desk');
    mkdirSync(projectPath, { recursive: true });
    const now = new Date().toISOString();
    sqlite.prepare(`INSERT INTO projects (id,slug,name,path,template,agent_runtime,created_at,updated_at)
      VALUES ('redact-desk','redact-desk','Redact Desk',?,'test','antigravity',?,?)`).run(projectPath, now, now);
    sqlite.prepare('INSERT INTO approved_filesystem_roots (id,path,access,created_at) VALUES (?,?,?,?)')
      .run('approved-test-root', tempEnv.projectsRoot, 'read-write', now);
    const conversation = createConversation('Landing page build');
    const result = await runConversationAgent(conversation.id, 'Make a landing page for Redact Desk.');
    expect(result.provider).toBe('antigravity');
    const prompt = readCalls()[0].prompt;
    expect(prompt).toContain('This is an implementation request, not a request for advice or a plan alone.');
    expect(prompt).toContain('15 minute time budget');
    expect(prompt).toContain('Redact Desk (redact-desk)');
    expect(prompt).toContain('REGISTERED PROJECT WORKSPACES');
    expect(prompt).toContain('This conversation belongs to the active project');
    expect(prompt).toContain('Implementation and delivery contract');
    expect(prompt).toContain('Run the most relevant tests, type checks, build or preview checks available');
    const activity = readConversationActivity(conversation.id);
    const verificationEvent = activity.events.find(event => event.kind === 'agent.verification');
    expect(verificationEvent).toBeTruthy();
    expect(JSON.parse(verificationEvent!.payload_json).status).toBe('failed');
    expect(activity.events.some(event => event.kind === 'agent.recovery')).toBe(true);
  });

  it('automatically recovers once when a provider reports success without a final response', async () => {
    const countFile = join(tempEnv.dir, 'agy-empty-response-count');
    writeFileSync(tempEnv.fakeAgy, `#!/usr/bin/env node
const fs = require('node:fs');
const readline = require('node:readline');
const rl = readline.createInterface({ input: process.stdin });
rl.on('line', (line) => {
  let prompt = '';
  try { prompt = JSON.parse(line).message?.content || ''; } catch {}
  fs.appendFileSync(${JSON.stringify(tempEnv.invocationsPath)}, JSON.stringify({ prompt }) + '\\n');
  const count = fs.existsSync(${JSON.stringify(countFile)}) ? Number(fs.readFileSync(${JSON.stringify(countFile)}, 'utf8')) + 1 : 1;
  fs.writeFileSync(${JSON.stringify(countFile)}, String(count));
  console.log(JSON.stringify({ event: 'init', conversation_id: 'agy-recovery-session' }));
  console.log(JSON.stringify({ event: 'result', result: { conversation_id: 'agy-recovery-session', status: 'SUCCESS', response: count === 1 ? '' : 'Recovered: inspected the workspace and completed the final response.' } }));
});
`, 'utf8');
    chmodSync(tempEnv.fakeAgy, 0o755);
    const conversation = createConversation('Recover empty response');
    const result = await runConversationAgent(conversation.id, 'Build a small landing page and verify it.');
    expect(result.answer).toContain('Recovered: inspected the workspace');
    expect(readCalls()).toHaveLength(3);
    expect(readCalls()[1].prompt).toContain('RECOVERY INSTRUCTION');
    expect(readCalls()[2].prompt).toContain('verification failed');
    const activity = readConversationActivity(conversation.id);
    expect(activity.events.some(event => event.kind === 'agent.recovery')).toBe(true);
    expect(activity.finished).toBe(true);
  });

  it('applies an independent agent profile and its bounded runtime configuration to chat', async () => {
    const profile = createAgentProfile({
      name: 'Research Specialist', description: 'Investigates evidence and source quality.',
      systemPrompt: 'You are a dedicated research specialist. Cite sources and distinguish fact from inference.',
      role: 'research', preferredProvider: 'antigravity', defaultModel: 'gpt-5.6-luna',
      reasoningEffort: 'high', maxConcurrentAgents: 2, maxSpecialists: 1, timeoutMs: 600000
    });
    const conversation = createConversation('Independent researcher', profile.id);
    const result = await runConversationAgent(conversation.id, 'Research the current market and identify the strongest evidence-backed opportunities.');
    expect(result.provider).toBe('antigravity');
    const call = readCalls()[0];
    expect(call.prompt).toContain('ACTIVE AGENT IDENTITY: Research Specialist (profile v1)');
    expect(call.prompt).toContain('ROLE: research. PREFERRED MODEL: gpt-5.6-luna (owner-profile). REASONING: high. MAX SPECIALISTS: 1. TIME BUDGET: 10 minutes.');
    expect(call.prompt).toContain('distinguish fact from inference');
    const agentMemory = sqlite.prepare("SELECT scope_type,scope_id,confidence,source FROM durable_memories WHERE scope_type='agent' AND scope_id=? AND source='agent_conversation_checkpoint'").get(profile.id) as { scope_type: string; scope_id: string; confidence: string; source: string };
    expect(agentMemory).toMatchObject({ scope_type: 'agent', scope_id: profile.id, confidence: 'unverified', source: 'agent_conversation_checkpoint' });
    const runMetrics = sqlite.prepare('SELECT agent_id,provider,model,task_class,status,duration_ms FROM agent_runs WHERE conversation_id=?').get(conversation.id) as any;
    expect(runMetrics).toMatchObject({ agent_id: profile.id, provider: 'antigravity', model: 'gpt-5.6-luna', task_class: 'research', status: 'succeeded' });
    expect(runMetrics.duration_ms).toBeGreaterThanOrEqual(0);
  });

  it('searches conversation history by title and message content', () => {
    const conversation = createConversation('Project Atlas launch plan');
    saveConversationMessage(conversation.id, 'user', 'Prepare the launch checklist and validation steps.', 'gpt-6-luna', null);
    expect(searchConversations('Atlas').some(result => result.id === conversation.id)).toBe(true);
    const contentMatch = searchConversations('validation steps').find(result => result.id === conversation.id);
    expect(contentMatch?.snippet).toContain('validation steps');
    expect(searchConversations('x').some(result => result.id === conversation.id)).toBe(false);
  });

  it('automatically resumes an interrupted substantial conversation task after server restart', async () => {
    const conversation = createConversation('Restart recovery');
    const originalObjective = 'Build a small landing page and verify it with the available checks.';
    saveConversationMessage(conversation.id, 'user', originalObjective, 'gpt-6-luna', null);
    const oldRunId = startAgentRun({ agentId: 'main', conversationId: conversation.id, provider: 'antigravity', model: 'gpt-6-luna', taskClass: 'implementation', maxConcurrentAgents: 2, maxSpecialists: 1 });
    const handoff = createTaskHandoff({ workspaceType: 'conversation', workspaceId: conversation.id, title: 'Build a small landing page', objective: originalObjective });

    expect(recoverInterruptedConversationAgents()).toBe(1);
    expect((sqlite.prepare('SELECT status FROM agent_runs WHERE id=?').get(oldRunId) as { status: string }).status).toBe('failed');

    let messages = listConversationMessages(conversation.id);
    for (let attempt = 0; attempt < 200 && !messages.some(message => message.role === 'assistant'); attempt += 1) {
      await new Promise(resolve => setTimeout(resolve, 50));
      messages = listConversationMessages(conversation.id);
    }
    expect(messages.some(message => message.role === 'assistant' && message.content.includes('Antigravity reply'))).toBe(true);
    const recoveryCall = readCalls().find(call => call.prompt.includes('RESUME AFTER MYCOMIND SERVER RESTART'));
    expect(recoveryCall?.prompt).toContain(originalObjective);
    const resumedHandoff = sqlite.prepare('SELECT id,resumed_from FROM task_handoffs WHERE workspace_id=? AND id<>? ORDER BY created_at DESC LIMIT 1').get(conversation.id, handoff.id) as { id: string; resumed_from: string | null };
    expect(resumedHandoff.resumed_from).toBe(handoff.id);
  });

  it('preserves the active agent identity and mandate when Codex team setup succeeds', async () => {
    const profile = createAgentProfile({
      name: 'Legal Research Specialist',
      description: 'Researches legal sources and distinguishes binding authority from commentary.',
      systemPrompt: 'You are a careful legal research specialist. Cite primary authorities and state jurisdiction and effective dates.',
      role: 'research',
      preferredProvider: 'codex',
      defaultModel: 'gpt-6-luna',
      reasoningEffort: 'high',
      maxConcurrentAgents: 2,
      maxSpecialists: 1,
      timeoutMs: 600000
    });
    const conversation = createConversation('Legal research agent', profile.id);
    vi.mocked(prepareAgentTeam).mockResolvedValueOnce({
      roster: { enabled: true, backend: 'codex', max_concurrent_specialists: 2, agents: [], coordination: 'test', permissions_note: 'Inherited permissions' },
      plan: { mode: 'parallel', max_concurrent_agents: 2, suggested_workstreams: ['legal research'], suggested_specialists: [], bulk_work_detected: false, parallelism_reason: 'Independent sources', execution_performed: false, runtime: 'codex-native-subagents' },
      instructions: 'TEAM COORDINATOR INSTRUCTIONS',
      architectureContext: 'OWNER-APPROVED ARCHITECTURE CONTEXT',
      customAgents: [],
      selectedProfiles: []
    });

    let capturedPrompt = '';
    vi.mocked(runCodexAdapter).mockImplementation(async function* (agentPrompt) {
      capturedPrompt = agentPrompt;
      yield { kind: 'message', payload: { text: 'Codex response' } };
    });

    const result = await runConversationAgent(conversation.id, 'Research the legal requirements and cite controlling authorities.');
    expect(result.provider).toBe('codex');
    expect(capturedPrompt).toContain('ACTIVE AGENT IDENTITY: Legal Research Specialist (profile v1)');
    expect(capturedPrompt).toContain('ROLE: research. PREFERRED MODEL: gpt-6-luna (owner-profile). REASONING: high.');
    expect(capturedPrompt).toContain('You are a careful legal research specialist.');
    expect(capturedPrompt).toContain('TEAM COORDINATOR INSTRUCTIONS');
    expect(capturedPrompt).toContain('OWNER-APPROVED ARCHITECTURE CONTEXT');
    expect(prepareAgentTeam).toHaveBeenCalledWith(expect.any(String), 'Research the legal requirements and cite controlling authorities.', { activeAgentId: profile.id, maxSpecialists: 1, materialize: true });
  });

  it('fails over chat from Codex to Antigravity, persists session continuity, and uses real newlines', async () => {
    vi.mocked(runCodexAdapter).mockImplementation(async function* () {
      throw new Error('429 quota exceeded');
    });

    const conversation = createConversation('Failover chat');
    sqlite.prepare('INSERT INTO conversation_agent_preferences (conversation_id, preferred_provider, updated_at) VALUES (?, ?, ?)').run(conversation.id, 'codex', new Date().toISOString());
    const first = await runConversationAgent(conversation.id, 'Remember this: codename is Cedar.');
    expect(first.provider).toBe('antigravity');
    expect(first.answer).toBe('Antigravity reply\n\nSecond line');

    const pref = sqlite.prepare('SELECT preferred_provider FROM conversation_agent_preferences WHERE conversation_id=?').get(conversation.id) as { preferred_provider: string };
    expect(pref.preferred_provider).toBe('antigravity');
    const session = sqlite.prepare('SELECT session_id FROM conversation_agent_sessions WHERE conversation_id=? AND provider=?').get(conversation.id, 'antigravity') as { session_id: string };
    expect(session.session_id).toMatch(/^agy-session-/);

    const memories = sqlite.prepare("SELECT content, confidence FROM durable_memories WHERE scope_type='global' AND source='explicit_owner_request'").all() as Array<{ content: string; confidence: string }>;
    expect(memories.some(memory => memory.confidence === 'confirmed' && memory.content.includes('Cedar'))).toBe(true);

    const second = await runConversationAgent(conversation.id, 'codename Cedar');
    expect(second.provider).toBe('antigravity');

    const calls = readCalls();
    expect(calls).toHaveLength(2);
    expect(calls[0].prompt).toContain('MYCOMIND PERSISTENT AGENT FOUNDATION');
    expect(calls[0].prompt).toContain('## SOUL.md');
    expect(calls[0].prompt).toContain('Never claim an action, test, backup, commit, push, deployment, or verification succeeded unless evidence confirms it.');
    expect(calls[0].incomingConv).toBeNull();
    expect(calls[1].incomingConv).toBe(session.session_id);
    expect(calls[1].prompt).not.toContain('\\n\\n');
    expect(calls[1].prompt).toContain('\n\nCURRENT USER TASK\n');
    expect(calls[1].prompt).toContain('Cedar');
    expect(runCodexAdapter).toHaveBeenCalledTimes(1);
  });

  it('automatically resumes an interrupted project run from its durable task handoff', async () => {
    const projectPath = join(tempEnv.projectsRoot, 'restart-project');
    mkdirSync(projectPath, { recursive: true });
    writeFileSync(join(projectPath, 'README.md'), '# Restart Project\n', 'utf8');
    execFileSync('git', ['init', '-q'], { cwd: projectPath });
    execFileSync('git', ['config', 'user.name', 'Test'], { cwd: projectPath });
    execFileSync('git', ['config', 'user.email', 'test@example.invalid'], { cwd: projectPath });
    execFileSync('git', ['add', 'README.md'], { cwd: projectPath });
    execFileSync('git', ['commit', '-qm', 'init'], { cwd: projectPath });
    const now = new Date().toISOString();
    sqlite.prepare(`INSERT INTO projects (id,slug,name,path,template,agent_runtime,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)`)
      .run('restart-project', 'restart-project', 'Restart Project', projectPath, 'test', 'antigravity', now, now);
    sqlite.prepare('INSERT INTO approved_filesystem_roots (id,path,access,created_at) VALUES (?,?,?,?)')
      .run('restart-project-root', projectPath, 'read-write', now);
    const originalObjective = 'Inspect the existing project and prepare a verified implementation plan.';
    const oldRunId = 'interrupted-project-run';
    sqlite.prepare('INSERT INTO runs (id,project_id,prompt,status,attempt,started_at,mode) VALUES (?,?,?,?,?,?,?)')
      .run(oldRunId, 'restart-project', originalObjective, 'building', 0, now, 'codex');
    const oldHandoff = createTaskHandoff({ workspaceType: 'project', workspaceId: 'restart-project', sourceRunId: oldRunId, title: 'Inspect the existing project', objective: originalObjective });

    expect(recoverInterruptedRuns()).toBe(1);
    expect(getRun(oldRunId)?.status).toBe('failed');
    const recoveryEvent = getRunEvents(oldRunId).find(event => event.kind === 'run.recovery');
    expect(recoveryEvent).toBeTruthy();
    const resumedAs = JSON.parse(recoveryEvent!.payload_json).resumedAs as string;
    const resumedRun = getRun(resumedAs);
    expect(resumedRun?.prompt).toContain('RESUME AFTER MYCOMIND SERVER RESTART');
    expect(resumedRun?.prompt).toContain(originalObjective);
    const resumedHandoff = sqlite.prepare('SELECT resumed_from FROM task_handoffs WHERE source_run_id=?').get(resumedAs) as { resumed_from: string | null };
    expect(resumedHandoff.resumed_from).toBe(oldHandoff.id);
    const finished = await waitForRunEnd(resumedAs);
    expect(['verified','unverified','failed','cancelled']).toContain(finished.status);
    expect(readCalls().some(call => call.prompt.includes('RESUME AFTER MYCOMIND SERVER RESTART'))).toBe(true);
  });

  it('fails over a project run before mutations and resumes Antigravity session without failing over after mutations', async () => {
    const projectPath = join(tempEnv.projectsRoot, 'demo-project');
    mkdirSync(projectPath, { recursive: true });
    writeFileSync(join(projectPath, 'README.md'), '# Demo\n', 'utf8');
    execFileSync('git', ['init', '-q'], { cwd: projectPath });
    execFileSync('git', ['config', 'user.name', 'Test'], { cwd: projectPath });
    execFileSync('git', ['config', 'user.email', 'test@example.invalid'], { cwd: projectPath });
    execFileSync('git', ['add', 'README.md'], { cwd: projectPath });
    execFileSync('git', ['commit', '-qm', 'init'], { cwd: projectPath });

    const now = new Date().toISOString();
    sqlite.prepare(`
      INSERT INTO projects (id, slug, name, path, template, agent_runtime, agent_thread_id, preview_port, created_at, updated_at)
      VALUES ('proj-1', 'demo-project', 'Demo Project', ?, 'test', 'codex', NULL, NULL, ?, ?)
    `).run(projectPath, now, now);

    vi.mocked(runCodexAdapter).mockImplementation(async function* () {
      throw new Error('429 quota exceeded');
    });

    const run1Id = startRun({ id: 'proj-1', path: projectPath, agent_runtime: 'codex', agent_thread_id: null }, 'Inspect this project.', 'codex');
    await waitForRunEnd(run1Id);

    const events1 = getRunEvents(run1Id);
    expect(events1.some(event => event.kind === 'agent.provider' && event.payload_json.includes('antigravity'))).toBe(true);
    const updatedProject = sqlite.prepare('SELECT agent_runtime FROM projects WHERE id=?').get('proj-1') as { agent_runtime: string };
    expect(updatedProject.agent_runtime).toBe('antigravity');
    const savedSession = sqlite.prepare('SELECT session_id FROM project_agent_sessions WHERE project_id=? AND provider=?').get('proj-1', 'antigravity') as { session_id: string };
    expect(savedSession.session_id).toMatch(/^agy-session-/);

    // Second project run starts on Antigravity and passes saved session ID.
    const run2Id = startRun({ id: 'proj-1', path: projectPath, agent_runtime: updatedProject.agent_runtime, agent_thread_id: null }, 'Continue inspection.', 'codex');
    await waitForRunEnd(run2Id);
    const run2PlanEvent = getRunEvents(run2Id).find(event => event.kind === 'agent.plan');
    expect(run2PlanEvent).toBeTruthy();
    const run2Plan = JSON.parse(run2PlanEvent!.payload_json);
    expect(run2Plan.provider).toBe('antigravity');
    expect(run2Plan.runtime).toBe('provider-native-if-supported');
    expect(run2Plan.executionPerformed).toBe(false);
    const calls = readCalls();
    expect(calls[calls.length - 1].incomingConv).toBe(savedSession.session_id);
    const run2InitialCall = calls.find(call => call.incomingConv === savedSession.session_id && call.prompt.includes('Continue inspection.'));
    expect(run2InitialCall?.prompt).toContain('PROVIDER-NEUTRAL DELEGATION');

    // Mutation-safety check: if Codex emits file_change before quota error, do NOT fail over.
    sqlite.prepare("DELETE FROM coding_provider_health").run();
    const callsBeforeMutation = calls.length;
    vi.mocked(runCodexAdapter).mockImplementation(async function* () {
      yield { kind: 'file_change', payload: { changes: [{ path: 'README.md', kind: 'update' }] } };
      throw new Error('429 quota exceeded');
    });

    const run3Id = startRun({ id: 'proj-1', path: projectPath, agent_runtime: 'codex', agent_thread_id: null }, 'Update README.', 'codex');
    const run3 = await waitForRunEnd(run3Id);
    expect(run3.status).toBe('failed');
    expect(run3.error).toMatch(/already started project operations/);
    expect(readCalls()).toHaveLength(callsBeforeMutation);
  });
});
