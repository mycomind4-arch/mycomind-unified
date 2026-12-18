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
