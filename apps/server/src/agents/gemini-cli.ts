import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { delimiter, join } from 'node:path';
import { createInterface } from 'node:readline';
import { homedir } from 'node:os';
import type { AdapterEvent } from './fake';

function findGeminiBinary(): string | null {
  const configured = process.env.MYCOMIND_GEMINI_PATH?.trim();
  if (configured && existsSync(configured)) return configured;
  return (process.env.PATH || '').split(delimiter).filter(Boolean)
    .map(directory => join(directory, 'gemini'))
    .find(candidate => existsSync(candidate)) || null;
}

export async function* runGeminiCliAdapter(
  prompt: string,
  workingDirectory: string,
  existingSessionId: string | null,
  signal: AbortSignal,
  onSessionId: (sessionId: string) => void
): AsyncGenerator<AdapterEvent> {
  const binary = findGeminiBinary();
  if (!binary) throw new Error('Gemini CLI is not installed or could not be found on PATH.');

  const configuredTimeout = Number(process.env.MYCOMIND_AGENT_TIMEOUT_MS);
  const timeoutMs = Number.isFinite(configuredTimeout) && configuredTimeout > 0
    ? Math.min(30 * 60_000, Math.max(60_000, Math.floor(configuredTimeout)))
    : 15 * 60_000;
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  const runSignal = AbortSignal.any([signal, timeoutSignal]);
  const args = [
    '--prompt', prompt,
    '--output-format', 'stream-json',
    '--approval-mode', 'auto_edit',
    '--skip-trust'
  ];
  if (existingSessionId) args.push('--resume', existingSessionId);

  const child = spawn(binary, args, {
    cwd: workingDirectory,
    env: { ...process.env, PATH: `${join(homedir(), '.local', 'bin')}${delimiter}${process.env.PATH || ''}` },
    stdio: ['ignore', 'pipe', 'pipe'],
    signal: runSignal
  });

  let stderr = '';
  let spawnError: Error | null = null;
  let response = '';
  let terminalStatus: string | null = null;
  let terminalError = '';
  const toolNames = new Map<string, string>();
  const toolParameters = new Map<string, Record<string, unknown>>();
  child.stderr.setEncoding('utf8');
  child.stderr.on('data', chunk => { stderr = (stderr + String(chunk)).slice(-20000); });
  child.on('error', error => { spawnError = error; });
  const closed = new Promise<{ code: number | null }>(resolve => child.once('close', code => resolve({ code })));
  const output = createInterface({ input: child.stdout, crlfDelay: Infinity });

  try {
    for await (const line of output) {
      if (!line.trim()) continue;
      let event: Record<string, any>;
      try { event = JSON.parse(line) as Record<string, any>; }
      catch { continue; }

      if (event.type === 'init' && typeof event.session_id === 'string') onSessionId(event.session_id);
      if (event.type === 'message' && event.role === 'assistant' && typeof event.content === 'string') response += event.content;

      if (event.type === 'tool_use') {
        const id = String(event.tool_id || '');
        const name = String(event.tool_name || 'tool');
        const parameters = (event.parameters || {}) as Record<string, unknown>;
        toolNames.set(id, name);
        toolParameters.set(id, parameters);
        const lowerName = name.toLowerCase();
        if (/(shell|command|terminal)/.test(lowerName)) {
          yield { kind: 'command', payload: { command: String(parameters.command || parameters.CommandLine || name), status: 'started' } };
        } else if (/(write|edit|delete|move|rename|replace)/.test(lowerName)) {
          const path = String(parameters.file_path || parameters.filePath || parameters.path || parameters.target_file || '');
          if (path) yield { kind: 'file_change', payload: { changes: [{ path, kind: lowerName.includes('delete') ? 'delete' : 'update' }] } };
        }
      }

      if (event.type === 'tool_result') {
        const id = String(event.tool_id || '');
        const name = toolNames.get(id) || 'tool';
        const parameters = toolParameters.get(id) || {};
        const lowerName = name.toLowerCase();
        if (/(shell|command|terminal)/.test(lowerName)) {
          yield {
            kind: 'command',
            payload: {
              command: String(parameters.command || parameters.CommandLine || name),
              status: event.status === 'error' ? 'failed' : 'completed',
              ...(event.output ? { output: String(event.output).slice(-12000) } : {})
            }
          };
        }
        toolNames.delete(id);
        toolParameters.delete(id);
      }

      if (event.type === 'error' && event.severity === 'error') terminalError = String(event.message || 'Gemini CLI reported an error.');
      if (event.type === 'result') terminalStatus = String(event.status || '');
    }

    const exit = await closed;
    if (signal.aborted) throw new DOMException('Run cancelled', 'AbortError');
    if (timeoutSignal.aborted) throw new Error(`Gemini CLI exceeded its ${Math.round(timeoutMs / 60_000)} minute execution limit.`);
    if (spawnError) throw spawnError;
    if (terminalStatus !== 'success' || exit.code !== 0) {
      throw new Error(terminalError || stderr.trim() || `Gemini CLI finished with status ${terminalStatus || 'unknown'} (exit ${exit.code ?? 'unknown'}).`);
    }
    if (response.trim()) yield { kind: 'message', payload: { text: response.trim() } };
    else if (stderr.trim()) yield { kind: 'message', payload: { text: stderr.trim().slice(-4000) } };
  } catch (error) {
    if (signal.aborted || (error instanceof Error && error.name === 'AbortError')) throw new DOMException('Run cancelled', 'AbortError');
    if (timeoutSignal.aborted) throw new Error(`Gemini CLI exceeded its ${Math.round(timeoutMs / 60_000)} minute execution limit.`);
    throw error;
  } finally {
    output.close();
  }
}
