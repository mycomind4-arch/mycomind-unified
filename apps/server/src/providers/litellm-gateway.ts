import { readKeychainCredential, writeKeychainCredential, deleteKeychainCredential } from '../credential-store';

const SERVICE = 'MycoMind-LiteLLM';
const KEY_ACCOUNT = 'api-key';
const URL_ACCOUNT = 'base-url';
const MODEL_ACCOUNT = 'model';
let apiKey = readKeychainCredential(SERVICE, KEY_ACCOUNT) || '';
let baseUrl = readKeychainCredential(SERVICE, URL_ACCOUNT) || '';
let selectedModel = readKeychainCredential(SERVICE, MODEL_ACCOUNT) || '';

export type LiteLLMChatTurnInput = {
  model?: string;
  messages: Array<Record<string, unknown>>;
  tools?: Array<Record<string, unknown>>;
  toolChoice?: 'auto' | 'required' | 'none';
  responseFormat?: Record<string, unknown>;
  temperature?: number;
  stop?: string[];
};

function validateBaseUrl(value: string): string {
  let url: URL;
  try { url = new URL(value.trim()); } catch { throw new Error('Enter a valid LiteLLM base URL.'); }
  const loopback = ['localhost', '127.0.0.1', '[::1]', '::1'].includes(url.hostname);
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && loopback)) {
    throw new Error('LiteLLM must use HTTPS, or HTTP on this Mac only (localhost/127.0.0.1/::1).');
  }
  if (url.username || url.password || url.search || url.hash || (url.pathname !== '/' && url.pathname !== '')) {
    throw new Error('Enter the LiteLLM server origin only, without credentials, paths, query parameters or fragments.');
  }
  return url.origin;
}

function validateModel(model: string): string {
  const value = model.trim();
  if (!value || value.length > 200 || !/^[a-zA-Z0-9._:/-]+$/.test(value)) throw new Error('Enter a valid LiteLLM deployed model name.');
  return value;
}

export function litellmStatus() {
  return {
    connected: Boolean(apiKey && baseUrl && selectedModel),
    baseUrl: baseUrl || null,
    model: selectedModel || null,
    credentialSource: apiKey ? 'keychain' as const : null,
    protocol: 'OpenAI-compatible chat completions'
  };
}

export async function connectLiteLLM(input: { baseUrl: string; apiKey: string; model: string }) {
  const candidateUrl = validateBaseUrl(input.baseUrl);
  const candidateKey = input.apiKey.trim();
  const candidateModel = validateModel(input.model);
  if (!candidateKey || candidateKey.length > 1000) throw new Error('Enter a valid LiteLLM virtual key or gateway key.');
  const response = await fetch(candidateUrl + '/v1/models', {
    redirect: 'error',
    headers: { Authorization: 'Bearer ' + candidateKey },
    signal: AbortSignal.timeout(10000)
  });
  const payload = await response.json().catch(() => ({})) as { data?: Array<{ id?: string }>; error?: { message?: string } };
  if (!response.ok) throw new Error(payload.error?.message || `LiteLLM connection check failed (HTTP ${response.status}).`);
  const models = (payload.data || []).map(item => item.id).filter((id): id is string => typeof id === 'string');
  if (models.length && !models.includes(candidateModel)) {
    throw new Error('That model is not exposed by this LiteLLM gateway. Choose one of its deployed model names.');
  }
  writeKeychainCredential(SERVICE, KEY_ACCOUNT, candidateKey);
  writeKeychainCredential(SERVICE, URL_ACCOUNT, candidateUrl);
  writeKeychainCredential(SERVICE, MODEL_ACCOUNT, candidateModel);
  apiKey = candidateKey;
  baseUrl = candidateUrl;
  selectedModel = candidateModel;
  return { ...litellmStatus(), availableModels: models };
}

export function disconnectLiteLLM() {
  deleteKeychainCredential(SERVICE, KEY_ACCOUNT);
  deleteKeychainCredential(SERVICE, URL_ACCOUNT);
  deleteKeychainCredential(SERVICE, MODEL_ACCOUNT);
  apiKey = '';
  baseUrl = '';
  selectedModel = '';
  return litellmStatus();
}

export function buildLiteLLMChatCompletionRequest(input: LiteLLMChatTurnInput) {
  const model = validateModel(input.model || selectedModel);
  if (!Array.isArray(input.messages) || input.messages.length < 1 || input.messages.length > 40) {
    throw new Error('LiteLLM chat requests must contain between 1 and 40 messages.');
  }
  return {
    model,
    messages: input.messages,
    ...(input.tools?.length ? { tools: input.tools, tool_choice: input.toolChoice || 'auto' } : {}),
    ...(input.responseFormat ? { response_format: input.responseFormat } : {}),
    ...(Number.isFinite(input.temperature) ? { temperature: input.temperature } : {}),
    ...(input.stop?.length ? { stop: input.stop.slice(0, 8) } : {}),
    stream: false
  };
}

export async function completeLiteLLMChatTurn(input: LiteLLMChatTurnInput) {
  if (!apiKey || !baseUrl) throw new Error('Connect a LiteLLM gateway in Plugins before using this model provider.');
  const request = buildLiteLLMChatCompletionRequest(input);
  const body = JSON.stringify(request);
  if (body.length > 12_000_000) throw new Error('LiteLLM request exceeds the 12 MB safety limit.');
  const response = await fetch(baseUrl + '/v1/chat/completions', {
    method: 'POST',
    redirect: 'error',
    headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
    body,
    signal: AbortSignal.timeout(90000)
  });
  const payload = await response.json().catch(() => ({})) as {
    choices?: Array<{ message?: { role?: string; content?: string | Array<{ type?: string; text?: string }>; tool_calls?: Array<{ id?: string; type?: string; function?: { name?: string; arguments?: string } }> }; finish_reason?: string }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
    error?: { message?: string };
  };
  if (!response.ok) throw new Error(payload.error?.message || `LiteLLM model request failed (HTTP ${response.status}).`);
  const choice = payload.choices?.[0];
  if (!choice?.message) throw new Error('LiteLLM returned no model response.');
  return {
    message: choice.message,
    finishReason: choice.finish_reason || undefined,
    usage: payload.usage ? {
      inputTokens: Number(payload.usage.prompt_tokens || 0),
      outputTokens: Number(payload.usage.completion_tokens || 0),
      totalTokens: Number(payload.usage.total_tokens || 0)
    } : undefined
  };
}
