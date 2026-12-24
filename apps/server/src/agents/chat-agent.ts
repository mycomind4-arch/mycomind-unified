import { mkdir } from 'node:fs/promises';
import { buildProjectEnvironmentContext } from '../agent-environment';
import { resolve } from 'node:path';
import { homedir } from 'node:os';
import { sqlite } from '../db';
import { runCodingAgentWithFailover } from './provider-router';
import { getActiveAntigravityAccountEnvironment, getActiveAntigravitySessionKey } from './antigravity-accounts';
import { getProviderCooldown, type CodingProvider } from './provider-health';
import { prepareAgentTeam } from '../agent-team-bridge';
import { buildDurableMemoryContext, buildTaskHandoffContext, createTaskHandoff, recordTaskHandoffEvent, updateTaskHandoff, listTaskHandoffs, saveDurableMemory, saveExplicitOwnerInstruction } from '../continuity-memory';
import { beginConversationActivity, finishConversationActivity, publishConversationActivity } from '../conversation-activity';
import { buildCapabilityLearningContext } from '../capability-learning';
import { loadAgentWorkspaceContext } from '../agent-workspace';
import { buildAgentTriadContext } from '../agent-triad';
import { buildAgentEvolutionContext } from '../agent-evolution';
import { buildCognitionContext } from '../agent-cognition';
import { buildWorldModelContext } from '../agent-world-model';
import { classifyAgentTask, resolveAgentModelProfile } from './agent-runtime';

const activeConversations = new Set<string>();
const activeConversationControllers = new Map<string, AbortController>();

export function cancelConversationAgent(id: string): boolean {
  const controller = activeConversationControllers.get(id);
  if (!controller) return false;
  controller.abort();
  return true;
}

export async function runConversationAgent(id: string, prompt: string, model?: string, researchMode = false, providerOverride?: CodingProvider): Promise<{ answer: string; provider: CodingProvider | 'local-greeting' }> {
  if (activeConversations.has(id)) throw new Error('This conversation already has an active request.');
  activeConversations.add(id);
  const controller = new AbortController();
  activeConversationControllers.set(id, controller);
  beginConversationActivity(id);
  let activityStatus: 'completed' | 'failed' | 'cancelled' = 'failed';
  let taskHandoffId: string | null = null;
  try {
    const row = sqlite.prepare('SELECT agent_thread_id, agent_id FROM conversations WHERE id=?').get(id) as { agent_thread_id: string | null; agent_id: string | null } | undefined;
    if (!row) throw new Error('Conversation not found.');
    const agentProfile = row.agent_id
      ? sqlite.prepare('SELECT name, description, system_prompt FROM agents WHERE id=?').get(row.agent_id) as { name: string; description: string; system_prompt: string } | undefined
      : undefined;
    const preference = sqlite.prepare('SELECT preferred_provider FROM conversation_agent_preferences WHERE conversation_id=?').get(id) as { preferred_provider: string } | undefined;
    let activeProvider: CodingProvider = providerOverride || (['codex', 'antigravity', 'gemini-cli'].includes(preference?.preferred_provider || '')
      ? preference!.preferred_provider as CodingProvider
      : 'antigravity');

    // Pure greetings need neither a coding agent nor a model invocation.
    // Keep this deliberately narrow so task requests still use the agent.
    if (!researchMode && /^(?:hi|hello|hey|hiya|howdy|good morning|good afternoon|good evening)[\s!.,?]*$/i.test(prompt.trim())) {
      activityStatus = 'completed';
      return { answer: "Hello! I'm MycoMind. What can I help you accomplish today?", provider: 'local-greeting' };
    }

    // Every ordinary conversation gets a persistent, isolated local workspace.
    // It uses the same provider rotation, specialist planner and continuity memory as project runs.
    const root = resolve(process.env.MYCOMIND_HOME || resolve(homedir(), '.mycomind'), 'workspace', 'conversations', id);
    await mkdir(root, { recursive: true });

    const taskClass = classifyAgentTask(prompt, researchMode);
    let maxConcurrentAgents = resolveAgentModelProfile({ taskClass, configuredModel: model }).maxConcurrentAgents;
    let coordinatedPrompt = prompt;
    const agentWorkspaceContext = await loadAgentWorkspaceContext(undefined, prompt);
    const taskContext = buildTaskHandoffContext({ workspaceType: 'conversation', workspaceId: id, limit: 3 });
    const memoryContext = buildDurableMemoryContext(prompt, { conversationId: id, limit: 8 });
    const capabilityContext = buildCapabilityLearningContext(prompt);
    const triadContext = buildAgentTriadContext(prompt);
    const evolutionContext = buildAgentEvolutionContext(prompt);
    const cognitionContext = buildCognitionContext(prompt, { conversationId: id, limit: 6 });
    const worldModelContext = buildWorldModelContext(prompt, { scopeType: 'conversation', scopeId: id });
    const environmentContext = buildProjectEnvironmentContext({ scopeType: 'conversation', scopeId: id });
    const reasoningInstructions = 'For substantial work in this isolated workspace, inspect its environment inventory and scan it if missing or stale. Inspect the scoped world model before consequential planning; compare competing plans with the simulator when suitable variables exist. Separate observations from hypotheses, state uncertainty, and record verified outcomes. Simulation is not execution.';
    const continuityContext = [agentWorkspaceContext, triadContext, evolutionContext, taskContext, memoryContext, capabilityContext, cognitionContext, environmentContext, worldModelContext, reasoningInstructions].filter(Boolean).join('\n\n');
    const resumeIntent = /\b(continue|resume|pick up|carry on|keep going|proceed)\b/i.test(prompt);
    const previousTask = resumeIntent ? listTaskHandoffs({ workspaceType: 'conversation', workspaceId: id, limit: 30 }).find(task => ['active','paused','blocked','failed'].includes(task.status)) : undefined;
    const handoff = createTaskHandoff({ workspaceType: 'conversation', workspaceId: id, title: prompt.replace(/\s+/g, ' ').slice(0, 180), objective: prompt, resumedFrom: previousTask?.id });
    taskHandoffId = handoff.id;
    // Explicit remember/save requests and topic-avoidance instructions become
    // confirmed global preferences, so they remain available in later chats.
    saveExplicitOwnerInstruction(prompt, `conversation:${id}`);
    if (continuityContext) coordinatedPrompt = `${continuityContext}\n\nCURRENT USER TASK\n${prompt}`;
    if (agentProfile) {
      coordinatedPrompt = [
        `ACTIVE AGENT IDENTITY: ${agentProfile.name}`,
        agentProfile.description,
        'AGENT OPERATING MANDATE (apply throughout this conversation):',
        agentProfile.system_prompt,
        'Keep this agent identity separate from the general MycoMind assistant. Use its mandate to prioritize and frame work, while preserving all MycoMind permissions, approval gates and verification rules.',
        coordinatedPrompt
      ].join('\n\n');
    }

    if (activeProvider === 'codex' && !getProviderCooldown('codex')) {
      try {
        const team = await prepareAgentTeam(root, prompt);
        maxConcurrentAgents = Math.min(maxConcurrentAgents, Math.max(1, Math.floor(team.plan.max_concurrent_agents || 1)));
        coordinatedPrompt = `${team.architectureContext}\n\n${continuityContext}\n\nACTIVE TASK HANDOFF ID: ${handoff.id}\n\n${team.instructions}\n\nUSER TASK\n${prompt}`;
      } catch (error) {
        console.warn('[mycomind-agent-team] Conversation delegation setup unavailable; continuing with the selected coding agent.', error instanceof Error ? error.message : 'unknown bridge error');
      }
    }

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

    const messages: string[] = [];
    for await (const event of runCodingAgentWithFailover({
      prompt: coordinatedPrompt,
      workingDirectory: root,
      preferredProvider: activeProvider,
      getSessionId,
      signal: controller.signal,
      onSessionId: saveSessionId,
      onProviderChange: selectProvider,
      selectedModel: model,
      workspaceContext: `conversation:${id}`,
      agentOptions: { maxConcurrentAgents, taskClass, taskHandoffId: handoff.id, researchMode, allowLocalFallback: activeProvider === 'ollama' },
      antigravityAccountEnvironment
    })) {
      publishConversationActivity(id, event);
      if (taskHandoffId) recordTaskHandoffEvent(taskHandoffId, event.kind, event.payload);
      if (event.kind === 'message') messages.push(event.payload.text);
    }
    const answer = messages.join('\n\n').trim();
    if (!answer) throw new Error('The agent returned no response.');
    // Preserve a provenance-labelled conversation checkpoint. Agent-generated claims remain unverified.
    saveDurableMemory({
      scopeType: 'conversation', scopeId: id, memoryType: 'checkpoint',
      title: `Conversation checkpoint: ${prompt.replace(/\s+/g, ' ').slice(0, 150)}`,
      content: `User task: ${prompt.slice(0, 3000)}\n\nAgent response (not independently verified): ${answer.slice(0, 6000)}`,
      confidence: 'unverified', source: 'conversation_agent', sourceRef: id
    });
    activityStatus = 'completed';
    if (taskHandoffId) updateTaskHandoff(taskHandoffId, { status: 'completed', currentState: `Response delivered by ${activeProvider}. Factual claims have not been independently verified.`, nextAction: 'Continue the conversation or ask for independent verification if the answer requires it.', completedWork: 'Agent response delivered to the conversation.' });
    return { answer, provider: activeProvider };
  } finally {
    if (controller.signal.aborted) {
      activityStatus = 'cancelled';
      if (taskHandoffId) updateTaskHandoff(taskHandoffId, { status: 'paused', currentState: 'Conversation request cancelled by the owner. Durable progress and evidence are retained.', nextAction: 'Resume from the last recorded checkpoint when ready.' });
    } else if (taskHandoffId && activityStatus === 'failed') {
      updateTaskHandoff(taskHandoffId, { status: 'failed', currentState: 'Conversation agent turn ended before a response was delivered.', nextAction: 'Review the last activity and retry after resolving the recorded error.' });
    }
    finishConversationActivity(id, { status: activityStatus });
    activeConversationControllers.delete(id);
    activeConversations.delete(id);
  }
}
