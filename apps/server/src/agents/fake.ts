export type AdapterEvent =
  | { kind: 'message'; payload: { text: string } }
  | { kind: 'message_partial'; payload: { text: string } }
  | { kind: 'assistant.delta'; payload: { text: string } }
  | { kind: 'command'; payload: { command: string; status: 'started' | 'completed' | 'failed'; output?: string; exitCode?: number } }
  | { kind: 'file_change'; payload: { changes: { path: string; kind: 'add' | 'update' | 'delete' }[] } }
  | { kind: 'agent_activity'; payload: { action: string; agents: { id: string; name: string; role: string; status: string; model?: string; reasoningEffort?: string }[] } }
  | { kind: 'error'; payload: { message: string } }
  | { kind: 'agent.recovery'; payload: { message: string } }
  | { kind: 'agent.verification'; payload: { status: 'verified' | 'unverified' | 'not_applicable' | 'failed'; summary: string } };

export async function* runFakeAdapter(prompt: string, signal: AbortSignal): AsyncGenerator<AdapterEvent> {
  if (signal.aborted) throw new DOMException('Run cancelled', 'AbortError');
  yield { kind: 'message', payload: { text: '[FAKE TEST] Deterministic adapter received the prompt. No model was called and no project files were changed.' } };
  await new Promise<void>((resolve, reject) => {
    if (signal.aborted) { reject(new DOMException('Run cancelled', 'AbortError')); return; }
    let timer: ReturnType<typeof setTimeout>;
    const onAbort = () => { clearTimeout(timer); reject(new DOMException('Run cancelled', 'AbortError')); };
    timer = setTimeout(() => { signal.removeEventListener('abort', onAbort); resolve(); }, 80);
    signal.addEventListener('abort', onAbort, { once: true });
  });
  yield { kind: 'message', payload: { text: '[FAKE TEST] Adapter event delivery completed. This is a pipeline test only, not a generated or verified build.' } };
}
