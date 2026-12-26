import { afterEach, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { importChatGPTExport, normalizeChatGPTExport, searchMemory, getMemoryThread, memoryStatus, saveDurableMemory, saveExplicitOwnerInstruction, searchDurableMemory, buildDurableMemoryContext, durableMemoryStatus, listAgentMemories, createTaskHandoff, getTaskHandoff, updateTaskHandoff, recordTaskHandoffEvent, listTaskHandoffs, listTaskAgentAssignments, buildTaskHandoffContext, recoverInterruptedTaskHandoffs } from './continuity-memory';
import { sqlite } from './db';
import { app } from './app';

const fixture = [{
  id: 'fixture-chat-001',
  title: 'QuoteCheck pricing decision',
  create_time: 1730000000,
  update_time: 1730000100,
  current_node: 'a2',
  mapping: {
    a0: { id: 'a0', parent: null, message: { id: 'm0', author: { role: 'user' }, create_time: 1730000000, content: { parts: ['We should test a paid QuoteCheck report.'] } } },
    a1: { id: 'a1', parent: 'a0', message: { id: 'm1', author: { role: 'assistant' }, create_time: 1730000050, content: { parts: ['Start with a one-time price and validate demand.'] } } },
    a2: { id: 'a2', parent: 'a1', message: { id: 'm2', author: { role: 'user' }, create_time: 1730000100, content: { parts: ['Do not invent market prices.'] } } }
  }
}];

describe('continuity memory archive', () => {
  it('normalizes active ChatGPT conversation branches in chronological order', () => {
    const normalized = normalizeChatGPTExport(fixture);
    expect(normalized).toHaveLength(1);
    expect(normalized[0].messages.map(m => m.id)).toEqual(['m0', 'm1', 'm2']);
  });
  it('exposes a local API for archive status, import and search', async () => {
    const imported = await app.request('/api/continuity/import/chatgpt', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(fixture)
    });
    expect(imported.status).toBe(201);
    const status = await app.request('/api/continuity/status');
    expect(status.status).toBe(200);
    expect(await status.json()).toMatchObject({ privacy: 'local-only' });
    const search = await app.request('/api/continuity/search?q=' + encodeURIComponent('QuoteCheck pricing'));
    expect(search.status).toBe(200);
    expect((await search.json() as { results: unknown[] }).results.length).toBeGreaterThan(0);
  });
  it('stores provenance-aware durable memories and retrieves only applicable scopes', async () => {
    const globalMemory = saveDurableMemory({ scopeType: 'global', memoryType: 'decision', title: 'Local-first architecture decision', content: 'MycoMind core memory must work without external context services.', confidence: 'confirmed', source: 'owner_confirmed' }) as { id: string };
    const projectMemory = saveDurableMemory({ scopeType: 'project', scopeId: 'project-fixture', memoryType: 'project_fact', title: 'QuoteCheck repository constraint', content: 'QuoteCheck reports must preserve source page references.', confidence: 'verified', source: 'project_audit' }) as { id: string };
    const otherProject = saveDurableMemory({ scopeType: 'project', scopeId: 'other-project', memoryType: 'project_fact', title: 'Unrelated QuoteCheck note', content: 'QuoteCheck staging credentials are not available.', confidence: 'unverified', source: 'agent_observation' }) as { id: string };

    const hits = searchDurableMemory('QuoteCheck reports', { projectId: 'project-fixture' }) as Array<{ id: string }>;
    expect(hits.map(hit => hit.id)).toContain(projectMemory.id);
    const globalHits = searchDurableMemory('local-first architecture', { projectId: 'project-fixture' }) as Array<{ id: string }>;
    expect(globalHits.map(hit => hit.id)).toContain(globalMemory.id);
    expect(hits.map(hit => hit.id)).not.toContain(otherProject.id);
    const context = buildDurableMemoryContext('local-first architecture', { projectId: 'project-fixture' });
    expect(context).toContain('owner_confirmed');
    expect((durableMemoryStatus() as any).confirmed).toBeGreaterThanOrEqual(1);

    const response = await app.request('/api/continuity/memories?q=' + encodeURIComponent('local-first architecture'));
    expect(response.status).toBe(200);
    expect((await response.json() as any).memories.length).toBeGreaterThan(0);

    sqlite.prepare('DELETE FROM durable_memories_fts WHERE memory_id IN (?,?,?)').run(globalMemory.id, projectMemory.id, otherProject.id);
    sqlite.prepare('DELETE FROM durable_memories WHERE id IN (?,?,?)').run(globalMemory.id, projectMemory.id, otherProject.id);
  });

  it('isolates agent-scoped memory across identities while retaining global owner preferences', () => {
    const one = saveDurableMemory({ scopeType: 'agent', scopeId: 'agent-researcher', memoryType: 'finding', title: 'Researcher preferred evidence style', content: 'Prefer primary-source evidence and compare conflicting independent sources.', confidence: 'unverified', source: 'agent_memory_test' }) as { id: string };
    const two = saveDurableMemory({ scopeType: 'agent', scopeId: 'agent-builder', memoryType: 'finding', title: 'Builder preferred workflow', content: 'Prefer implementation-first iterations with isolated acceptance tests.', confidence: 'unverified', source: 'agent_memory_test' }) as { id: string };
    const researcherHits = searchDurableMemory('primary source evidence', { agentId: 'agent-researcher' }) as Array<{ id: string; scope_type: string }>;
    expect(researcherHits.map(hit => hit.id)).toContain(one.id);
    expect(researcherHits.map(hit => hit.id)).not.toContain(two.id);
    expect(listAgentMemories('agent-researcher').map((item: any) => item.id)).toContain(one.id);
    const context = buildDurableMemoryContext('primary source evidence', { agentId: 'agent-researcher', conversationId: 'research-thread' });
    expect(context).toContain('agent:agent-researcher');
    expect(context).not.toContain('agent-builder');
    sqlite.prepare('DELETE FROM durable_memories_fts WHERE memory_id IN (?,?)').run(one.id, two.id);
    sqlite.prepare('DELETE FROM durable_memories WHERE id IN (?,?)').run(one.id, two.id);
  });

  it('persists explicit owner topic-avoidance requests as standing global preferences', () => {
    const suffix = randomUUID().slice(0, 8);
    const memory = saveExplicitOwnerInstruction(
      'Please do not mention Project Nightfall unless I ask directly.',
      'conversation:avoidance-' + suffix
    ) as { id: string; scope_type: string; memory_type: string; confidence: string; source: string } | null;
    expect(memory).toMatchObject({ scope_type: 'global', memory_type: 'preference', confidence: 'confirmed', source: 'explicit_owner_request' });
    const context = buildDurableMemoryContext('What is the weather like?', { conversationId: 'later-chat-' + suffix });
    expect(context).toContain('Please do not mention Project Nightfall unless I ask directly.');
    expect(saveExplicitOwnerInstruction('I am discussing Project Nightfall today.', 'conversation:avoidance-' + suffix)).toBeNull();
    sqlite.prepare('DELETE FROM durable_memories_fts WHERE memory_id=?').run(memory!.id);
    sqlite.prepare('DELETE FROM durable_memories WHERE id=?').run(memory!.id);
  });

  it('keeps confirmed owner preferences active across unrelated prompts and applies superseding updates', async () => {
    const suffix = randomUUID().slice(0, 8);
    const ids: string[] = [];
    const save = async (body: Record<string, unknown>) => {
      const response = await app.request('/api/continuity/memories', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body)
      });
      expect(response.status).toBe(201);
      const payload = await response.json() as { memory: { id: string } };
      ids.push(payload.memory.id);
      return payload.memory;
    };
    try {
      const prior = await save({
        scopeType: 'global', memoryType: 'preference', title: 'Prior topic boundary ' + suffix,
        content: 'Do not mention Project Nightfall unless the owner asks directly.',
        confidence: 'confirmed', source: 'owner_confirmed'
      });
      const current = await save({
        scopeType: 'global', memoryType: 'preference', title: 'Updated topic boundary ' + suffix,
        content: 'Do not mention Project Nightfall or Project Ember unless the owner asks directly.',
        confidence: 'confirmed', source: 'owner_confirmed', supersedesId: prior.id
      });
      const context = buildDurableMemoryContext('unrelated weather question', { conversationId: 'avoidance-test-' + suffix });
      expect(context).toContain('Do not mention Project Nightfall or Project Ember unless the owner asks directly.');
      expect(context).not.toContain('Do not mention Project Nightfall unless the owner asks directly.');
      expect(searchDurableMemory('Project Nightfall')).not.toContainEqual(expect.objectContaining({ id: prior.id }));
      expect(searchDurableMemory('Project Nightfall')).toContainEqual(expect.objectContaining({ id: current.id }));
    } finally {
      const remove = sqlite.transaction(() => {
        for (const id of [...ids].reverse()) {
          sqlite.prepare('DELETE FROM durable_memories_fts WHERE memory_id=?').run(id);
          sqlite.prepare('DELETE FROM durable_memories WHERE id=?').run(id);
        }
      });
      remove();
    }
  });

  it('persists task handoffs, records evidence, isolates workspaces and recovers interrupted work', async () => {
    const projectA = 'handoff-project-a-' + randomUUID();
    const projectB = 'handoff-project-b-' + randomUUID();
    const conversation = 'handoff-conversation-' + randomUUID();
    const task = createTaskHandoff({
      workspaceType: 'project', workspaceId: projectA, sourceRunId: 'run-handoff-a',
      title: 'Resume QuoteCheck implementation', objective: 'Finish the report workflow and verify the result. api_key=sk-abcdefghijklmnopqrstuvwx'
    });
    const other = createTaskHandoff({
      workspaceType: 'project', workspaceId: projectB,
      title: 'Separate project task', objective: 'Do not leak this task into another project.'
    });
    expect(task.objective).not.toContain('sk-');
    recordTaskHandoffEvent(task.id, 'agent_activity', { action: 'spawn_agent', agents: [{ id: 'child-research-1', name: 'Researcher', role: 'research', status: 'working', model: 'gpt-6-luna', reasoningEffort: 'low' }] });
    recordTaskHandoffEvent(task.id, 'agent_activity', { action: 'wait_agent', agents: [{ id: 'child-research-1', name: 'Researcher', role: 'research', status: 'completed', model: 'gpt-6-luna', reasoningEffort: 'low' }] });
    expect(listTaskAgentAssignments(task.id)).toMatchObject([{ agent_id: 'child-research-1', name: 'Researcher', role: 'research', model: 'gpt-6-luna', status: 'completed', last_action: 'wait_agent' }]);
    recordTaskHandoffEvent(task.id, 'file_change', { changes: [{ path: 'src/report.ts', kind: 'update' }] });
    recordTaskHandoffEvent(task.id, 'command', { command: 'npm test', status: 'failed', exitCode: 1 });
    const blocked = getTaskHandoff(task.id)!;
    expect(blocked.blockers_json).toContain('Command failed');
    expect(blocked.evidence_json).toContain('src/report.ts');
    expect(listTaskHandoffs({ workspaceType: 'project', workspaceId: projectA }).map(item => item.id)).toEqual([task.id]);
    const context = buildTaskHandoffContext({ workspaceType: 'project', workspaceId: projectA });
    expect(context).toContain('Resume QuoteCheck implementation');
    expect(context).toContain('Researcher [research] completed');
    expect(context).not.toContain('Separate project task');

    updateTaskHandoff(other.id, { status: 'completed', currentState: 'Separate task completed.' });
    const interrupted = createTaskHandoff({
      workspaceType: 'conversation', workspaceId: conversation,
      title: 'Interrupted conversation task', objective: 'Persist and resume this task after a backend restart.'
    });
    expect(recoverInterruptedTaskHandoffs()).toBe(1);
    expect(getTaskHandoff(interrupted.id)?.status).toBe('paused');
    expect(getTaskHandoff(interrupted.id)?.next_action).toContain('last verified checkpoint');
    const resumed = createTaskHandoff({ workspaceType: 'conversation', workspaceId: conversation, title: 'Resume interrupted conversation task', objective: 'Continue from the paused handoff.', resumedFrom: interrupted.id });
    expect(resumed.resumed_from).toBe(interrupted.id);
    expect(() => createTaskHandoff({ workspaceType: 'project', workspaceId: projectA, title: 'Wrong workspace', objective: 'Attempt cross-workspace resume.', resumedFrom: interrupted.id })).toThrow(/original workspace/);
    expect(() => createTaskHandoff({ workspaceType: 'conversation', workspaceId: conversation + '-other', title: 'Wrong conversation', objective: 'Attempt cross-conversation resume.', resumedFrom: interrupted.id })).toThrow(/original workspace/);

    const resumedContext = buildTaskHandoffContext({ workspaceType: 'conversation', workspaceId: conversation });
    expect(resumedContext).toContain('Resume interrupted conversation task');
    expect(resumedContext).toContain('TASK ' + interrupted.id + ' [paused]');
    expect(resumedContext).toContain('Persist and resume this task after a backend restart.');

    recordTaskHandoffEvent(task.id, 'run.finished', { status: 'verified', note: 'Independent verification passed.' });
    expect(getTaskHandoff(task.id)?.status).toBe('completed');

    const apiList = await app.request('/api/continuity/tasks?workspaceType=project&workspaceId=' + encodeURIComponent(projectA));
    expect(apiList.status).toBe(200);
    expect((await apiList.json() as any).tasks).toHaveLength(1);
    const apiDetail = await app.request('/api/continuity/tasks/' + task.id);
    expect(apiDetail.status).toBe(200);
    const apiDetailPayload = await apiDetail.json() as any;
    expect(apiDetailPayload.task.evidence).toContain('Files changed: update src/report.ts');
    expect(apiDetailPayload.task.agents).toMatchObject([{ agent_id: 'child-research-1', status: 'completed' }]);

    sqlite.prepare('DELETE FROM task_handoffs WHERE id IN (?,?,?,?)').run(task.id, other.id, interrupted.id, resumed.id);
  });

  it('redacts common credentials before durable memory is persisted', () => {
    const memory = saveDurableMemory({ scopeType: 'global', memoryType: 'finding', title: 'Credential handling', content: 'Do not retain api_key=sk-testvalue12345678901234567890 or ghp_abcdefghijklmnopqrstuvwxyz1234567890.', confidence: 'unverified', source: 'test' }) as { id: string; content: string };
    expect(memory.content).toContain('api_key=[REDACTED]');
    expect(memory.content).toContain('[REDACTED_GITHUB_TOKEN]');
    sqlite.prepare('DELETE FROM durable_memories_fts WHERE memory_id=?').run(memory.id);
    sqlite.prepare('DELETE FROM durable_memories WHERE id=?').run(memory.id);
  });

  it('imports idempotently and supports full-text retrieval with source metadata', () => {
    const first = importChatGPTExport(fixture);
    expect(first.importedThreads).toBe(1);
    expect(first.importedMessages).toBe(3);
    const second = importChatGPTExport(fixture);
    expect(second.importedThreads).toBe(0);
    expect(second.skippedExistingThreads).toBe(1);
    const hits = searchMemory('QuoteCheck pricing');
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0]).toMatchObject({ title: 'QuoteCheck pricing decision', source: 'chatgpt', source_thread_id: 'fixture-chat-001' });
    const threadId = String((hits[0] as any).thread_id);
    expect(getMemoryThread(threadId)?.messages).toHaveLength(3);
    expect((memoryStatus() as any).messages).toBeGreaterThanOrEqual(3);
  });
});

afterEach(() => {
  sqlite.prepare("DELETE FROM memory_messages_fts WHERE thread_id IN (SELECT id FROM memory_threads WHERE source_thread_id='fixture-chat-001')").run();
  sqlite.prepare("DELETE FROM memory_threads WHERE source_thread_id='fixture-chat-001'").run();
});
