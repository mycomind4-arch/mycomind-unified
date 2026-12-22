import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { homedir } from 'node:os';
import { sqlite } from '../db';
import { runCodexAdapter } from './codex';
import { prepareAgentTeam } from '../agent-team-bridge';
import { buildDurableMemoryContext, buildTaskHandoffContext, createTaskHandoff, recordTaskHandoffEvent, updateTaskHandoff, listTaskHandoffs, saveDurableMemory } from '../continuity-memory';
import { beginConversationActivity, finishConversationActivity, publishConversationActivity } from '../conversation-activity';

const activeConversations = new Set<string>();
const activeConversationControllers = new Map<string, AbortController>();

export function cancelConversationAgent(id: string): boolean {
  const controller = activeConversationControllers.get(id);
  if (!controller) return false;
  controller.abort();
  return true;
}

export async function runConversationAgent(id: string, prompt: string, model?: string, researchMode = false): Promise<string> {
  if (activeConversations.has(id)) throw new Error('This conversation already has an active request.');
  activeConversations.add(id);
  const controller = new AbortController();
  activeConversationControllers.set(id, controller);
  beginConversationActivity(id);
  let activityStatus: 'completed' | 'failed' | 'cancelled' = 'failed';
  let taskHandoffId: string | null = null;
  try {
    const row = sqlite.prepare('SELECT agent_thread_id FROM conversations WHERE id=?').get(id) as { agent_thread_id: string | null } | undefined;
    if (!row) throw new Error('Conversation not found.');

    // Every ordinary conversation gets a persistent, isolated local workspace.
    // It uses the same agent runtime, dynamic specialist planner and shared MCP gateway as project runs.
    const root = resolve(process.env.MYCOMIND_HOME || resolve(homedir(), '.mycomind'), 'workspace', 'conversations', id);
    await mkdir(root, { recursive: true });

    let maxConcurrentAgents = 6;
    let coordinatedPrompt = prompt;
    const taskContext = buildTaskHandoffContext({ workspaceType: 'conversation', workspaceId: id, limit: 3 });
    const memoryContext = buildDurableMemoryContext(prompt, { conversationId: id, limit: 8 });
    const continuityContext = [taskContext, memoryContext].filter(Boolean).join('\n\n');
    const resumeIntent = /\b(continue|resume|pick up|carry on|keep going|proceed)\b/i.test(prompt);
    const previousTask = resumeIntent ? listTaskHandoffs({ workspaceType: 'conversation', workspaceId: id, limit: 30 }).find(task => ['active','paused','blocked','failed'].includes(task.status)) : undefined;
    const handoff = createTaskHandoff({ workspaceType: 'conversation', workspaceId: id, title: prompt.replace(/\s+/g, ' ').slice(0, 180), objective: prompt, resumedFrom: previousTask?.id });
    taskHandoffId = handoff.id;
    if (/\b(remember this|remember that|save this|keep this in mind|don't forget|do not forget)\b/i.test(prompt)) {
      saveDurableMemory({ scopeType: 'global', memoryType: 'preference', title: `Owner memory: ${prompt.replace(/\s+/g, ' ').slice(0, 150)}`, content: prompt, confidence: 'confirmed', source: 'explicit_owner_request', sourceRef: `conversation:${id}` });
    }
    if (continuityContext) coordinatedPrompt = `${continuityContext}\n\nCURRENT USER TASK\n${prompt}`;
    try {
      const team = await prepareAgentTeam(root, prompt);
      maxConcurrentAgents = Math.min(6, Math.max(1, Math.floor(team.plan.max_concurrent_agents || 1)));
      coordinatedPrompt = `${team.architectureContext}\n\n${continuityContext}\n\nACTIVE TASK HANDOFF ID: ${handoff.id}\n\n${team.instructions}\n\nUSER TASK\n${prompt}`;
    } catch (error) {
      // Keep ordinary conversation available if the optional Python compatibility bridge is unavailable.
      // The native Codex agent remains usable; the limitation is visible in local server logs.
      console.warn('[mycomind-agent-team] Conversation delegation setup unavailable; continuing with the lead agent.', error instanceof Error ? error.message : 'unknown bridge error');
    }

    const messages: string[] = [];
    const signal = controller.signal;
    const workspaceContext = `conversation:${id}`;
    for await (const event of runCodexAdapter(coordinatedPrompt, root, row.agent_thread_id, signal, threadId => {
      sqlite.prepare('UPDATE conversations SET agent_thread_id=? WHERE id=?').run(threadId, id);
    }, model, workspaceContext, { maxConcurrentAgents, taskHandoffId: handoff.id, researchMode })) {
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
    if (taskHandoffId) updateTaskHandoff(taskHandoffId, { status: 'completed', currentState: 'Agent response delivered. Response content is retained in conversation history; factual claims have not been independently verified.', nextAction: 'Continue the conversation or ask for independent verification if the answer requires it.', completedWork: 'Agent response delivered to the conversation.' });
    return answer;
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
