import type { AdapterEvent } from './fake';

const DEFAULT_MODEL = 'qwen2.5-coder:1.5b';

function ollamaBaseUrl(): string {
  return (process.env.MYCOMIND_OLLAMA_URL || 'http://127.0.0.1:11434').replace(/\/$/, '');
}

export function localOllamaModel(): string {
  return process.env.MYCOMIND_OLLAMA_MODEL?.trim() || DEFAULT_MODEL;
}

export async function isLocalOllamaReady(): Promise<boolean> {
  try {
    const response = await fetch(`${ollamaBaseUrl()}/api/tags`, { signal: AbortSignal.timeout(1800) });
    if (!response.ok) return false;
    const payload = await response.json() as { models?: Array<{ name?: string; model?: string }> };
    const wanted = localOllamaModel();
    return (payload.models || []).some(model => model.name === wanted || model.model === wanted);
  } catch {
    return false;
  }
}

export async function* runOllamaAdapter(prompt: string, signal: AbortSignal): AsyncGenerator<AdapterEvent> {
  const model = localOllamaModel();
  const timeoutSignal = AbortSignal.timeout(90_000);
  const runSignal = AbortSignal.any([signal, timeoutSignal]);
  const response = await fetch(`${ollamaBaseUrl()}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      stream: false,
      messages: [
        {
          role: 'system',
          content: 'You are MycoMind Local Helper, a small offline-first coding assistant running on the owner’s computer. You have no tools and cannot inspect, edit, or run files. Help with small tasks: explain code, draft short functions, suggest simple fixes, summarize, classify, and outline next steps. Never claim you changed files, ran commands, or verified tests. If a request needs repository access or a complex build, say that a cloud coding agent is required. Be concise and state uncertainty.'
        },
        { role: 'user', content: prompt }
      ],
      options: { num_ctx: 4096, num_predict: 900, temperature: 0.2 }
    }),
    signal: runSignal
  });
  if (signal.aborted) throw new DOMException('Run cancelled', 'AbortError');
  if (timeoutSignal.aborted) throw new Error('Local Ollama helper timed out after 90 seconds.');
  const payload = await response.json().catch(() => ({})) as { message?: { content?: string }; error?: string };
  if (!response.ok) throw new Error(payload.error || `Local Ollama request failed (${response.status}).`);
  const answer = payload.message?.content?.trim() || '';
  if (!answer) throw new Error('Local Ollama returned an empty response.');
  yield { kind: 'message', payload: { text: `**Local Qwen helper (no file or command access)**\n\n${answer}` } };
}
