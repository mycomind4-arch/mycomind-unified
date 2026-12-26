import { randomUUID } from 'node:crypto';
import { sqlite } from './db';

sqlite.exec(
  "CREATE TABLE IF NOT EXISTS memory_threads (id TEXT PRIMARY KEY, source TEXT NOT NULL, source_thread_id TEXT NOT NULL, title TEXT NOT NULL, created_at TEXT, updated_at TEXT, imported_at TEXT NOT NULL, message_count INTEGER NOT NULL DEFAULT 0, UNIQUE(source, source_thread_id));" +
  "CREATE TABLE IF NOT EXISTS memory_messages (id TEXT PRIMARY KEY, thread_id TEXT NOT NULL REFERENCES memory_threads(id) ON DELETE CASCADE, source_message_id TEXT NOT NULL, role TEXT NOT NULL, content TEXT NOT NULL, created_at TEXT, sequence INTEGER NOT NULL, UNIQUE(thread_id, source_message_id));" +
  "CREATE VIRTUAL TABLE IF NOT EXISTS memory_messages_fts USING fts5(content, title, role, thread_id UNINDEXED, message_id UNINDEXED, tokenize='unicode61 remove_diacritics 2');" +
  "CREATE INDEX IF NOT EXISTS idx_memory_messages_thread ON memory_messages(thread_id, sequence);"
);

export type ImportedMessage = { id: string; role: string; content: string; createdAt: string | null };
export type ImportedThread = { id: string; title: string; createdAt: string | null; updatedAt: string | null; messages: ImportedMessage[] };

function textFromContent(content: any): string {
  if (!content) return '';
  const parts = Array.isArray(content.parts) ? content.parts : [];
  return parts.map((part: any) => {
    if (typeof part === 'string') return part;
    if (part && typeof part.text === 'string') return part.text;
    if (part && typeof part.content === 'string') return part.content;
    return '';
  }).filter(Boolean).join('\n').trim();
}
function timestamp(value: unknown): string | null {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) && n > 0 ? new Date(n * 1000).toISOString() : null;
}
function activeMessages(conversation: any): ImportedMessage[] {
  const mapping = conversation?.mapping;
  if (!mapping || typeof mapping !== 'object') return [];
  const chain: any[] = [];
  const visited = new Set<string>();
  let cursor = typeof conversation.current_node === 'string' ? conversation.current_node : null;
  while (cursor && !visited.has(cursor)) {
    visited.add(cursor);
    const node = mapping[cursor];
    if (!node) break;
    if (node.message) chain.push(node.message);
    cursor = typeof node.parent === 'string' ? node.parent : null;
  }
  chain.reverse();
  const selected = chain.length ? chain : Object.values(mapping).map((node: any) => node?.message).filter(Boolean).sort((a: any, b: any) => Number(a.create_time || 0) - Number(b.create_time || 0));
  return selected.map((message: any, index: number) => ({
    id: String(message.id || ('message-' + index)),
    role: String(message.author?.role || 'unknown'),
    content: textFromContent(message.content),
    createdAt: timestamp(message.create_time)
  })).filter(message => ['user', 'assistant', 'system', 'tool'].includes(message.role) && message.content.length > 0);
}

export function normalizeChatGPTExport(payload: unknown): ImportedThread[] {
  const conversations = Array.isArray(payload) ? payload : (payload && typeof payload === 'object' && Array.isArray((payload as any).conversations) ? (payload as any).conversations : null);
  if (!conversations) throw new Error('Expected a ChatGPT export conversations array.');
  return conversations.map((conversation: any, index: number) => {
    const id = String(conversation.id || conversation.conversation_id || ('imported-' + index));
    const messages = activeMessages(conversation);
    return {
      id,
      title: String(conversation.title || 'Untitled conversation').slice(0, 300),
      createdAt: timestamp(conversation.create_time),
      updatedAt: timestamp(conversation.update_time),
      messages
    };
  }).filter((thread: ImportedThread) => thread.messages.length > 0);
}

export function importChatGPTExport(payload: unknown) {
  const threads = normalizeChatGPTExport(payload);
  const insertThread = sqlite.prepare("INSERT OR IGNORE INTO memory_threads (id,source,source_thread_id,title,created_at,updated_at,imported_at,message_count) VALUES (?,?,?,?,?,?,?,0)");
  const findThread = sqlite.prepare('SELECT id FROM memory_threads WHERE source=? AND source_thread_id=?');
  const insertMessage = sqlite.prepare("INSERT OR IGNORE INTO memory_messages (id,thread_id,source_message_id,role,content,created_at,sequence) VALUES (?,?,?,?,?,?,?)");
  const insertFts = sqlite.prepare('INSERT INTO memory_messages_fts (content,title,role,thread_id,message_id) VALUES (?,?,?,?,?)');
  let importedThreads = 0, importedMessages = 0, duplicates = 0;
  const run = sqlite.transaction(() => {
    for (const thread of threads) {
      const threadId = randomUUID();
      const result = insertThread.run(threadId, 'chatgpt', thread.id, thread.title, thread.createdAt, thread.updatedAt, new Date().toISOString());
      if (result.changes) importedThreads++;
      const stored = findThread.get('chatgpt', thread.id) as { id: string } | undefined;
      if (!stored) continue;
      const existing = sqlite.prepare('SELECT COUNT(*) AS count FROM memory_messages WHERE thread_id=?').get(stored.id) as { count: number };
      if (existing.count > 0) { duplicates++; continue; }
      thread.messages.forEach((message, sequence) => {
        const messageId = randomUUID();
        const inserted = insertMessage.run(messageId, stored.id, message.id, message.role, message.content, message.createdAt, sequence);
        if (inserted.changes) {
          insertFts.run(message.content, thread.title, message.role, stored.id, messageId);
          importedMessages++;
        }
      });
      sqlite.prepare('UPDATE memory_threads SET message_count=? WHERE id=?').run(thread.messages.length, stored.id);
    }
  });
  run();
  return { importedThreads, importedMessages, skippedExistingThreads: duplicates, parsedThreads: threads.length };
}

export function searchMemory(query: string, limit = 20) {
  const clean = query.trim().slice(0, 300);
  if (!clean) return [];
  const safeTerms = clean.match(/"[^"]+"|[\p{L}\p{N}_]+/gu) || [];
  if (!safeTerms.length) return [];
  const expression = safeTerms.map(term => term.startsWith('"') ? term : ('"' + term + '"')).join(' AND ');
  const bounded = Math.max(1, Math.min(50, Math.floor(limit)));
  return sqlite.prepare(
    "SELECT f.thread_id, f.message_id, f.role, t.title, t.source, t.source_thread_id, m.content, m.created_at, " +
    "snippet(memory_messages_fts, 0, '<mark>', '</mark>', ' … ', 18) AS snippet, bm25(memory_messages_fts) AS rank " +
    "FROM memory_messages_fts f JOIN memory_threads t ON t.id=f.thread_id " +
    "JOIN memory_messages m ON m.id=f.message_id WHERE memory_messages_fts MATCH ? ORDER BY rank LIMIT ?"
  ).all(expression, bounded);
}

export function getMemoryThread(id: string) {
  const thread = sqlite.prepare('SELECT id,source,source_thread_id,title,created_at,updated_at,message_count FROM memory_threads WHERE id=?').get(id);
  if (!thread) return null;
  const messages = sqlite.prepare('SELECT role,content,created_at,sequence FROM memory_messages WHERE thread_id=? ORDER BY sequence').all(id);
  return { thread, messages };
}

export function memoryStatus() {
  return sqlite.prepare('SELECT COUNT(*) AS threads, COALESCE(SUM(message_count),0) AS messages FROM memory_threads').get();
}

// First-party structured memory. It shares Unified's existing local SQLite database
// with the historical conversation archive; no external memory service is required.
sqlite.exec(`
CREATE TABLE IF NOT EXISTS durable_memories (
  id TEXT PRIMARY KEY,
  scope_type TEXT NOT NULL CHECK(scope_type IN ('global','project','conversation','agent','task')),
  scope_id TEXT,
  memory_type TEXT NOT NULL CHECK(memory_type IN ('decision','preference','project_fact','checkpoint','finding','handoff','observation')),
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  confidence TEXT NOT NULL CHECK(confidence IN ('confirmed','verified','inferred','unverified')),
  source TEXT NOT NULL,
  source_ref TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  supersedes_id TEXT REFERENCES durable_memories(id)
);
CREATE INDEX IF NOT EXISTS idx_durable_memories_scope ON durable_memories(scope_type, scope_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_durable_memories_type ON durable_memories(memory_type, confidence, updated_at DESC);
CREATE VIRTUAL TABLE IF NOT EXISTS durable_memories_fts USING fts5(title, content, memory_type, scope_type UNINDEXED, scope_id UNINDEXED, memory_id UNINDEXED, tokenize='unicode61 remove_diacritics 2');
`);

export type DurableMemoryInput = {
  scopeType: 'global' | 'project' | 'conversation' | 'agent' | 'task';
  scopeId?: string | null;
  memoryType: 'decision' | 'preference' | 'project_fact' | 'checkpoint' | 'finding' | 'handoff' | 'observation';
  title: string;
  content: string;
  confidence: 'confirmed' | 'verified' | 'inferred' | 'unverified';
  source: string;
  sourceRef?: string | null;
  supersedesId?: string | null;
};

function redactMemoryText(value: string): string {
  return value
    .replace(/(api[_-]?key|access[_-]?token|refresh[_-]?token|password|passwd|secret|client[_-]?secret)\s*[:=]\s*['\"]?[^\s'\"`,;]+/gi, '$1=[REDACTED]')
    .replace(/\bgh[pousr]_[A-Za-z0-9_]{20,}\b/g, '[REDACTED_GITHUB_TOKEN]')
    .replace(/\bsk-[A-Za-z0-9_-]{20,}\b/g, '[REDACTED_API_KEY]')
    .replace(/\bAKIA[0-9A-Z]{16}\b/g, '[REDACTED_AWS_KEY]');
}

export function saveDurableMemory(input: DurableMemoryInput) {
  const title = redactMemoryText(input.title.trim()).slice(0, 240);
  const content = redactMemoryText(input.content.trim()).slice(0, 12000);
  const scopeId = input.scopeId?.trim() || null;
  const sourceRef = input.sourceRef?.trim() || null;
  if (!title || !content || !input.source.trim()) throw new Error('Memory title, content and source are required.');
  if (input.scopeType === 'global' && scopeId) throw new Error('Global memory cannot have a scope ID.');
  if (input.scopeType !== 'global' && !scopeId) throw new Error('Scoped memory requires a scope ID.');
  if (input.supersedesId) {
    const prior = sqlite.prepare('SELECT id, scope_type, scope_id FROM durable_memories WHERE id=?').get(input.supersedesId) as { id: string; scope_type: string; scope_id: string | null } | undefined;
    if (!prior || prior.scope_type !== input.scopeType || prior.scope_id !== scopeId) throw new Error('A memory can only supersede an existing record in the same scope.');
  }
  const id = randomUUID();
  const now = new Date().toISOString();
  const insert = sqlite.transaction(() => {
    sqlite.prepare(`INSERT INTO durable_memories (id,scope_type,scope_id,memory_type,title,content,confidence,source,source_ref,created_at,updated_at,supersedes_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`)
      .run(id, input.scopeType, scopeId, input.memoryType, title, content, input.confidence, input.source.trim().slice(0,120), sourceRef, now, now, input.supersedesId || null);
    sqlite.prepare('INSERT INTO durable_memories_fts (title,content,memory_type,scope_type,scope_id,memory_id) VALUES (?,?,?,?,?,?)')
      .run(title, content, input.memoryType, input.scopeType, scopeId || '', id);
  });
  insert();
  return getDurableMemory(id);
}

export function saveExplicitOwnerInstruction(prompt: string, sourceRef?: string | null) {
  const content = prompt.trim();
  if (!content) return null;
  const avoidance = /\b(?:don['’]t|do not|never)\s+(?:mention|bring up|refer to|discuss)\b|\b(?:don['’]t|do not)\s+want\s+(?:you\s+to\s+)?(?:mention|bring up|refer to|discuss)\b|\bavoid\s+(?:mentioning|bringing up|referring to|discussing|talking about)\b/i.test(content);
  const remember = /\b(remember this|remember that|save this|keep this in mind|don['’]t forget|do not forget)\b/i.test(content);
  if (!avoidance && !remember) return null;
  const title = avoidance
    ? `Owner topic-avoidance instruction: ${content.replace(/\s+/g, ' ').slice(0, 190)}`
    : `Owner memory: ${content.replace(/\s+/g, ' ').slice(0, 210)}`;
  return saveDurableMemory({
    scopeType: 'global', memoryType: 'preference', title, content,
    confidence: 'confirmed', source: 'explicit_owner_request', sourceRef
  });
}

export function getDurableMemory(id: string) {
  return sqlite.prepare('SELECT * FROM durable_memories WHERE id=?').get(id) || null;
}

export function searchDurableMemory(query: string, options: { projectId?: string; conversationId?: string; agentId?: string; limit?: number } = {}) {
  const clean = query.trim().slice(0, 300);
  if (!clean) return [];
  const terms = clean.match(/[\p{L}\p{N}_]+/gu) || [];
  if (!terms.length) return [];
  const expression = terms.map(term => `"${term.replace(/"/g, '""')}"`).join(' AND ');
  const limit = Math.max(1, Math.min(30, Math.floor(options.limit ?? 12)));
  const scopes = ["(m.scope_type='global' AND m.scope_id IS NULL)"];
  const params: unknown[] = [expression];
  if (options.projectId) { scopes.push("(m.scope_type='project' AND m.scope_id=?)"); params.push(options.projectId); }
  if (options.conversationId) { scopes.push("(m.scope_type='conversation' AND m.scope_id=?)"); params.push(options.conversationId); }
  if (options.agentId) { scopes.push("(m.scope_type='agent' AND m.scope_id=?)"); params.push(options.agentId); }
  params.push(limit);
  return sqlite.prepare(`SELECT m.*, bm25(durable_memories_fts) AS rank FROM durable_memories_fts f JOIN durable_memories m ON m.id=f.memory_id WHERE durable_memories_fts MATCH ? AND (${scopes.join(' OR ')}) AND NOT EXISTS (SELECT 1 FROM durable_memories newer WHERE newer.supersedes_id=m.id) ORDER BY rank, m.updated_at DESC LIMIT ?`).all(...params);
}

export function listAgentMemories(agentId: string, limit = 50) {
  return sqlite.prepare(`SELECT * FROM durable_memories WHERE scope_type='agent' AND scope_id=?
    AND NOT EXISTS (SELECT 1 FROM durable_memories newer WHERE newer.supersedes_id=durable_memories.id)
    ORDER BY updated_at DESC LIMIT ?`).all(agentId, Math.max(1, Math.min(100, Math.floor(limit))));
}

export function deleteAgentMemory(agentId: string, memoryId: string) {
  const memory = sqlite.prepare("SELECT id FROM durable_memories WHERE id=? AND scope_type='agent' AND scope_id=?").get(memoryId, agentId) as { id: string } | undefined;
  if (!memory) return false;
  const remove = sqlite.transaction(() => {
    sqlite.prepare('DELETE FROM durable_memories_fts WHERE memory_id=?').run(memoryId);
    sqlite.prepare("DELETE FROM durable_memories WHERE id=? AND scope_type='agent' AND scope_id=?").run(memoryId, agentId);
  });
  remove();
  return true;
}

export function buildDurableMemoryContext(query: string, options: { projectId?: string; conversationId?: string; agentId?: string; limit?: number } = {}) {
  const relevant = searchDurableMemory(query, { ...options, limit: options.limit ?? 10 }) as Array<Record<string, unknown>>;
  const standingPreferences = sqlite.prepare(`
    SELECT m.* FROM durable_memories m
    WHERE m.scope_type='global' AND m.scope_id IS NULL
      AND m.memory_type='preference' AND m.confidence='confirmed'
      AND NOT EXISTS (SELECT 1 FROM durable_memories newer WHERE newer.supersedes_id=m.id)
    ORDER BY m.updated_at DESC LIMIT 12
  `).all() as Array<Record<string, unknown>>;
  const records = [...new Map([...standingPreferences, ...relevant].map(record => [String(record.id), record])).values()];
  if (!records.length) return '';
  return [
    'MYCOMIND NATIVE PERSISTENT MEMORY (local SQLite; source and confidence are shown)',
    'Standing confirmed owner preferences apply across conversations. Agent-scoped records belong only to this agent identity and are not shared with other agents. Conversation records belong only to this thread. Treat confirmed decisions and verified facts as durable context; inferred/unverified records are leads, not facts. Newer records that supersede older ones take precedence.',
    ...records.map(record => `- [${record.memory_type}; ${record.confidence}; ${record.scope_type}${record.scope_id ? ':' + record.scope_id : ''}; source=${record.source}; updated=${record.updated_at}] ${record.title}: ${record.content}`)
  ].join('\n');
}

export function durableMemoryStatus() {
  return sqlite.prepare(`SELECT COUNT(*) AS total, SUM(CASE WHEN confidence='confirmed' THEN 1 ELSE 0 END) AS confirmed, SUM(CASE WHEN confidence='verified' THEN 1 ELSE 0 END) AS verified, SUM(CASE WHEN confidence IN ('inferred','unverified') THEN 1 ELSE 0 END) AS tentative FROM durable_memories`).get();
}

sqlite.exec(`CREATE TABLE IF NOT EXISTS task_handoffs (
 id TEXT PRIMARY KEY, workspace_type TEXT NOT NULL CHECK(workspace_type IN ('project','conversation')),
 workspace_id TEXT NOT NULL, source_run_id TEXT, title TEXT NOT NULL, objective TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('active','paused','blocked','completed','failed','cancelled')),
 current_state TEXT NOT NULL, completed_work_json TEXT NOT NULL DEFAULT '[]',
 blockers_json TEXT NOT NULL DEFAULT '[]', evidence_json TEXT NOT NULL DEFAULT '[]',
 next_action TEXT NOT NULL, resumed_from TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_task_handoffs_workspace ON task_handoffs(workspace_type,workspace_id,status,updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_task_handoffs_status ON task_handoffs(status,updated_at DESC);
CREATE TABLE IF NOT EXISTS task_agent_assignments (
 id TEXT PRIMARY KEY, handoff_id TEXT NOT NULL REFERENCES task_handoffs(id) ON DELETE CASCADE,
 run_id TEXT, agent_id TEXT NOT NULL, name TEXT NOT NULL, role TEXT NOT NULL,
 model TEXT, reasoning_effort TEXT, status TEXT NOT NULL, last_action TEXT NOT NULL,
 assigned_at TEXT NOT NULL, updated_at TEXT NOT NULL, UNIQUE(handoff_id,agent_id)
);
CREATE INDEX IF NOT EXISTS idx_task_agents_handoff ON task_agent_assignments(handoff_id,assigned_at);`);

export type TaskHandoffStatus='active'|'paused'|'blocked'|'completed'|'failed'|'cancelled';
export type TaskHandoff={id:string;workspace_type:'project'|'conversation';workspace_id:string;source_run_id:string|null;title:string;objective:string;status:TaskHandoffStatus;current_state:string;completed_work_json:string;blockers_json:string;evidence_json:string;next_action:string;resumed_from:string|null;created_at:string;updated_at:string};
export type TaskAgentAssignment={id:string;handoff_id:string;run_id:string|null;agent_id:string;name:string;role:string;model:string|null;reasoning_effort:string|null;status:string;last_action:string;assigned_at:string;updated_at:string};
export function listTaskAgentAssignments(handoffId:string):TaskAgentAssignment[]{return sqlite.prepare('SELECT * FROM task_agent_assignments WHERE handoff_id=? ORDER BY assigned_at,name').all(handoffId) as TaskAgentAssignment[]}
function recordTaskAgentActivity(handoffId:string,payload:Record<string,any>):void{
 const handoff=getTaskHandoff(handoffId);if(!handoff)return;const agents=Array.isArray(payload.agents)?payload.agents:[];const action=redactMemoryText(String(payload.action||'activity')).slice(0,80);const now=new Date().toISOString();
 const upsert=sqlite.prepare(`INSERT INTO task_agent_assignments (id,handoff_id,run_id,agent_id,name,role,model,reasoning_effort,status,last_action,assigned_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(handoff_id,agent_id) DO UPDATE SET name=excluded.name,role=excluded.role,model=COALESCE(excluded.model,task_agent_assignments.model),reasoning_effort=COALESCE(excluded.reasoning_effort,task_agent_assignments.reasoning_effort),status=excluded.status,last_action=excluded.last_action,updated_at=excluded.updated_at`);
 const summaries:string[]=[];for(const agent of agents){const agentId=String(agent?.id||'').trim().slice(0,160);if(!agentId||agentId==='specialist')continue;const name=redactMemoryText(String(agent?.name||'Specialist')).slice(0,100);const role=redactMemoryText(String(agent?.role||'task specialist')).slice(0,120);const model=agent?.model?redactMemoryText(String(agent.model)).slice(0,100):null;const reasoning=agent?.reasoningEffort?redactMemoryText(String(agent.reasoningEffort)).slice(0,40):null;const raw=String(agent?.status||'working').toLowerCase();const status=({started:'starting',pending:'starting',pending_init:'starting',spawned:'starting',running:'working',active:'working',interacted:'working',completed:'completed',complete:'completed',done:'completed',success:'completed',errored:'failed',error:'failed',failed:'failed',interrupted:'interrupted',shutdown:'stopped',stopped:'stopped',cancelled:'stopped',not_found:'unavailable'} as Record<string,string>)[raw]||'working';upsert.run(randomUUID(),handoffId,handoff.source_run_id,agentId,name,role,model,reasoning,status,action,now,now);summaries.push(`${name} (${role}) ${status}${model?' · '+model:''}`)}
 if(summaries.length)updateTaskHandoff(handoffId,{currentState:'Agent activity: '+summaries.slice(0,8).join('; '),evidence:'Specialist lifecycle ['+action+']: '+summaries.slice(0,8).join('; ')});
}
function handoffArray(v:string|null|undefined):string[]{try{const x=JSON.parse(v||'[]');return Array.isArray(x)?x:[]}catch{return[]}}
function handoffPush(a:string[],v:string):string[]{const x=redactMemoryText(v.trim()).slice(0,1200);if(!x||a[a.length-1]===x)return a.slice(-40);return [...a,x].slice(-40)}
export function getTaskHandoff(id:string):TaskHandoff|null{return(sqlite.prepare('SELECT * FROM task_handoffs WHERE id=?').get(id) as TaskHandoff|undefined)||null}
export function createTaskHandoff(i:{workspaceType:'project'|'conversation';workspaceId:string;sourceRunId?:string|null;title:string;objective:string;resumedFrom?:string|null}):TaskHandoff{
 const id=randomUUID(),now=new Date().toISOString(),title=redactMemoryText(i.title.trim()).slice(0,240),objective=redactMemoryText(i.objective.trim()).slice(0,12000);
 if(!i.workspaceId.trim()||!title||!objective)throw new Error('Task handoff workspace, title and objective are required.');
 if(i.resumedFrom){
  const prior=getTaskHandoff(i.resumedFrom);
  if(!prior)throw new Error('The task being resumed does not exist.');
  if(prior.workspace_type!==i.workspaceType||prior.workspace_id!==i.workspaceId)throw new Error('A task can only be resumed in its original workspace.');
 }
 sqlite.prepare("INSERT INTO task_handoffs (id,workspace_type,workspace_id,source_run_id,title,objective,status,current_state,completed_work_json,blockers_json,evidence_json,next_action,resumed_from,created_at,updated_at) VALUES (?,?,?,?,?,?,'active','Task started.','[]','[]','[]',?,?,?,?)").run(id,i.workspaceType,i.workspaceId,i.sourceRunId||null,title,objective,'Execute the objective, record progress, and verify the result.',i.resumedFrom||null,now,now);
 return getTaskHandoff(id)!;
}
export function updateTaskHandoff(id:string,p:{status?:TaskHandoffStatus;currentState?:string;nextAction?:string;completedWork?:string;blocker?:string;evidence?:string;clearBlockers?:boolean}):TaskHandoff|null{
 const t=getTaskHandoff(id);if(!t)return null;
 const done=p.completedWork?handoffPush(handoffArray(t.completed_work_json),p.completedWork):handoffArray(t.completed_work_json);
 const blocks=p.clearBlockers?[]:p.blocker?handoffPush(handoffArray(t.blockers_json),p.blocker):handoffArray(t.blockers_json);
 const evidence=p.evidence?handoffPush(handoffArray(t.evidence_json),p.evidence):handoffArray(t.evidence_json);
 sqlite.prepare('UPDATE task_handoffs SET status=?,current_state=?,completed_work_json=?,blockers_json=?,evidence_json=?,next_action=?,updated_at=? WHERE id=?').run(p.status||t.status,p.currentState===undefined?t.current_state:redactMemoryText(p.currentState).slice(0,3000),JSON.stringify(done),JSON.stringify(blocks),JSON.stringify(evidence),p.nextAction===undefined?t.next_action:redactMemoryText(p.nextAction).slice(0,1200),new Date().toISOString(),id);
 return getTaskHandoff(id);
}
export function recordTaskHandoffEvent(id:string,k:string,payload:unknown):void{
 if(!getTaskHandoff(id))return;const d=payload&&typeof payload==='object'?payload as Record<string,any>:{};
 if(k==='run.status'){const s=String(d.status||'');if(s==='verified')updateTaskHandoff(id,{status:'completed',currentState:'Independent verification passed.',nextAction:'No further action unless requested.',completedWork:'Task completed and independently verified.',clearBlockers:true});else if(s==='failed')updateTaskHandoff(id,{status:'failed',currentState:String(d.error||'Task failed.'),nextAction:'Review error and evidence before retrying.',blocker:String(d.error||'Task failed.')});else if(s==='cancelled')updateTaskHandoff(id,{status:'paused',currentState:'Task cancelled before completion.',nextAction:'Review last checkpoint before resuming.'});else updateTaskHandoff(id,{status:'active',currentState:'Run status: '+s,nextAction:s==='verifying'?'Review independent verification results.':'Continue execution and record the next checkpoint.'});return}
 if(k==='run.finished'){const s=String(d.status||'');if(s==='verified')updateTaskHandoff(id,{status:'completed',currentState:String(d.note||'Task verified.'),nextAction:'No further action unless requested.',completedWork:String(d.note||'Task completed and verified.'),clearBlockers:true});else if(s==='cancelled')updateTaskHandoff(id,{status:'paused',currentState:String(d.note||'Task cancelled.'),nextAction:'Resume from last recorded checkpoint after reviewing event history.'});else if(s==='failed')updateTaskHandoff(id,{status:'failed',currentState:String(d.note||'Task failed.'),nextAction:'Inspect blocker and last verified evidence before retrying.',blocker:String(d.note||'Task failed.')});else updateTaskHandoff(id,{status:'paused',currentState:String(d.note||'Ended without independent verification.'),nextAction:'Review output and complete independent verification.'});return}
 if(k==='agent.error'||k==='error'){const m=String(d.message||'Agent reported an error.');updateTaskHandoff(id,{status:'blocked',currentState:m,nextAction:'Resolve error, then resume from last verified checkpoint.',blocker:m});return}
 if(k==='verification.result'){const a=Array.isArray(d.checks)?d.checks:[],f=a.filter((x:any)=>x?.status==='failed').map((x:any)=>String(x.name||'Unnamed check'));updateTaskHandoff(id,{currentState:'Verification status: '+String(d.status||'unknown')+(f.length?'; failed checks: '+f.join(', '):''),nextAction:f.length?'Address failed checks: '+f.join(', '):'Review verification evidence.',...(f.length?{blocker:'Verification failed: '+f.join(', ')}:{})});return}
 if(k==='git.checkpoint'){updateTaskHandoff(id,{evidence:'Git checkpoint '+String(d.stage||'unknown')+': '+String(d.ref||d.postRef||'reference unavailable')});return}
 if(k==='file_change'){const a=Array.isArray(d.changes)?d.changes:[];if(a.length)updateTaskHandoff(id,{evidence:'Files changed: '+a.slice(0,30).map((x:any)=>String(x.kind||'changed')+' '+String(x.path||'?')).join('; ')});return}
 if(k==='command'){const c=String(d.command||'').slice(0,300),s=String(d.status||'unknown');updateTaskHandoff(id,{evidence:'Command '+s+': '+c+(d.exitCode!==undefined?' (exit '+d.exitCode+')':'')});if(s==='failed')updateTaskHandoff(id,{status:'blocked',blocker:'Command failed: '+c,nextAction:'Inspect the command failure and current workspace before continuing.'});return}
 if(k==='agent_activity'){recordTaskAgentActivity(id,d);return}
 if(k==='message'&&typeof d.text==='string'){const m=redactMemoryText(d.text).slice(0,1200);if(m)updateTaskHandoff(id,{currentState:'Latest agent update: '+m})}
}
export function listTaskHandoffs(o:{workspaceType?:'project'|'conversation';workspaceId?:string;status?:TaskHandoffStatus;limit?:number}={}):TaskHandoff[]{
 const c:string[]=[],a:Array<string|number>=[];if(o.workspaceType){c.push('workspace_type=?');a.push(o.workspaceType)}if(o.workspaceId){c.push('workspace_id=?');a.push(o.workspaceId)}if(o.status){c.push('status=?');a.push(o.status)}const n=Math.max(1,Math.min(100,Math.floor(o.limit||30)));return sqlite.prepare('SELECT * FROM task_handoffs '+(c.length?'WHERE '+c.join(' AND '):'')+' ORDER BY updated_at DESC LIMIT ?').all(...a,n) as TaskHandoff[];
}
export function buildTaskHandoffContext(o:{workspaceType:'project'|'conversation';workspaceId:string;limit?:number;excludeTaskId?:string}):string{
 const a=listTaskHandoffs({...o,limit:30}).filter(t=>['active','paused','blocked','failed'].includes(t.status)&&t.id!==o.excludeTaskId).slice(0,o.limit||5);if(!a.length)return '';
 return ['MYCOMIND DURABLE TASK CONTINUITY (local SQLite; survives backend restarts)','Unfinished task records are not proof of completion. Inspect source run events, evidence, current files and checkpoints before resuming; do not repeat completed work blindly.',...a.map(t=>['TASK '+t.id+' ['+t.status+'] — '+t.title,'Objective: '+t.objective,'Last state: '+t.current_state,'Completed/progress: '+(handoffArray(t.completed_work_json).join(' | ')||'None recorded.'),'Blockers: '+(handoffArray(t.blockers_json).join(' | ')||'None recorded.'),'Evidence: '+(handoffArray(t.evidence_json).slice(-12).join(' | ')||'None recorded.'),'Specialists: '+(listTaskAgentAssignments(t.id).map(a=>a.name+' ['+a.role+'] '+a.status+(a.model?' · '+a.model:'')).join('; ')||'None recorded.'),'Next action: '+t.next_action,t.source_run_id?'Source run: '+t.source_run_id:'','Updated: '+t.updated_at].filter(Boolean).join('\n'))].join('\n\n');
}
export function recoverInterruptedTaskHandoffs():number{
 const a=sqlite.prepare("SELECT id FROM task_handoffs WHERE status='active'").all() as Array<{id:string}>;for(const x of a)updateTaskHandoff(x.id,{status:'paused',currentState:'Backend restarted while task was active. Last durable event/evidence is preserved.',nextAction:'Inspect source run event history and current files, then resume from last verified checkpoint.'});return a.length;
}


/** Seed the owner-approved architecture into native memory exactly once. */
export function ensureCoreArchitectureMemories() {
  const records = [
    ['independent-core', 'MycoMind must own its essential capabilities', 'MycoMind is an independent, local-first system. Its core agent orchestration, persistent memory, local filesystem access, approvals, continuity and Adaptive Workspace must be owned by MycoMind. Context Commander, Desktop Commander and other external products may be optional integrations but must never be required for core operation.'],
    ['native-memory', 'MycoMind owns persistent memory', 'Maintain searchable, durable, provenance-aware memory in the local MycoMind database. Preserve confirmed decisions, project facts, task checkpoints, agent findings and handoffs across restarts and conversations. Distinguish confirmed facts from inferences and imported history. Never store credentials or secrets.'],
    ['native-filesystem', 'MycoMind owns local filesystem access', 'MycoMind must read, create, edit, move and organize files in owner-approved local folders without requiring an external desktop-control product. Use explicit approved roots, read/read-write permissions, path containment and symlink protections. Do not silently grant unrestricted disk access. Do not expose delete until a separate confirmation workflow exists.'],
    ['dynamic-agents', 'MycoMind uses a dynamic task-specific agent workforce', 'Use one accountable coordinator and create temporary specialists only when useful. Choose models according to task complexity, quality, latency and cost. Parallelize independent work, use a single writer for overlapping edits, share scoped context and verify results independently. Do not require a fixed permanent roster or allow unbounded agent spawning.'],
    ['conversation-first', 'MycoMind keeps a simple conversation-first interface', 'Conversation is the primary interface. Open the relevant Adaptive Workspace surfaces contextually when agents need them. Do not add dashboards or permanent panels merely to expose internal architecture; prioritize capabilities and completed work.'],
    ['preserve-first', 'MycoMind inspects and reuses before replacing', 'Inspect existing repositories, engines, tools, backups and local workspaces before building equivalents. Preserve original, experimental and Unified versions until migration is verified. Do not delete or overwrite existing infrastructure as routine integration work.']
  ] as const;
  let created = 0;
  for (const [key, title, content] of records) {
    const sourceRef = `owner-architecture-2026-12-19:${key}`;
    const exists = sqlite.prepare('SELECT id FROM durable_memories WHERE source_ref=?').get(sourceRef);
    if (exists) continue;
    saveDurableMemory({ scopeType: 'global', memoryType: 'decision', title, content, confidence: 'confirmed', source: 'owner_confirmed', sourceRef });
    created++;
  }
  return { created, total: records.length };
}

ensureCoreArchitectureMemories();
