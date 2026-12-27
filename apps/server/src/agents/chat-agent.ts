import { mkdir } from 'node:fs/promises';
import { buildProjectEnvironmentContext } from '../agent-environment';
import { assembleAgentContext, createAgentContextSections } from '../agent-context';
import { resolve } from 'node:path';
import { sqlite } from '../db';
import { listConversationMessages, saveConversationMessage } from '../ai-provider';
import { getApprovals } from '../approval-manager';
import { runCodingAgentWithFailover } from './provider-router';
import { getActiveAntigravityAccountEnvironment, getActiveAntigravitySessionKey } from './antigravity-accounts';
import { getProviderCooldown, type CodingProvider } from './provider-health';
import { prepareAgentTeam } from '../agent-team-bridge';
import { buildDurableMemoryContext, buildTaskHandoffContext, createTaskHandoff, recordTaskHandoffEvent, updateTaskHandoff, listTaskHandoffs, saveDurableMemory, saveExplicitOwnerInstruction } from '../continuity-memory';
import { beginConversationActivity, finishConversationActivity, publishConversationActivity, publishConversationFailure } from '../conversation-activity';
import { buildCapabilityLearningContext } from '../capability-learning';
import { loadAgentWorkspaceContext } from '../agent-workspace';
import { buildAgentTriadContext } from '../agent-triad';
import { buildAgentEvolutionContext } from '../agent-evolution';
import { buildCognitionContext } from '../agent-cognition';
import { buildWorldModelContext } from '../agent-world-model';
import { classifyAgentTask, resolveAgentModelProfile } from './agent-runtime';
import { getAgentProfile } from './agent-config';
import { finishAgentRun, recordAgentRunEvent, startAgentRun } from '../agent-performance';
import { runAgentWorkflow } from '../agent-workflow';
import { verifyProject } from '../verification-manager';
import { runBoundedRepairLoop } from '../repair-loop';

const activeConversations = new Set<string>();
const activeConversationControllers = new Map<string, AbortController>();

export function cancelConversationAgent(id: string): boolean {
  const controller = activeConversationControllers.get(id);
  if (!controller) return false;
  controller.abort();
  return true;
}

export async function runConversationAgent(id: string, prompt: string, model?: string, researchMode = false, providerOverride?: CodingProvider, executionOverrides: { timeoutMs?: number; maxConcurrentAgents?: number; maxSpecialists?: number } = {}): Promise<{ answer: string; provider: CodingProvider | 'local-greeting' }> {
  if (activeConversations.has(id)) throw new Error('This conversation already has an active request.');
  activeConversations.add(id);
  const controller = new AbortController();
  activeConversationControllers.set(id, controller);
  beginConversationActivity(id);
  let activityStatus: 'completed' | 'failed' | 'cancelled' = 'failed';
  let taskHandoffId: string | null = null;
  let agentRunId: string | null = null;
  let runStartedAt = 0;
  let runError: string | null = null;
  let providerForMetrics: CodingProvider = providerOverride || 'antigravity';
  let modelForMetrics: string | undefined;
  try {
    const row = sqlite.prepare('SELECT agent_thread_id, agent_id, project_id FROM conversations WHERE id=?').get(id) as { agent_thread_id: string | null; agent_id: string | null; project_id: string } | undefined;
    if (!row) throw new Error('Conversation not found.');
    const agentProfile = row.agent_id ? getAgentProfile(row.agent_id) : undefined;
    if (row.agent_id && (!agentProfile || !agentProfile.enabled)) throw new Error('This agent is unavailable or disabled.');

    const preference = sqlite.prepare('SELECT preferred_provider FROM conversation_agent_preferences WHERE conversation_id=?').get(id) as { preferred_provider: string } | undefined;
    let activeProvider: CodingProvider = providerOverride || (['codex', 'antigravity', 'gemini-cli', 'ollama'].includes(preference?.preferred_provider || '')
      ? preference!.preferred_provider as CodingProvider
      : agentProfile?.preferredProvider && agentProfile.preferredProvider !== 'auto'
        ? agentProfile.preferredProvider
        : 'antigravity');
    providerForMetrics = activeProvider;

    // Pure greetings need neither a coding agent nor a model invocation.
    // Keep this deliberately narrow so task requests still use the agent.
    if (!researchMode && /^(?:hi|hello|hey|hiya|howdy|good morning|good afternoon|good evening)[\s!.,?]*$/i.test(prompt.trim())) {
      activityStatus = 'completed';
      return { answer: "Hello! I'm MycoMind. What can I help you accomplish today?", provider: 'local-greeting' };
    }

    // Conversations belonging to the same project share its real workspace.
    // Conversation history and agent memory remain separate; project files and project-scoped memory are shared.
    const project = sqlite.prepare('SELECT id,name,path FROM projects WHERE id=?').get(row.project_id) as { id: string; name: string; path: string } | undefined;
    if (!project?.path) throw new Error('The project attached to this conversation is unavailable.');
    const root = resolve(project.path);
    await mkdir(root, { recursive: true });

    const taskClass = classifyAgentTask(prompt, researchMode);
    const agentRuntimeProfile = resolveAgentModelProfile({
      taskClass, configuredModel: agentProfile?.defaultModel || model,
      requestedConcurrency: executionOverrides.maxConcurrentAgents === undefined
        ? agentProfile?.maxConcurrentAgents
        : Math.min(agentProfile?.maxConcurrentAgents ?? 6, executionOverrides.maxConcurrentAgents),
      requestedSpecialists: executionOverrides.maxSpecialists === undefined
        ? agentProfile?.maxSpecialists
        : Math.min(agentProfile?.maxSpecialists ?? 6, executionOverrides.maxSpecialists),
      configuredTimeoutMs: executionOverrides.timeoutMs === undefined
        ? agentProfile?.timeoutMs
        : Math.min(agentProfile?.timeoutMs ?? executionOverrides.timeoutMs, executionOverrides.timeoutMs),
      configuredReasoningEffort: agentProfile?.reasoningEffort
    });
    let maxConcurrentAgents = agentRuntimeProfile.maxConcurrentAgents;
    modelForMetrics = agentRuntimeProfile.model;
    publishConversationActivity(id, { kind: 'message', payload: { text: `Task identified as ${taskClass.replace('-', ' ')} · ${agentRuntimeProfile.reasoningEffort} reasoning · up to ${agentRuntimeProfile.maxSpecialists} specialists · ${Math.round(agentRuntimeProfile.timeoutMs / 60000)} minute execution budget.` } });
    agentRunId = startAgentRun({
      agentId: agentProfile?.id || 'mycomind-main', conversationId: id, provider: activeProvider,
      model: agentRuntimeProfile.model, taskClass, maxConcurrentAgents,
      maxSpecialists: agentRuntimeProfile.maxSpecialists
    });
    runStartedAt = Date.now();
    const agentWorkspaceContext = await loadAgentWorkspaceContext(undefined, prompt, 11_000);
    const taskContext = buildTaskHandoffContext({ workspaceType: 'conversation', workspaceId: id, limit: 3 });
    const memoryContext = buildDurableMemoryContext(prompt, { projectId: project.id, conversationId: id, agentId: agentProfile?.id, limit: 10 });
    const capabilityContext = buildCapabilityLearningContext(prompt);
    const triadContext = buildAgentTriadContext(prompt);
    const evolutionContext = buildAgentEvolutionContext(prompt);
    const cognitionContext = buildCognitionContext(prompt, { conversationId: id, limit: 6 });
    const worldModelContext = buildWorldModelContext(prompt, { scopeType: 'project', scopeId: project.id });
    const environmentContext = buildProjectEnvironmentContext({ scopeType: 'project', scopeId: project.id });
    const registeredProjects = sqlite.prepare('SELECT name,slug,path FROM projects ORDER BY updated_at DESC LIMIT 100').all() as Array<{ name: string; slug: string; path: string }>;
    const approvedRoots = sqlite.prepare('SELECT path,access FROM approved_filesystem_roots ORDER BY path').all() as Array<{ path: string; access: string }>;
    const projectAccessContext = [
      'REGISTERED PROJECT WORKSPACES:',
      ...(registeredProjects.length ? registeredProjects.map(project => `- ${project.name} (${project.slug}) · ${project.path}`) : ['- No projects are currently registered in MycoMind.']),
      '', 'EXPLICITLY APPROVED FILESYSTEM ROOTS:',
      ...(approvedRoots.length ? approvedRoots.map(root => `- ${root.path} · ${root.access}`) : ['- No external filesystem roots are approved.']),
      '', 'ACCESS AND ROUTING RULES:',
      `- This conversation belongs to the active project ${project.name} (${project.id}) and runs directly in its registered workspace: ${project.path}.`,
      '- All conversations and agents in this project share its files, objectives, research and artifacts. Agent instructions and agent memory remain distinct.',
      '- Do not switch to another project unless the owner explicitly changes the active project.',
      '- Never claim a file change unless the change was made in this project workspace and verified.'
    ].join('\n');
    const reasoningInstructions = 'For substantial work in the active shared project workspace, inspect its environment inventory and scan it if missing or stale. Inspect the project-scoped world model before consequential planning; compare competing plans with the simulator when suitable variables exist. Separate observations from hypotheses, state uncertainty, and record verified outcomes. Simulation is not execution.';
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
    contextSections.push({
      id: 'registered-project-access', title: 'Registered projects and filesystem access',
      source: 'MycoMind local project registry and explicit filesystem grants',
      content: projectAccessContext, priority: 98, maxChars: 4200
    });
    if (taskClass === 'implementation') contextSections.push({
      id: 'implementation-delivery-contract', title: 'Implementation and delivery contract',
      source: 'MycoMind execution policy', priority: 99, maxChars: 3200,
      content: [
        'This is an implementation request, not a request for advice or a plan alone.',
        '1. Convert the request into a short list of observable acceptance criteria.',
        '2. Inspect the current workspace, relevant files, existing components, dependencies and available tools before changing anything.',
        '3. Build the requested working artifact. Prefer existing maintained components and preserve unrelated work.',
        '4. Run the most relevant tests, type checks, build or preview checks available. Inspect the actual output and fix failures before stopping.',
        '5. If a command or approach fails, diagnose the concrete error and try a materially different safe approach instead of repeating it blindly.',
        '6. Keep the owner informed with concise, concrete progress updates. If blocked, state the exact blocker and preserve the work already completed.',
        '7. Report the files changed, checks actually run, results, remaining gaps and any required next action. Never claim a preview, test, file write or deployment succeeded without evidence.',
        'Workspace boundary: this turn is running in the active project workspace shared by its conversations and participating agents. Verify actual file changes. Do not deploy or publish without explicit authorization.'
      ].join('\n')
    });
    // Answer capability questions in chat instead of treating them as edit requests.
    // Conversation capabilities operate within the active project's shared workspace.
    contextSections.push({
      id: 'chat-capability-truth', title: 'Chat and source-code access',
      source: 'MycoMind runtime architecture',
      content: 'Every conversation belongs to an active project and runs in that project’s shared working directory. Conversations and participating agents share project files, objectives, research and artifacts, while each agent keeps its own identity and memory. Use the selected project for requested work; do not silently switch projects. Do not claim you changed files without evidence. A question about capabilities is not itself authorization to edit code. Do not deploy or publish without explicit approval. Always return a useful text response, including when a tool or provider fails.',
      priority: 100, maxChars: 1500
    });
    const resumeIntent = /\b(continue|resume|pick up|carry on|keep going|proceed)\b/i.test(prompt);
    const previousTask = resumeIntent ? listTaskHandoffs({ workspaceType: 'conversation', workspaceId: id, limit: 30 }).find(task => ['active','paused','blocked','failed'].includes(task.status)) : undefined;
    const handoff = createTaskHandoff({ workspaceType: 'conversation', workspaceId: id, title: prompt.replace(/\s+/g, ' ').slice(0, 180), objective: prompt, resumedFrom: previousTask?.id });
    taskHandoffId = handoff.id;
    // Explicit remember/save requests and topic-avoidance instructions become
    // confirmed global preferences, so they remain available in later chats.
    saveExplicitOwnerInstruction(prompt, `conversation:${id}`);
    const agentProfileContext = agentProfile ? [
      'ACTIVE AGENT IDENTITY: ' + agentProfile.name + ' (profile v' + agentProfile.version + ')',
      'ROLE: ' + agentProfile.role + '. PREFERRED MODEL: ' + agentRuntimeProfile.model + ' (' + agentRuntimeProfile.modelSelection + '). REASONING: ' + agentRuntimeProfile.reasoningEffort + '. MAX SPECIALISTS: ' + agentRuntimeProfile.maxSpecialists + '. TIME BUDGET: ' + Math.round(agentRuntimeProfile.timeoutMs / 60000) + ' minutes.',
      agentProfile.description,
      'ASSIGNED SKILLS: ' + (agentProfile.skills.join(', ') || 'task-selected from the shared skill library') + '.',
      'ASSIGNED ENGINES: ' + (agentProfile.engines.join(', ') || 'select from the verified shared engine catalog') + '.',
      'AGENT OPERATING MANDATE (apply throughout this conversation):',
      agentProfile.systemPrompt,
      agentProfile.id === 'mycomind-main' ? 'You are the primary MyCoMind agent and orchestrator. Coordinate specialist agents, keep project-wide continuity, and remain accountable for the outcome.' : 'Keep this specialist agent identity distinct from the primary MyCoMind agent. Use its mandate to prioritize and frame work, while preserving all MyCoMind permissions, approval gates and verification rules.'
    ].join('\n\n') : '';
    if (agentProfileContext) contextSections.push({
      id: 'active-agent-profile', title: 'Active sidebar agent identity and mandate',
      source: 'owner-configured agent profile', content: agentProfileContext, priority: 100, maxChars: 13_500
    });
    let coordinatedPrompt = '';
    const prepareCoordinatedPrompt = async () => {
      let continuityContext = assembleAgentContext(contextSections, { query: prompt, maxChars: 34_000 }).text;
      coordinatedPrompt = [continuityContext, 'CURRENT USER TASK\n' + prompt].filter(Boolean).join('\n\n');

      if (agentRuntimeProfile.maxSpecialists > 0) {
        try {
          const materializeCodexProfiles = activeProvider === 'codex' && !getProviderCooldown('codex');
          const team = await prepareAgentTeam(root, prompt, { activeAgentId: agentProfile?.id, maxSpecialists: agentRuntimeProfile.maxSpecialists, materialize: materializeCodexProfiles });
          maxConcurrentAgents = Math.min(maxConcurrentAgents, Math.max(1, Math.floor(team.plan.max_concurrent_agents || 1)));
          // Add team-only sources to the shared context policy without replacing
          // the profile, memory, skills or current-task context.
          contextSections.push(
            { id: 'canonical-architecture', title: 'Canonical architecture and capability inventory', source: 'repository architecture decisions and capability inventory', content: team.architectureContext, priority: 97, maxChars: 5_500 },
            { id: 'delegation-plan', title: 'Task-specific specialist delegation plan', source: 'native Python swarm planner and selected owner profiles', content: team.instructions, priority: 89, maxChars: 6_500 },
            ...team.selectedProfiles.map(profile => ({
              id: 'specialist-memory-' + profile.id,
              title: profile.name + ' persistent specialist memory',
              source: 'project-shared memory plus this specialist agent’s private memory',
              content: buildDurableMemoryContext(prompt, { projectId: project.id, agentId: profile.id, limit: 5 }),
              priority: 84,
              maxChars: 3_500
            }))
          );
          continuityContext = assembleAgentContext(contextSections, { query: prompt, maxChars: 34_000 }).text;
          coordinatedPrompt = [
            continuityContext,
            'ACTIVE TASK HANDOFF ID: ' + handoff.id,
            'ACTIVE PROFILE EXECUTION CEILING: ' + agentRuntimeProfile.maxConcurrentAgents + ' concurrent specialist workers; ' + agentRuntimeProfile.maxSpecialists + ' total assignments. The active profile budget overrides the general task plan.',
            'CURRENT USER TASK\n' + prompt
          ].filter(Boolean).join('\n\n');
        } catch (error) {
          console.warn('[mycomind-agent-team] Conversation delegation setup unavailable; continuing with the selected coding agent.', error instanceof Error ? error.message : 'unknown bridge error');
        }
      }
      return coordinatedPrompt;
    };

    // Pin both the profile and its isolated HOME for the full turn. A manual
    // switch in Settings only affects subsequent turns.
    const antigravitySessionProvider = getActiveAntigravitySessionKey();
    const antigravityAccountEnvironment = getActiveAntigravityAccountEnvironment();
    const getSessionId = (provider: CodingProvider): string | null => {
      const sessionProvider = provider === 'antigravity' ? antigravitySessionProvider : provider;
      const saved = sqlite.prepare('SELECT session_id FROM conversation_agent_sessions WHERE conversation_id=? AND provider=?').get(id, sessionProvider) as { session_id: string } | undefined;
      if (saved?.session_id) return saved.session_id;
      return provider === 'codex' ? row.agent_thread_id : null;
    };
    const saveSessionId = (provider: CodingProvider, sessionId: string) => {
      const now = new Date().toISOString();
      sqlite.prepare(`
        INSERT INTO conversation_agent_sessions (conversation_id, provider, session_id, updated_at)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(conversation_id, provider) DO UPDATE SET session_id=excluded.session_id, updated_at=excluded.updated_at
      `).run(id, provider === 'antigravity' ? antigravitySessionProvider : provider, sessionId, now);
      if (provider === 'codex') sqlite.prepare('UPDATE conversations SET agent_thread_id=? WHERE id=?').run(sessionId, id);
    };
    const selectProvider = (provider: CodingProvider, reason?: string) => {
      activeProvider = provider;
      providerForMetrics = provider;
      const now = new Date().toISOString();
      if (provider !== 'ollama') {
        sqlite.prepare(`
          INSERT INTO conversation_agent_preferences (conversation_id, preferred_provider, updated_at)
          VALUES (?, ?, ?)
          ON CONFLICT(conversation_id) DO UPDATE SET preferred_provider=excluded.preferred_provider, updated_at=excluded.updated_at
        `).run(id, provider, now);
      }
      publishConversationActivity(id, {
        kind: 'message',
        payload: { text: reason ? `Switching coding engine to ${provider}: ${reason}` : `Coding engine selected: ${provider}.` }
      });
    };

    const workflowResult = await runAgentWorkflow({
      runId: agentRunId || handoff.id,
      conversationId: id,
      projectId: project.id,
      taskClass,
      prompt
    }, {
      prepare: prepareCoordinatedPrompt,
      onStage: (stage, details) => {
        if (stage === 'recover') publishConversationActivity(id, {
          kind: 'agent.recovery',
          payload: { message: 'The agent finished without a user-facing response. Checking the workspace and attempting one recovery pass without repeating completed work.' }
        });
        if (stage === 'verification_finished') publishConversationActivity(id, {
          kind: 'agent.verification',
          payload: {
            status: (details?.status as 'verified' | 'unverified' | 'not_applicable' | 'failed') || 'unverified',
            summary: typeof details?.summary === 'string' ? details.summary : 'No independent verification evidence was supplied.'
          }
        });
      },
      verify: async () => {
        if (taskClass !== 'implementation') {
          return {
            status: 'unverified' as const,
            summary: `No independent verifier is configured for task class "${taskClass}". Response delivery is not evidence of objective completion.`
          };
        }
        const projectsRoot = resolve(process.env.MYCOMIND_PROJECTS_ROOT || resolve(process.cwd(), 'workspace/projects'));
        let latestVerificationId = '';
        const result = await runBoundedRepairLoop({
          maxAttempts: 3,
          verify: async () => {
            const verification = await verifyProject({ id: project.id, path: project.path }, projectsRoot, prompt);
            latestVerificationId = verification.id;
            return verification;
          },
          repair: async (_failure, attempt, repairPrompt) => {
            publishConversationActivity(id, {
              kind: 'agent.recovery',
              payload: { message: `Independent verification failed. Starting targeted repair attempt ${attempt} of 3.` }
            });
            const repairStream = runCodingAgentWithFailover({
              prompt: [coordinatedPrompt, repairPrompt].filter(Boolean).join('\n\n'),
              workingDirectory: root,
              preferredProvider: activeProvider,
              getSessionId,
              signal: controller.signal,
              onSessionId: saveSessionId,
              onProviderChange: selectProvider,
              selectedModel: agentRuntimeProfile.model,
              workspaceContext: `project:${project.id}`,
              agentOptions: {
                maxConcurrentAgents, maxSpecialists: agentRuntimeProfile.maxSpecialists, timeoutMs: agentRuntimeProfile.timeoutMs,
                reasoningEffort: agentRuntimeProfile.reasoningEffort, model: agentRuntimeProfile.model, taskClass, taskHandoffId: handoff.id,
                researchMode, allowLocalFallback: activeProvider === 'ollama'
              },
              antigravityAccountEnvironment
            });
            for await (const event of repairStream) {
              if (agentRunId) recordAgentRunEvent(agentRunId, event);
              publishConversationActivity(id, event);
              if (taskHandoffId) recordTaskHandoffEvent(taskHandoffId, event.kind, event.payload);
            }
          }
        });
        const verification = result.verification;
        const failed = verification.checks.filter(check => check.status === 'failed');
        const passed = verification.checks.filter(check => check.status === 'passed');
        const summary = `Project verification ${verification.status}; repair attempts: ${result.attempts}; stop reason: ${result.stopReason}. ${passed.length} checks passed, ${failed.length} failed. ` +
          verification.checks.map(check => `${check.name}: ${check.status} — ${check.summary}`).join(' | ').slice(0, 1500);
        return {
          status: result.stopReason === 'verified' ? 'verified' as const : 'failed' as const,
          summary,
          evidence: verification.checks.map(check => ({
            kind: 'project-check',
            description: `${check.name}: ${check.status} — ${check.summary}`,
            reference: latestVerificationId
          }))
        };
      },
      execute: async passPrompt => {
        const passMessages: string[] = [];
        for await (const event of runCodingAgentWithFailover({
          prompt: passPrompt,
          workingDirectory: root,
          preferredProvider: activeProvider,
          getSessionId,
          signal: controller.signal,
          onSessionId: saveSessionId,
          onProviderChange: selectProvider,
          selectedModel: agentRuntimeProfile.model,
          workspaceContext: `project:${project.id}`,
          agentOptions: {
            maxConcurrentAgents, maxSpecialists: agentRuntimeProfile.maxSpecialists, timeoutMs: agentRuntimeProfile.timeoutMs,
            reasoningEffort: agentRuntimeProfile.reasoningEffort, model: agentRuntimeProfile.model, taskClass, taskHandoffId: handoff.id,
            researchMode, allowLocalFallback: activeProvider === 'ollama'
          },
          antigravityAccountEnvironment
        })) {
          if (event.kind === 'message_partial') {
            publishConversationActivity(id, { kind: 'assistant.delta', payload: { text: event.payload.text } });
            continue;
          }
          if (agentRunId) recordAgentRunEvent(agentRunId, event);
          publishConversationActivity(id, event);
          if (taskHandoffId) recordTaskHandoffEvent(taskHandoffId, event.kind, event.payload);
          if (event.kind === 'message' && event.payload.text.trim()) passMessages.push(event.payload.text.trim());
        }
        return passMessages.join('\n\n').trim();
      }
    });
    const answer = workflowResult.answer;
    if (!answer) throw new Error('The agent completed without a final response, including after one recovery attempt. No completion is being claimed.');
    const verificationLabel = workflowResult.verification.status === 'verified' ? 'independently verified' : workflowResult.verification.status === 'failed' ? 'verification failed' : workflowResult.verification.status === 'not_applicable' ? 'verification not applicable' : 'not independently verified';
    // Preserve the verifier's actual outcome; response delivery is not task completion.
    saveDurableMemory({
      scopeType: 'conversation', scopeId: id, memoryType: 'checkpoint',
      title: `Conversation checkpoint: ${prompt.replace(/\s+/g, ' ').slice(0, 150)}`,
      content: `User task: ${prompt.slice(0, 3000)}\n\nAgent response (${verificationLabel}): ${answer.slice(0, 6000)}\n\nVerification: ${workflowResult.verification.summary.slice(0, 1200)}`,
      confidence: workflowResult.verification.status === 'verified' ? 'verified' : 'unverified', source: 'conversation_agent', sourceRef: id
    });
    if (prompt.trim().length >= 40) {
      saveDurableMemory({
        scopeType: 'project', scopeId: project.id, memoryType: 'checkpoint',
        title: `Project checkpoint: ${prompt.replace(/\s+/g, ' ').slice(0, 140)}`,
        content: `Agent: ${agentProfile?.name || 'MyCoMind'}\nConversation: ${id}\nUser task: ${prompt.slice(0, 2500)}\nAgent response (${verificationLabel}): ${answer.slice(0, 5000)}\n\nVerification: ${workflowResult.verification.summary.slice(0, 1000)}`,
        confidence: workflowResult.verification.status === 'verified' ? 'verified' : 'unverified', source: 'project_conversation_checkpoint', sourceRef: id
      });
    }
    if (agentProfile && prompt.trim().length >= 40) {
      saveDurableMemory({
        scopeType: 'agent', scopeId: agentProfile.id, memoryType: 'checkpoint',
        title: `Agent checkpoint: ${prompt.replace(/\s+/g, ' ').slice(0, 140)}`,
        content: `Conversation: ${id}\nUser task: ${prompt.slice(0, 2500)}\nAgent response (${verificationLabel}): ${answer.slice(0, 5000)}\n\nVerification: ${workflowResult.verification.summary.slice(0, 1000)}`,
        confidence: workflowResult.verification.status === 'verified' ? 'verified' : 'unverified', source: 'agent_conversation_checkpoint', sourceRef: id
      });
    }
    activityStatus = 'completed';
    if (taskHandoffId) updateTaskHandoff(taskHandoffId, {
      status: workflowResult.verification.status === 'verified' ? 'completed' : workflowResult.verification.status === 'failed' ? 'failed' : 'paused',
      currentState: `Response delivered by ${activeProvider}. Verification: ${workflowResult.verification.status} — ${workflowResult.verification.summary.slice(0, 700)}`,
      nextAction: workflowResult.verification.status === 'verified'
        ? 'Continue with the next dependent task.'
        : workflowResult.verification.status === 'failed'
          ? 'Inspect the failed verification evidence and repair the remaining defect.'
          : 'Run an appropriate independent verification before treating the requested objective as complete.',
      completedWork: workflowResult.verification.status === 'verified'
        ? 'Agent response delivered and objective independently verified.'
        : 'Agent response delivered; objective completion remains unverified.'
    });
    return { answer, provider: activeProvider };
  } catch (error) {
    runError = error instanceof Error ? error.message : String(error);
    if (!controller.signal.aborted) publishConversationFailure(id, runError);
    throw error;
  } finally {
    if (controller.signal.aborted) {
      activityStatus = 'cancelled';
      if (taskHandoffId) updateTaskHandoff(taskHandoffId, { status: 'paused', currentState: 'Conversation request cancelled by the owner. Durable progress and evidence are retained.', nextAction: 'Resume from the last recorded checkpoint when ready.' });
    } else if (taskHandoffId && activityStatus === 'failed') {
      updateTaskHandoff(taskHandoffId, { status: 'failed', currentState: 'Conversation agent turn ended before a response was delivered.', nextAction: 'Review the last activity and retry after resolving the recorded error.' });
    }
    if (agentRunId) finishAgentRun(agentRunId, {
      status: activityStatus === 'completed' ? 'succeeded' : activityStatus,
      provider: providerForMetrics, model: modelForMetrics,
      durationMs: runStartedAt ? Date.now() - runStartedAt : 0, error: runError
    });
    finishConversationActivity(id, { status: activityStatus });
    activeConversationControllers.delete(id);
    activeConversations.delete(id);
  }
}

/**
 * Resume substantial conversation assignments that were still running when the
 * previous server process stopped. The original user message and task handoff
 * remain the source of truth; a new agent run resumes from that durable context.
 */
export function recoverInterruptedConversationAgents(): number {
  const interrupted = sqlite.prepare(`SELECT id,conversation_id,provider,model,task_class,started_at
    FROM agent_runs WHERE status='running' AND conversation_id IS NOT NULL ORDER BY started_at DESC`).all() as Array<{
      id: string; conversation_id: string; provider: string; model: string | null; task_class: string; started_at: string;
    }>;
  if (!interrupted.length) return 0;
  let pendingApprovals: Array<{ conversation_id?: string | null }>;
  try { pendingApprovals = getApprovals('pending'); }
  catch (error) {
    console.warn('[conversation-recovery] Approval state unavailable; interrupted tasks will not be auto-resumed.', error instanceof Error ? error.message : error);
    return 0;
  }
  const seenConversations = new Set<string>();
  let resumed = 0;
  for (const run of interrupted) {
    const failInterruptedRun = (reason: string) => finishAgentRun(run.id, {
      status: 'failed', provider: run.provider, model: run.model || undefined,
      durationMs: Math.max(0, Date.now() - Date.parse(run.started_at)), error: reason
    });
    if (activeConversations.has(run.conversation_id)) continue;
    if (seenConversations.has(run.conversation_id)) {
      failInterruptedRun('A newer conversation run superseded this interrupted run.');
      continue;
    }
    seenConversations.add(run.conversation_id);
    if (['simple','simple-chat','greeting'].includes(run.task_class)) {
      failInterruptedRun('Backend restarted during a short conversational response; no autonomous work was resumed.');
      continue;
    }
    if (pendingApprovals.some(approval => approval.conversation_id === run.conversation_id)) {
      failInterruptedRun('The interrupted task is waiting for an owner approval. Its handoff is retained; no duplicate action was started.');
      continue;
    }
    const messages = listConversationMessages(run.conversation_id);
    const latestUser = [...messages].reverse().find(message => message.role === 'user');
    if (!latestUser || Date.parse(latestUser.created_at) > Date.parse(run.started_at) + 1000) {
      failInterruptedRun('The conversation changed after this run started; automatic resume was skipped to avoid executing a superseded request.');
      continue;
    }
    const handoff = listTaskHandoffs({ workspaceType: 'conversation', workspaceId: run.conversation_id, limit: 30 })
      .find(task => ['active','paused','blocked','failed'].includes(task.status));
    const objective = String(handoff?.objective || latestUser.content).slice(0, 24_000);
    if (!objective.trim()) {
      failInterruptedRun('No durable task objective was available to resume.');
      continue;
    }
    const supportedProvider = ['codex','antigravity','gemini-cli','ollama'].includes(run.provider)
      ? run.provider as CodingProvider : undefined;
    const model = run.model || latestUser.model || 'gpt-6-luna';
    const resumePrompt = [
      'RESUME AFTER MYCOMIND SERVER RESTART',
      'The owner already authorized the original assignment. Do not ask them to type continue.',
      'Original user objective:', objective,
      'Inspect the current conversation workspace and the previous durable task handoff. Continue from the last recorded checkpoint, preserve completed work, and do not repeat completed steps unnecessarily.',
      'Stay within the original approved scope. Consequential external, destructive, publication, or cost-incurring actions still require their normal approval. Verify the result before declaring completion.'
    ].join('\n\n');
    failInterruptedRun('MycoMind restarted during this assignment. A new background run is resuming it from the durable task handoff.');
    resumed += 1;
    void (async () => {
      try {
        const result = await runConversationAgent(run.conversation_id, resumePrompt, model, run.task_class.includes('research'), supportedProvider);
        saveConversationMessage(run.conversation_id, 'assistant', result.answer,
          result.provider === 'local-greeting' ? null : model, result.provider);
      } catch (error) {
        publishConversationFailure(run.conversation_id, `Automatic task recovery failed: ${error instanceof Error ? error.message : String(error)}`);
      }
    })();
  }
  if (resumed) console.info(`[conversation-recovery] Resumed ${resumed} interrupted conversation task(s).`);
  return resumed;
}
