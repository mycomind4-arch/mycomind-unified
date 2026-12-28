import { randomUUID } from 'node:crypto';
import { sqlite } from './db';
import { deleteKeychainCredential, readKeychainCredential, writeKeychainCredential } from './credential-store';

const OPENROUTER_KEYCHAIN_SERVICE = 'MycoMind-OpenRouter';
const CLOUDFLARE_KEYCHAIN_SERVICE = 'MycoMind-Cloudflare-Workers-AI';
const CLOUDFLARE_KEYCHAIN_ACCOUNT = 'api-token';
const CLOUDFLARE_ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID?.trim() || 'bacc6e3e5bd085ab2370c988b35fce3c';
const CLOUDFLARE_MODEL_ID = '@cf/zai-org/glm-4.7-flash';
const CLOUDFLARE_CATALOG_MODEL_ID = 'z-ai/glm-4.7-flash';
const OPENROUTER_KEYCHAIN_ACCOUNT = 'api-key';
const environmentOpenRouterKey = process.env.OPENROUTER_API_KEY?.trim() || '';
let openRouterKey = environmentOpenRouterKey || readKeychainCredential(OPENROUTER_KEYCHAIN_SERVICE, OPENROUTER_KEYCHAIN_ACCOUNT) || '';
let openRouterCredentialSource: 'environment' | 'keychain' | null = openRouterKey
  ? (environmentOpenRouterKey ? 'environment' : 'keychain')
  : null;
let modelCache: { expiresAt: number; models: ModelInfo[] } | null = null;
export type ModelInfo = { id: string; name: string; contextLength: number; promptPrice?: string; completionPrice?: string; outputModalities?: string[] };
export type ChatMessage = { role: 'user' | 'assistant'; content: string };

let cloudflareWorkersAIToken = readKeychainCredential(CLOUDFLARE_KEYCHAIN_SERVICE, CLOUDFLARE_KEYCHAIN_ACCOUNT) || '';
export function providerStatus() {
  return {
    openrouter: { connected: Boolean(openRouterKey), credentialSource: openRouterKey ? openRouterCredentialSource : null },
    cloudflareWorkersAI: { connected: Boolean(cloudflareWorkersAIToken), accountId: CLOUDFLARE_ACCOUNT_ID, model: CLOUDFLARE_MODEL_ID, credentialSource: cloudflareWorkersAIToken ? 'keychain' : null, inferenceEnabled: Boolean(cloudflareWorkersAIToken) }
  };
}

export async function connectCloudflareWorkersAI(token: string) {
  const candidate = token.trim();
  if (!candidate || candidate.length > 500) throw new Error('Enter a valid Cloudflare API token.');
  const url = new URL('https://api.cloudflare.com/client/v4/accounts/' + CLOUDFLARE_ACCOUNT_ID + '/ai/models');
  url.searchParams.set('search', 'glm');
  url.searchParams.set('per_page', '100');
  const response = await fetch(url, { headers: { Authorization: 'Bearer ' + candidate }, signal: AbortSignal.timeout(15000) });
  const payload = await response.json().catch(() => ({})) as { success?: boolean; errors?: Array<{ message?: string }>; result?: Array<{ model_id?: string; modality?: string; model_providers?: Array<{ provider?: string }> }> };
  if (response.status === 401) throw new Error('Cloudflare rejected that token. Check that it is valid and has Workers AI Read permission.');
  if (response.status === 403) throw new Error('Cloudflare denied access. The token needs Account → Workers AI → Read permission for this account.');
  if (!response.ok || payload.success !== true) throw new Error(payload.errors?.[0]?.message || 'Cloudflare token validation failed (' + response.status + ').');
  const model = (payload.result || []).find(item => item.model_id === CLOUDFLARE_CATALOG_MODEL_ID);
  if (!model) throw new Error('The token is valid, but GLM-4.7-Flash was not found in this account catalog. No inference request was sent.');
  if (model.modality && model.modality !== 'text-generation') throw new Error('The selected model is not listed as a text-generation model.');
  if (!model.model_providers?.some(provider => provider.provider === 'workers-ai')) throw new Error('GLM-4.7-Flash is not listed as available through Workers AI for this account.');
  writeKeychainCredential(CLOUDFLARE_KEYCHAIN_SERVICE, CLOUDFLARE_KEYCHAIN_ACCOUNT, candidate);
  cloudflareWorkersAIToken = candidate;
  return providerStatus();
}

export function disconnectCloudflareWorkersAI() {
  deleteKeychainCredential(CLOUDFLARE_KEYCHAIN_SERVICE, CLOUDFLARE_KEYCHAIN_ACCOUNT);
  cloudflareWorkersAIToken = '';
  return providerStatus();
}

export type CloudflareToolDefinition = { type: 'function'; function: { name: string; description: string; parameters: Record<string, unknown> } };
export type CloudflareChatTurnMessage = { role: string; content?: string | null; tool_call_id?: string; name?: string; tool_calls?: Array<{ id: string; type: 'function'; function: { name: string; arguments: string } }> };

export async function completeCloudflareWorkersAIChatTurn(messages: CloudflareChatTurnMessage[], tools: CloudflareToolDefinition[] = [], toolChoice: 'auto' | 'required' = 'auto', signal?: AbortSignal) {
  if (!cloudflareWorkersAIToken) throw new Error('Connect Cloudflare Workers AI in Plugins before sending a model request.');
  if (!messages.length || messages.length > 60) throw new Error('Send between 1 and 60 chat messages.');
  const cleanMessages = messages.map(message => ({
    ...message,
    content: typeof message.content === 'string' ? message.content.slice(0, 30000) : message.content
  }));
  const url = `https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID}/ai/run/${CLOUDFLARE_MODEL_ID}`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${cloudflareWorkersAIToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages: cleanMessages, ...(tools.length ? { tools, tool_choice: toolChoice } : {}), max_tokens: 1800, stream: false }),
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(90000)]) : AbortSignal.timeout(90000)
  });
  const payload = await response.json().catch(() => ({})) as {
    success?: boolean; errors?: Array<{ message?: string }>;
    result?: { choices?: Array<{ message?: { role?: string; content?: string | null; tool_calls?: Array<{ id: string; type: 'function'; function: { name: string; arguments: string } }> } }> };
  };
  if (!response.ok || payload.success === false) {
    const detail = payload.errors?.[0]?.message;
    throw new Error(detail || `Cloudflare Workers AI inference failed (${response.status}).`);
  }
  const message = payload.result?.choices?.[0]?.message;
  if (!message || (!message.content?.trim() && !message.tool_calls?.length)) throw new Error('Cloudflare returned no assistant response.');
  return { role: 'assistant' as const, content: message.content || '', tool_calls: message.tool_calls || [] };
}

export async function completeCloudflareWorkersAIChat(messages: ChatMessage[]) {
  const message = await completeCloudflareWorkersAIChatTurn(messages);
  const answer = message.content?.trim();
  if (!answer) throw new Error('Cloudflare returned no assistant text.');
  return answer;
}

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
  const payload = await response.json() as { data?: Array<{ id?: string; name?: string; context_length?: number; pricing?: { prompt?: string; completion?: string }; architecture?: { output_modalities?: string[] } }> };
  const models = (payload.data || []).filter(m => m.id && m.name).map(m => ({ id: m.id!, name: m.name!, contextLength: Number(m.context_length || 0), promptPrice: m.pricing?.prompt, completionPrice: m.pricing?.completion, outputModalities: m.architecture?.output_modalities || [] })).sort((a,b) => a.name.localeCompare(b.name));
  modelCache = { expiresAt: Date.now() + 5 * 60 * 1000, models };
  return models;
}

export async function listOpenRouterImageModels(force = false) {
  return (await listOpenRouterModels(force)).filter(model => model.outputModalities?.includes('image'));
}

export async function generateOpenRouterImage(model: string, prompt: string) {
  if (!openRouterKey) throw new Error('Connect OpenRouter in Plugins & connections before generating images.');
  const cleanPrompt = prompt.trim().slice(0, 5000);
  if (!cleanPrompt) throw new Error('Enter a description for the image.');
  const supported = await listOpenRouterImageModels();
  if (!supported.some(item => item.id === model)) throw new Error('Choose a model that advertises image output in the OpenRouter catalog.');
  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + openRouterKey, 'Content-Type': 'application/json', 'HTTP-Referer': 'http://127.0.0.1', 'X-Title': 'MycoMind Unified' },
    body: JSON.stringify({ model, modalities: ['text', 'image'], messages: [{ role: 'user', content: cleanPrompt }], stream: false }),
    signal: AbortSignal.timeout(120000)
  });
  const payload = await response.json().catch(() => ({})) as {
    choices?: Array<{ message?: { images?: Array<{ image_url?: { url?: string } }>; content?: string | Array<{ type?: string; image_url?: { url?: string } }> } }>;
    error?: { message?: string };
  };
  if (!response.ok) throw new Error(payload.error?.message || 'Image generation failed (' + response.status + ').');
  const message = payload.choices?.[0]?.message;
  const candidates = [
    ...(message?.images || []).map(image => image.image_url?.url || ''),
    ...(Array.isArray(message?.content) ? message.content.map(part => part.image_url?.url || '') : [])
  ];
  const dataUrl = candidates.find(value => /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=\r\n]+$/.test(value));
  if (!dataUrl) throw new Error('The selected model did not return an embeddable PNG, JPEG or WebP image.');
  return { dataUrl, provider: 'OpenRouter', model, prompt: cleanPrompt };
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

export async function completeOpenRouterChatTurn(input: {
  model: string;
  messages: Array<Record<string, unknown>>;
  tools?: Array<Record<string, unknown>>;
  toolChoice?: 'auto' | 'required' | 'none';
  responseFormat?: Record<string, unknown>;
  temperature?: number;
  stop?: string[];
}) {
  if (!openRouterKey) throw new Error('Connect OpenRouter in Plugins & connections before using Stagehand browser actions.');
  if (!input.model || input.model.length > 200 || !/^[a-zA-Z0-9._:/-]+$/.test(input.model)) throw new Error('Choose a valid Stagehand model identifier.');
  if (!Array.isArray(input.messages) || input.messages.length < 1 || input.messages.length > 40) throw new Error('Stagehand model requests must contain between 1 and 40 messages.');
  const request = {
    model: input.model,
    messages: input.messages,
    ...(input.tools?.length ? { tools: input.tools, tool_choice: input.toolChoice || 'auto' } : {}),
    ...(input.responseFormat ? { response_format: input.responseFormat } : {}),
    ...(Number.isFinite(input.temperature) ? { temperature: input.temperature } : {}),
    ...(input.stop?.length ? { stop: input.stop.slice(0, 8) } : {}),
    stream: false,
  };
  const body = JSON.stringify(request);
  if (body.length > 12_000_000) throw new Error('Stagehand model request exceeds the 12 MB safety limit.');
  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${openRouterKey}`, 'Content-Type': 'application/json', 'HTTP-Referer': 'http://127.0.0.1', 'X-Title': 'MycoMind Unified' },
    body,
    signal: AbortSignal.timeout(90_000),
  });
  const payload = await response.json().catch(() => ({})) as {
    choices?: Array<{ message?: { role?: string; content?: string | Array<{ type?: string; text?: string }>; tool_calls?: Array<{ id?: string; type?: string; function?: { name?: string; arguments?: string } }> }; finish_reason?: string }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number; completion_tokens_details?: { reasoning_tokens?: number }; prompt_tokens_details?: { cached_tokens?: number } };
    error?: { message?: string };
  };
  if (!response.ok) throw new Error(payload.error?.message || `Stagehand model request failed (${response.status}).`);
  const choice = payload.choices?.[0];
  if (!choice?.message) throw new Error('OpenRouter returned no Stagehand model response.');
  return {
    message: choice.message,
    finishReason: choice.finish_reason || undefined,
    usage: payload.usage ? {
      inputTokens: Number(payload.usage.prompt_tokens || 0),
      outputTokens: Number(payload.usage.completion_tokens || 0),
      totalTokens: Number(payload.usage.total_tokens || 0),
      ...(payload.usage.completion_tokens_details?.reasoning_tokens === undefined ? {} : { reasoningTokens: payload.usage.completion_tokens_details.reasoning_tokens }),
      ...(payload.usage.prompt_tokens_details?.cached_tokens === undefined ? {} : { cachedInputTokens: payload.usage.prompt_tokens_details.cached_tokens }),
    } : undefined,
  };
}

export function createConversation(title: string, agentId: string | null = 'mycomind-main', projectId = 'mycomind-home') {
  const id = randomUUID(); const now = new Date().toISOString();
  const resolvedAgentId = agentId || 'mycomind-main';
  const resolvedProjectId = projectId || 'mycomind-home';
  sqlite.prepare('INSERT INTO conversations (id,title,agent_id,project_id,created_at,updated_at) VALUES (?,?,?,?,?,?)').run(id, title.slice(0,100) || 'New conversation', resolvedAgentId, resolvedProjectId, now, now);
  return { id, title: title.slice(0,100) || 'New conversation', agent_id: resolvedAgentId, project_id: resolvedProjectId, created_at: now, updated_at: now };
}
export function listConversations(projectId?: string) {
  return projectId
    ? sqlite.prepare('SELECT id,title,agent_id,project_id,created_at,updated_at FROM conversations WHERE project_id=? ORDER BY updated_at DESC LIMIT 200').all(projectId)
    : sqlite.prepare('SELECT id,title,agent_id,project_id,created_at,updated_at FROM conversations ORDER BY updated_at DESC LIMIT 200').all();
}
export function searchConversations(query: string, limit = 30) {
  const term = query.trim().slice(0, 160);
  if (term.length < 2) return [];
  const pattern = `%${term}%`;
  return sqlite.prepare(`
    WITH matches AS (
      SELECT c.id,c.title,c.agent_id,c.project_id,c.updated_at,m.id AS message_id,m.role,m.content,m.created_at,
        ROW_NUMBER() OVER (PARTITION BY c.id ORDER BY CASE WHEN c.title LIKE ? COLLATE NOCASE THEN 0 ELSE 1 END, m.created_at DESC) AS match_rank
      FROM conversations c JOIN conversation_messages m ON m.conversation_id=c.id
      WHERE c.title LIKE ? COLLATE NOCASE OR m.content LIKE ? COLLATE NOCASE
    )
    SELECT id,title,agent_id,project_id,updated_at,message_id,role,substr(content,1,360) AS snippet,created_at
    FROM matches WHERE match_rank=1 ORDER BY created_at DESC LIMIT ?
  `).all(pattern, pattern, pattern, Math.max(1, Math.min(50, limit))) as Array<{
    id: string; title: string; agent_id: string | null; project_id: string; updated_at: string; message_id: string; role: string; snippet: string; created_at: string;
  }>;
}
export function getConversation(id: string) { return sqlite.prepare('SELECT id,title,agent_id,project_id,created_at,updated_at FROM conversations WHERE id=?').get(id) as { id: string; title: string; agent_id: string; project_id: string; created_at: string; updated_at: string } | undefined; }
export function listConversationMessages(id: string) { return sqlite.prepare('SELECT id,role,content,model,provider,created_at FROM conversation_messages WHERE conversation_id=? ORDER BY created_at,rowid').all(id) as Array<{id:string;role:'user'|'assistant';content:string;model:string|null;provider:string|null;created_at:string}>; }
export function saveConversationMessage(conversationId: string, role: 'user'|'assistant', content: string, model: string | null, provider: string | null) {
  const id = randomUUID(); const now = new Date().toISOString();
  sqlite.prepare('INSERT INTO conversation_messages (id,conversation_id,role,content,model,provider,created_at) VALUES (?,?,?,?,?,?,?)').run(id,conversationId,role,content,model,provider,now);
  sqlite.prepare('UPDATE conversations SET updated_at=? WHERE id=?').run(now,conversationId);
  return { id, role, content, model, provider, created_at: now };
}
export function renameConversationFromFirstMessage(id: string, title: string) { sqlite.prepare("UPDATE conversations SET title=? WHERE id=? AND title='New conversation'").run(title.slice(0,100),id); }
