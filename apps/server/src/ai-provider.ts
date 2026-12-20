import { randomUUID } from 'node:crypto';
import { sqlite } from './db';
import { deleteKeychainCredential, readKeychainCredential, writeKeychainCredential } from './credential-store';

const OPENROUTER_KEYCHAIN_SERVICE = 'MycoMind-OpenRouter';
const OPENROUTER_KEYCHAIN_ACCOUNT = 'api-key';
const environmentOpenRouterKey = process.env.OPENROUTER_API_KEY?.trim() || '';
let openRouterKey = environmentOpenRouterKey || readKeychainCredential(OPENROUTER_KEYCHAIN_SERVICE, OPENROUTER_KEYCHAIN_ACCOUNT) || '';
let openRouterCredentialSource: 'environment' | 'keychain' | null = openRouterKey
  ? (environmentOpenRouterKey ? 'environment' : 'keychain')
  : null;
let modelCache: { expiresAt: number; models: ModelInfo[] } | null = null;
export type ModelInfo = { id: string; name: string; contextLength: number; promptPrice?: string; completionPrice?: string };
export type ChatMessage = { role: 'user' | 'assistant'; content: string };

export function providerStatus() { return { openrouter: { connected: Boolean(openRouterKey), credentialSource: openRouterKey ? openRouterCredentialSource : null } }; }

export async function connectOpenRouter(key: string) {
  const candidate = key.trim();
  if (!candidate || candidate.length > 500) throw new Error('Enter a valid OpenRouter API key.');
  const response = await fetch('https://openrouter.ai/api/v1/auth/key', { headers: { Authorization: `Bearer ${candidate}` }, signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error(response.status === 401 ? 'OpenRouter rejected that API key.' : `OpenRouter connection check failed (${response.status}).`);
  writeKeychainCredential(OPENROUTER_KEYCHAIN_SERVICE, OPENROUTER_KEYCHAIN_ACCOUNT, candidate);
  openRouterKey = candidate;
  openRouterCredentialSource = 'keychain';
  return providerStatus();
}
export function disconnectOpenRouter() {
  deleteKeychainCredential(OPENROUTER_KEYCHAIN_SERVICE, OPENROUTER_KEYCHAIN_ACCOUNT);
  openRouterKey = '';
  openRouterCredentialSource = null;
  return providerStatus();
}

export async function listOpenRouterModels(force = false): Promise<ModelInfo[]> {
  if (!force && modelCache && modelCache.expiresAt > Date.now()) return modelCache.models;
  const response = await fetch('https://openrouter.ai/api/v1/models', { signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`Could not load the OpenRouter model catalog (${response.status}).`);
  const payload = await response.json() as { data?: Array<{ id?: string; name?: string; context_length?: number; pricing?: { prompt?: string; completion?: string } }> };
  const models = (payload.data || []).filter(m => m.id && m.name).map(m => ({ id: m.id!, name: m.name!, contextLength: Number(m.context_length || 0), promptPrice: m.pricing?.prompt, completionPrice: m.pricing?.completion })).sort((a,b) => a.name.localeCompare(b.name));
  modelCache = { expiresAt: Date.now() + 5 * 60 * 1000, models };
  return models;
}

export async function completeOpenRouterChat(model: string, messages: ChatMessage[]) {
  if (!openRouterKey) throw new Error('Connect OpenRouter in Plugins & connections before sending a model request.');
  if (!model || model.length > 200 || !/^[a-zA-Z0-9._:/-]+$/.test(model)) throw new Error('Choose a valid model from the catalog.');
  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST', headers: { Authorization: `Bearer ${openRouterKey}`, 'Content-Type': 'application/json', 'HTTP-Referer': 'http://127.0.0.1', 'X-Title': 'MycoMind Unified' },
    body: JSON.stringify({ model, messages, stream: false }), signal: AbortSignal.timeout(120000)
  });
  const payload = await response.json().catch(() => ({})) as { choices?: Array<{ message?: { content?: string | Array<{ type?: string; text?: string }> } }>; error?: { message?: string } };
  if (!response.ok) throw new Error(payload.error?.message || `Model request failed (${response.status}).`);
  const content = payload.choices?.[0]?.message?.content;
  const text = typeof content === 'string' ? content : Array.isArray(content) ? content.map(x => x.text || '').join('') : '';
  if (!text.trim()) throw new Error('The selected model returned an empty response.');
  return text;
}

export function createConversation(title: string) {
  const id = randomUUID(); const now = new Date().toISOString();
  sqlite.prepare('INSERT INTO conversations (id,title,created_at,updated_at) VALUES (?,?,?,?)').run(id, title.slice(0,100) || 'New conversation', now, now);
  return { id, title: title.slice(0,100) || 'New conversation', created_at: now, updated_at: now };
}
export function listConversations() { return sqlite.prepare('SELECT id,title,created_at,updated_at FROM conversations ORDER BY updated_at DESC LIMIT 100').all(); }
export function getConversation(id: string) { return sqlite.prepare('SELECT id,title,created_at,updated_at FROM conversations WHERE id=?').get(id) as { id: string; title: string; created_at: string; updated_at: string } | undefined; }
export function listConversationMessages(id: string) { return sqlite.prepare('SELECT id,role,content,model,provider,created_at FROM conversation_messages WHERE conversation_id=? ORDER BY created_at,id').all(id) as Array<{id:string;role:'user'|'assistant';content:string;model:string|null;provider:string|null;created_at:string}>; }
export function saveConversationMessage(conversationId: string, role: 'user'|'assistant', content: string, model: string | null, provider: string | null) {
  const id = randomUUID(); const now = new Date().toISOString();
  sqlite.prepare('INSERT INTO conversation_messages (id,conversation_id,role,content,model,provider,created_at) VALUES (?,?,?,?,?,?,?)').run(id,conversationId,role,content,model,provider,now);
  sqlite.prepare('UPDATE conversations SET updated_at=? WHERE id=?').run(now,conversationId);
  return { id, role, content, model, provider, created_at: now };
}
export function renameConversationFromFirstMessage(id: string, title: string) { sqlite.prepare("UPDATE conversations SET title=? WHERE id=? AND title='New conversation'").run(title.slice(0,100),id); }
