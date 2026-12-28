import { buildWorkspaceHandoffContext } from './workspace-handoffs';
import './config/paths';
import { buildProjectEnvironmentContext } from './agent-environment';
import { assembleAgentContext, createAgentContextSections } from './agent-context';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { EventEmitter } from 'node:events';
import { sqlite } from './db';
import { listToolApprovals } from './approval-store';
import { runFakeAdapter, type AdapterEvent } from './agents/fake';
import { runCodingAgentWithFailover, type CodingAgentOptions } from './agents/provider-router';
import { getActiveAntigravityAccountEnvironment, getActiveAntigravitySessionKey } from './agents/antigravity-accounts';
import { getProviderCooldown, type CodingProvider } from './agents/provider-health';
import { verifyProject } from './verification-manager';
import { buildCapabilityLearningContext, recordVerifiedCapabilityLearning } from './capability-learning';
import { loadAgentWorkspaceContext } from './agent-workspace';
import { buildAgentTriadContext } from './agent-triad';
import { buildAgentEvolutionContext } from './agent-evolution';
import { buildCognitionContext, createCognitionNode, linkCognitionNodes } from './agent-cognition';
import { buildWorldModelContext, recordProjectRunOutcome, recordProjectRunStarted } from './agent-world-model';
import { classifyAgentTask, resolveAgentModelProfile } from './agents/agent-runtime';
import { runBoundedRepairLoop } from './repair-loop';
import { createRunCheckpoint, finalizeRunCheckpoint } from './checkpoint-manager';
import { prepareAgentTeam } from './agent-team-bridge';
import { buildDurableMemoryContext, buildTaskHandoffContext, createTaskHandoff, recordTaskHandoffEvent, listTaskHandoffs, saveDurableMemory } from './continuity-memory';

export type RunMode = 'codex' | 'fake';
export type RunRow = {
  id: string; project_id: string; prompt: string; status: string; attempt: number; started_at: string | null;
  ended_at: string | null; error: string | null; usage_json: string | null; mode: RunMode;
};
type ProjectRow = { id: string; path: string; agent_runtime?: string | null; agent_thread_id: string | null };
type StoredEvent = { run_id: string; seq: number; ts: string; kind: string; payload_json: string };
const bus = new EventEmitter();
bus.setMaxListeners(0);
const active = new Map<string, AbortController>();
const taskHandoffByRun = new Map<string, string>();
const terminal = new Set(['unverified', 'verified', 'failed', 'cancelled']);

export function getRun(id: string): RunRow | undefined {
  return sqlite.prepare('SELECT * FROM runs WHERE id = ?').get(id) as RunRow | undefined;
}
export function getRunEvents(id: string, after = 0): StoredEvent[] {
  return sqlite.prepare('SELECT * FROM events WHERE run_id = ? AND seq > ? ORDER BY seq').all(id, after) as StoredEvent[];
}

function getTaskHandoffResumeDepth(taskId: string): number {
  let depth = 0;
  let current: string | null = taskId;
  const seen = new Set<string>();
  while (current && !seen.has(current) && depth < 10) {
    seen.add(current);
    const row = sqlite.prepare('SELECT resumed_from FROM task_handoffs WHERE id=?').get(current) as { resumed_from: string | null } | undefined;
    if (!row?.resumed_from) break;
    depth += 1;
    current = row.resumed_from;
  }
  return depth;
}

/** Recover durable project runs after a backend restart, bounded by handoff depth and approvals. */
export function recoverInterruptedRuns(): number {
  const rows = sqlite.prepare("SELECT id,project_id,prompt,mode,started_at FROM runs WHERE status NOT IN ('unverified','verified','failed','cancelled') ORDER BY started_at DESC").all() as Array<{
    id: string; project_id: string; prompt: string; mode: RunMode; started_at: string | null;
  }>;
  if (!rows.length) return 0;
  let pendingApprovals: Array<{ project_id?: string | null }>;
  try { pendingApprovals = listToolApprovals('pending'); }
  catch (error) {
    console.warn('[project-run-recovery] Approval state unavailable; interrupted project runs will not be auto-resumed.', error instanceof Error ? error.message : error);
    for (const row of rows) setStatus(row.id, 'failed', 'Backend restarted and approval state could not be verified; automatic recovery was withheld.');
    return 0;
  }
  const seenProjects = new Set<string>();
  let resumed = 0;
  for (const row of rows) {
    if (active.has(row.id)) continue;
    const stop = (reason: string) => {
      const fullReason = `Backend restarted; ${reason}`;
      setStatus(row.id, 'failed', fullReason);
      record(row.id, 'run.interrupted', { recoveredAfterRestart: true, autoResumed: false, reason: fullReason });
      record(row.id, 'run.finished', { status: 'failed', note: fullReason });
    };
    if (seenProjects.has(row.project_id)) {
      stop('A newer project run superseded this interrupted run.');
      continue;
    }
    seenProjects.add(row.project_id);
    if (row.mode !== 'codex') {
      stop('The interrupted run was not a real autonomous project run; automatic resume was skipped.');
      continue;
    }
    if (!row.started_at || Date.now() - Date.parse(row.started_at) > 7 * 24 * 60 * 60 * 1000) {
      stop('The interrupted run is older than the seven-day automatic recovery window.');
      continue;
    }
    if (pendingApprovals.some(approval => approval.project_id === row.project_id)) {
      stop('A project action is waiting for owner approval. Automatic resume was withheld to avoid duplicating the pending action.');
      continue;
    }
    const project = sqlite.prepare('SELECT id,path,agent_runtime,agent_thread_id FROM projects WHERE id=?').get(row.project_id) as ProjectRow | undefined;
    if (!project) {
      stop('The original project workspace no longer exists.');
      continue;
    }
    const handoff = sqlite.prepare('SELECT id FROM task_handoffs WHERE source_run_id=? ORDER BY created_at DESC LIMIT 1').get(row.id) as { id: string } | undefined;
    if (!handoff) {
      stop('No durable task handoff exists for this interrupted project run.');
      continue;
    }
    if (getTaskHandoffResumeDepth(handoff.id) >= 2) {
      stop('The task reached its bounded automatic restart-recovery limit; owner review is required.');
      continue;
    }
    const error = 'Backend restarted during this project run. MycoMind is resuming the original objective from its durable task handoff.';
    setStatus(row.id, 'failed', error);
    record(row.id, 'run.interrupted', { recoveredAfterRestart: true, autoResumed: true, sourceHandoffId: handoff.id });
    try {
      const recoveryPrompt = [
        'RESUME AFTER MYCOMIND SERVER RESTART',
        'The owner already authorized the original project assignment. Do not ask them to type continue.',
        'Original project objective:', row.prompt,
        'Inspect the current repository, existing changes, durable task handoff and latest checkpoints. Continue from the last verified point without repeating completed work.',
        'Stay within the original approved scope. Destructive, external, publication, production and cost-incurring actions still require their normal owner approval. Run relevant checks and verify before declaring completion.'
      ].join('\n\n');
      const resumedAs = startRun(project, recoveryPrompt, row.mode);
      record(row.id, 'run.recovery', { resumedAs, sourceHandoffId: handoff.id, recoveryDepth: getTaskHandoffResumeDepth(handoff.id) + 1 });
      resumed += 1;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown project-run recovery error.';
      record(row.id, 'run.recovery.failed', { message });
    }
  }
  if (resumed) console.info(`[project-run-recovery] Resumed ${resumed} interrupted project run(s).`);
  return rows.length;
}
function record(id: string, kind: string, payload: unknown): void {
  const seq = Number((sqlite.prepare('SELECT COALESCE(MAX(seq), 0) + 1 AS next FROM events WHERE run_id = ?').get(id) as { next: number }).next);
  const event: StoredEvent = { run_id: id, seq, ts: new Date().toISOString(), kind, payload_json: JSON.stringify(payload) };
  sqlite.prepare('INSERT INTO events (run_id, seq, ts, kind, payload_json) VALUES (?, ?, ?, ?, ?)').run(id, seq, event.ts, kind, event.payload_json);
  const handoffId = taskHandoffByRun.get(id);
  if (handoffId) recordTaskHandoffEvent(handoffId, kind, payload);
  bus.emit(`run:${id}`, event);
}
export function subscribeRun(id: string, listener: (event: StoredEvent) => void): () => void {
  const key = `run:${id}`; bus.on(key, listener); return () => bus.off(key, listener);
}
function setStatus(id: string, status: string, error: string | null = null): void {
  sqlite.prepare('UPDATE runs SET status = ?, ended_at = ?, error = ? WHERE id = ?').run(status, terminal.has(status) ? new Date().toISOString() : null, error, id);
  record(id, 'run.status', { status, error });
}
function storeAdapterEvent(id: string, event: AdapterEvent): void {
  record(id, event.kind === 'error' ? 'agent.error' : event.kind, event.payload);
}

export function startRun(project: ProjectRow, prompt: string, mode: RunMode, model?: string): string {
  const id = randomUUID();
  sqlite.prepare('INSERT INTO runs (id, project_id, prompt, status, attempt, started_at, mode) VALUES (?, ?, ?, ?, 0, ?, ?)').run(id, project.id, prompt, 'queued', new Date().toISOString(), mode);
  const resumeIntent = /\b(continue|resume|pick up|carry on|keep going|proceed)\b/i.test(prompt);
  const previousTask = resumeIntent ? listTaskHandoffs({ workspaceType: 'project', workspaceId: project.id, limit: 30 }).find(task => ['active','paused','blocked','failed'].includes(task.status)) : undefined;
  const handoff = createTaskHandoff({ workspaceType: 'project', workspaceId: project.id, sourceRunId: id, title: prompt.replace(/\s+/g, ' ').slice(0, 180), objective: prompt, resumedFrom: previousTask?.id });
  taskHandoffByRun.set(id, handoff.id);
  record(id, 'run.status', { status: 'queued', mode });
  const controller = new AbortController();
  active.set(id, controller);
  void executeRun(id, project, prompt, mode, controller, model);
  return id;
}
async function executeRun(id: string, project: ProjectRow, prompt: string, mode: RunMode, controller: AbortController, model?: string): Promise<void> {
  // Pin the account identity for this run so a manual account switch cannot
  // move a session ID into another Google account's conversation namespace.
  const antigravitySessionProvider = getActiveAntigravitySessionKey();
  const antigravityAccountEnvironment = getActiveAntigravityAccountEnvironment();
  let preRef: string | null = null;
  let activeProvider: CodingProvider = ['codex', 'antigravity', 'gemini-cli'].includes(project.agent_runtime || '')
    ? project.agent_runtime as CodingProvider
    : 'antigravity';
  const researchMode = /\b(deep research|comprehensive research|research report)\b/i.test(prompt);
  const taskClass = classifyAgentTask(prompt, researchMode);
  const agentRuntimeProfile = resolveAgentModelProfile({ taskClass, configuredModel: model });
  let maxConcurrentAgents = agentRuntimeProfile.maxConcurrentAgents;
  const getSessionId = (provider: CodingProvider): string | null => {
    const sessionProvider = provider === 'antigravity' ? antigravitySessionProvider : provider;
    const saved = sqlite.prepare('SELECT session_id FROM project_agent_sessions WHERE project_id = ? AND provider = ?').get(project.id, sessionProvider) as { session_id: string } | undefined;
    if (saved?.session_id) return saved.session_id;
    return provider === 'codex' ? project.agent_thread_id : null;
  };
  const saveSessionId = (provider: CodingProvider, sessionId: string) => {
    const sessionProvider = provider === 'antigravity' ? antigravitySessionProvider : provider;
    const now = new Date().toISOString();
    sqlite.prepare(`
      INSERT INTO project_agent_sessions (project_id, provider, session_id, updated_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(project_id, provider) DO UPDATE SET session_id = excluded.session_id, updated_at = excluded.updated_at
    `).run(project.id, sessionProvider, sessionId, now);
    if (provider === 'codex') sqlite.prepare('UPDATE projects SET agent_thread_id = ?, updated_at = ? WHERE id = ?').run(sessionId, now, project.id);
  };
  const selectProvider = (provider: CodingProvider, reason?: string) => {
    const previous = activeProvider;
    activeProvider = provider;
    sqlite.prepare('UPDATE projects SET agent_runtime = ?, updated_at = ? WHERE id = ?').run(provider, new Date().toISOString(), project.id);
    record(id, 'agent.provider', { provider, previousProvider: previous, reason: reason || null });
    record(id, 'message', { text: reason ? `Switching coding engine to ${provider}: ${reason}` : `Coding engine selected: ${provider}.` });
    if (reason) record(id, 'agent.integration.warning', { message: `${reason} MycoMind selected ${provider} as the next available free coding agent.` });
  };
  const getAgentOptions = (): CodingAgentOptions => ({ maxConcurrentAgents, maxSpecialists: agentRuntimeProfile.maxSpecialists, taskClass, taskHandoffId: taskHandoffByRun.get(id), researchMode });
  try {
    setStatus(id, 'building');
    record(id, 'run.started', { mode, realAgent: mode === 'codex' });
    try { record(id, 'world-model.project-state', recordProjectRunStarted(project.id,id)); } catch (error) { record(id, 'world-model.warning', { message: error instanceof Error ? error.message : 'Could not update project world state.' }); }
    const agentWorkspaceContext = await loadAgentWorkspaceContext(undefined, prompt, 11_000);
    const taskContext = buildTaskHandoffContext({ workspaceType: 'project', workspaceId: project.id, limit: 3, excludeTaskId: taskHandoffByRun.get(id) });
    const memoryContext = buildDurableMemoryContext(prompt, { projectId: project.id, limit: 8 });
    const capabilityContext = buildCapabilityLearningContext(prompt, project.id);
    const triadContext = buildAgentTriadContext(prompt);
    const evolutionContext = buildAgentEvolutionContext(prompt);
    const cognitionContext = buildCognitionContext(prompt, { projectId: project.id, limit: 6 });
    const worldModelContext = buildWorldModelContext(prompt, { scopeType: 'project', scopeId: project.id });
    const environmentContext = buildProjectEnvironmentContext({ scopeType: 'project', scopeId: project.id });
    const reasoningInstructions = 'Before substantial project work, use mycomind_environment_inspect; if missing or stale, call mycomind_environment_scan. Inspect existing architecture and dependencies before proposing changes. For consequential choices, formulate at least two viable action plans and use mycomind_world_model_compare_plans when relevant variables exist. Distinguish observed facts from hypotheses, state assumptions and uncertainty, and after verified execution record material outcomes with mycomind_world_model_observe. These tools simulate or observe; they do not execute plans.';
    const contextSections = createAgentContextSections({
      foundation: agentWorkspaceContext,
      taskContinuity: taskContext,
      durableMemory: memoryContext,
      verifiedLearnings: capabilityContext,
      agentTriad: triadContext,
      agentEvolution: evolutionContext,
      cognitiveRecords: cognitionContext,
      environment: environmentContext,
      worldModel: worldModelContext,
      reasoningPolicy: reasoningInstructions,
      environmentKind: 'project'
    });
    contextSections.push({ id: 'workspace-handoffs', title: 'Cross-workspace mission handoffs', source: 'native project-scoped workspace handoffs', content: buildWorkspaceHandoffContext(project.id, null), priority: 95, maxChars: 4500 });
    let continuityContext = assembleAgentContext(contextSections, { query: prompt, maxChars: 32_000 }).text;
    const activeHandoffId = taskHandoffByRun.get(id);
    if (mode === 'codex') {
      try {
        const materializeCodexProfiles = activeProvider === 'codex' && !getProviderCooldown('codex');
        const team = await prepareAgentTeam(project.path, prompt, { maxSpecialists: agentRuntimeProfile.maxSpecialists, materialize: materializeCodexProfiles });
        maxConcurrentAgents = Math.min(maxConcurrentAgents, Math.max(1, Math.floor(team.plan.max_concurrent_agents || 1)));
        record(id, 'agent.roster', { backend: team.roster.backend, agents: team.roster.agents.map(agent => ({ name: agent.name, title: agent.title })), maxConcurrentSpecialists: team.roster.max_concurrent_specialists });
        record(id, 'agent.plan', { provider: activeProvider, runtime: team.plan.runtime, mode: team.plan.mode, taskClass, maxConcurrentAgents, plannerMaxConcurrentAgents: team.plan.max_concurrent_agents, maxSpecialists: agentRuntimeProfile.maxSpecialists, suggestedWorkstreams: team.plan.suggested_workstreams, selectedProfiles: team.selectedProfiles.map(profile => ({ id: profile.id, name: profile.name, role: profile.role, preferredProvider: profile.preferredProvider, defaultModel: profile.defaultModel })), bulkWorkDetected: team.plan.bulk_work_detected, executionPerformed: false });
        contextSections.push(
          { id: 'canonical-architecture', title: 'Canonical architecture and capability inventory', source: 'repository architecture decisions and capability inventory', content: team.architectureContext, priority: 97, maxChars: 5_500 },
          { id: 'delegation-plan', title: 'Task-specific specialist delegation plan', source: 'native Python swarm planner and selected owner profiles', content: team.instructions, priority: 89, maxChars: 6_500 }
        );
        continuityContext = assembleAgentContext(contextSections, { query: prompt, maxChars: 34_000 }).text;
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown agent-team bridge error.';
        record(id, 'agent.integration.warning', { message: 'Specialist planning could not be loaded; continuing with the selected provider agent. ' + message });
      }
    }
    const coordinatedPrompt = [
      activeHandoffId ? 'MYCOMIND ACTIVE TASK HANDOFF ID: ' + activeHandoffId + '\nThe orchestrator records progress and independent verification. Do not claim tests or verification passed unless the verifier confirms them.' : '',
      continuityContext,
      'CURRENT PROJECT TASK\n' + prompt
    ].filter(Boolean).join('\n\n');
    if (mode === 'codex') {
      preRef = await createRunCheckpoint(project.path, id);
      sqlite.prepare('UPDATE runs SET pre_ref = ? WHERE id = ?').run(preRef, id);
      record(id, 'git.checkpoint', { stage: 'before', ref: preRef, message: 'Pre-run Git checkpoint secured.' });
    }
    let userFacingMessageCount = 0;
    const executeProjectAgentPass = async (passPrompt: string) => {
      const stream = mode === 'fake'
        ? runFakeAdapter(passPrompt, controller.signal)
        : runCodingAgentWithFailover({
            prompt: passPrompt,
            workingDirectory: project.path,
            preferredProvider: activeProvider,
            getSessionId,
            signal: controller.signal,
            onSessionId: saveSessionId,
            onProviderChange: selectProvider,
            selectedModel: model,
            workspaceContext: project.id,
            agentOptions: getAgentOptions(),
            antigravityAccountEnvironment
          });
      for await (const event of stream) {
        storeAdapterEvent(id, event);
        if (event.kind === 'message' && event.payload.text.trim()) userFacingMessageCount++;
      }
    };
    await executeProjectAgentPass(mode === 'fake' ? prompt : coordinatedPrompt);
    if (mode === 'codex' && !userFacingMessageCount && !controller.signal.aborted) {
      record(id, 'agent.recovery', { message: 'The agent completed without a final response. Inspecting the current project state and attempting one recovery pass without repeating completed work.' });
      await executeProjectAgentPass([
        coordinatedPrompt,
        'RECOVERY INSTRUCTION — The previous pass ended without a final user-facing response. Inspect the current project and Git diff first. Determine whether any requested work was actually completed; do not repeat or overwrite completed work. If the task remains incomplete, continue it safely and verify the result. Then return a concise final response. If blocked, state the exact blocker and remaining work.'
      ].join('\n\n'));
    }
    if (mode === 'codex' && !userFacingMessageCount) throw new Error('The coding agent completed without a final response, including after one recovery attempt. The project will not be marked verified.');
    if (controller.signal.aborted) throw new DOMException('Run cancelled', 'AbortError');

    if (mode === 'fake') {
      try { recordProjectRunOutcome(project.id,id,null,0); } catch (error) { record(id,'world-model.warning',{message:error instanceof Error?error.message:'Could not close project world state.'}); }
      setStatus(id, 'unverified');
      record(id, 'run.finished', { status: 'unverified', note: 'Fake adapter test only; no build or repair was performed.' });
      return;
    }

    setStatus(id, 'verifying');
    record(id, 'run.verification.started', { note: 'Independent verifier is checking the project.' });
    const projectsRoot = resolve(process.env.MYCOMIND_PROJECTS_ROOT || resolve(process.cwd(), 'workspace/projects'));
    const result = await runBoundedRepairLoop({
      maxAttempts: 3,
      verify: async () => {
        if (controller.signal.aborted) throw new DOMException('Run cancelled', 'AbortError');
        const verification = await verifyProject({ id: project.id, path: project.path }, projectsRoot, prompt);
        record(id, 'verification.result', {
          verificationId: verification.id,
          status: verification.status,
          checks: verification.checks.map(check => ({
            name: check.name, status: check.status, summary: check.summary,
            output: check.output?.slice(-3500)
          }))
        });
        return verification;
      },
      repair: async (failure, attempt, repairPrompt) => {
        if (controller.signal.aborted) throw new DOMException('Run cancelled', 'AbortError');
        setStatus(id, 'repairing');
        record(id, 'repair.attempt', {
          attempt, maxAttempts: 3,
          failedChecks: failure.checks.filter(check => check.status === 'failed').map(check => check.name)
        });
        const repairStream = runCodingAgentWithFailover({
          prompt: repairPrompt,
          workingDirectory: project.path,
          preferredProvider: activeProvider,
          getSessionId,
          signal: controller.signal,
          onSessionId: saveSessionId,
          onProviderChange: selectProvider,
          selectedModel: model,
          workspaceContext: project.id,
          agentOptions: getAgentOptions(),
          antigravityAccountEnvironment
        });
        for await (const event of repairStream) storeAdapterEvent(id, event);
        if (controller.signal.aborted) throw new DOMException('Run cancelled', 'AbortError');
        setStatus(id, 'verifying');
        record(id, 'run.verification.started', { note: 'Rechecking after repair attempt ' + attempt + '.' });
      }
    });
    if (controller.signal.aborted) throw new DOMException('Run cancelled', 'AbortError');

    if (result.stopReason === 'verified') {
      try {
        recordVerifiedCapabilityLearning({ projectId: project.id, runId: id, task: prompt, summary: 'Independent project verification passed after ' + result.attempts + ' repair attempt(s).', verificationStatus: 'verified', checks: [{ name: 'independent project verification', status: 'passed' }] });
      } catch (error) { record(id, 'capability.learning.warning', { message: error instanceof Error ? error.message : 'Could not save verified capability learning.' }); }
      try {
        const evidence = createCognitionNode({ kind: 'evidence', title: 'Independent project verification passed', content: `The project verifier passed this task after ${result.attempts} repair attempt(s). Run ID: ${id}.`, confidence: 'verified', scopeType: 'project', scopeId: project.id, source: 'project_verifier', sourceRef: id });
        const outcome = createCognitionNode({ kind: 'outcome', title: `Verified outcome: ${prompt.replace(/\s+/g, ' ').slice(0, 150)}`, content: `Task completed and independently verified. Run ID: ${id}.`, confidence: 'verified', scopeType: 'project', scopeId: project.id, source: 'project_run', sourceRef: id });
        linkCognitionNodes({ fromId: evidence.id, toId: outcome.id, relation: 'supports', note: 'Independent verifier confirmed this outcome.' });
      } catch (error) { record(id, 'cognition.capture.warning', { message: error instanceof Error ? error.message : 'Could not record verified cognitive outcome.' }); }
      try { saveDurableMemory({ scopeType: 'project', scopeId: project.id, memoryType: 'checkpoint', title: `Verified project checkpoint: ${prompt.replace(/\s+/g, ' ').slice(0, 140)}`, content: `Task: ${prompt.slice(0, 3000)}\nIndependent verification passed after ${result.attempts} repair attempt(s). Run ID: ${id}.`, confidence: 'verified', source: 'project_run', sourceRef: id }); } catch (error) { record(id, 'memory.write.warning', { message: error instanceof Error ? error.message : 'Could not save project memory.' }); }
      try { const evaluations=recordProjectRunOutcome(project.id,id,true,result.attempts); if(evaluations.length)record(id,'world-model.evaluation',{observations:evaluations.map(item=>item.comparisons)}); } catch(error) { record(id,'world-model.warning',{message:error instanceof Error?error.message:'Could not evaluate world-model predictions.'}); }
      setStatus(id, 'verified');
      record(id, 'run.finished', {
        status: 'verified',
        attempts: result.attempts,
        note: result.attempts === 0
          ? 'Independent verification passed. No repair was needed.'
          : 'Independent verification passed after ' + result.attempts + ' repair attempt(s).'
      });
    } else {
      try { saveDurableMemory({ scopeType: 'project', scopeId: project.id, memoryType: 'checkpoint', title: `Unverified project checkpoint: ${prompt.replace(/\s+/g, ' ').slice(0, 140)}`, content: `Task: ${prompt.slice(0, 3000)}\nIndependent verification did not pass. Stop reason: ${result.stopReason}. Run ID: ${id}.`, confidence: 'unverified', source: 'project_run', sourceRef: id }); } catch (error) { record(id, 'memory.write.warning', { message: error instanceof Error ? error.message : 'Could not save project memory.' }); }
      const note = result.stopReason === 'repeated_failure'
        ? 'Stopped repairing because the same verification failure repeated.'
        : 'Stopped after the maximum of three repair attempts; independent verification still fails.';
      try { const evaluations=recordProjectRunOutcome(project.id,id,false,result.attempts); if(evaluations.length)record(id,'world-model.evaluation',{observations:evaluations.map(item=>item.comparisons)}); } catch(error) { record(id,'world-model.warning',{message:error instanceof Error?error.message:'Could not evaluate world-model predictions.'}); }
      setStatus(id, 'failed', note);
      record(id, 'run.finished', { status: 'failed', attempts: result.attempts, stopReason: result.stopReason, note });
    }
  } catch (error) {
    if (controller.signal.aborted || (error instanceof Error && error.name === 'AbortError')) {
      setStatus(id, 'cancelled');
      record(id, 'run.finished', { status: 'cancelled', note: 'Run cancelled.' });
    } else {
      const message = error instanceof Error ? error.message : 'Agent run failed.';
      try { recordProjectRunOutcome(project.id,id,false,0); } catch (worldError) { record(id,'world-model.warning',{message:worldError instanceof Error?worldError.message:'Could not close project world state.'}); }
      setStatus(id, 'failed', message);
      record(id, 'agent.error', { message });
      record(id, 'run.finished', { status: 'failed', note: message });
    }
  } finally {
    if (mode === 'codex' && preRef) {
      try {
        const summary = await finalizeRunCheckpoint(project.path, id, preRef);
        sqlite.prepare('UPDATE runs SET post_ref = ? WHERE id = ?').run(summary.postRef, id);
        record(id, 'git.checkpoint', { stage: 'after', ...summary });
      } catch (error) {
        record(id, 'git.checkpoint.error', { message: error instanceof Error ? error.message : 'Could not save the run diff.' });
      }
    }
    active.delete(id);
    taskHandoffByRun.delete(id);
  }
}

export function cancelRun(id: string): boolean {
  const controller = active.get(id);
  if (!controller) return false;
  controller.abort();
  return true;
}
