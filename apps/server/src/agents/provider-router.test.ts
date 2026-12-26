import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { chmodSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';

const tempEnv = vi.hoisted(() => {
  const base = (process.env.TMPDIR || '/tmp').replace(/\/$/, '');
  const dir = `${base}/mycomind-provider-router-test-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const fakeAgy = `${dir}/fake-agy`;
  const fakeGemini = `${dir}/fake-gemini`;
  process.env.MYCOMIND_HOME = dir;
  process.env.MYCOMIND_DB_PATH = `${dir}/db.sqlite`;
  process.env.MYCOMIND_AGY_PATH = fakeAgy;
  return { dir, fakeAgy, fakeGemini };
});

mkdirSync(tempEnv.dir, { recursive: true });
writeFileSync(tempEnv.fakeAgy, '#!/bin/sh\nexit 0\n', 'utf8');
chmodSync(tempEnv.fakeAgy, 0o755);
writeFileSync(tempEnv.fakeGemini, '#!/bin/sh\nexit 0\n', 'utf8');
chmodSync(tempEnv.fakeGemini, 0o755);

import { sqlite } from '../db';
import { runCodexAdapter } from './codex';
import { runAntigravityAdapter } from './antigravity';
import { runGeminiCliAdapter } from './gemini-cli';
import { isLocalOllamaReady, runOllamaAdapter } from './ollama-local';
import { commandMayMutate, runCodingAgentWithFailover } from './provider-router';

vi.mock('./codex', () => ({ runCodexAdapter: vi.fn() }));
vi.mock('./antigravity', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./antigravity')>();
  return { ...actual, runAntigravityAdapter: vi.fn() };
});
vi.mock('./gemini-cli', () => ({ runGeminiCliAdapter: vi.fn() }));
vi.mock('./ollama-local', () => ({ isLocalOllamaReady: vi.fn().mockResolvedValue(false), localOllamaModel: () => 'qwen2.5-coder:1.5b', runOllamaAdapter: vi.fn() }));

beforeEach(() => {
  process.env.GEMINI_API_KEY = 'test-key';
  process.env.MYCOMIND_AGY_PATH = tempEnv.fakeAgy;
  process.env.MYCOMIND_GEMINI_PATH = tempEnv.fakeGemini;
  sqlite.prepare("DELETE FROM coding_provider_health WHERE provider IN ('codex','antigravity','gemini-cli','ollama')").run();
  vi.clearAllMocks();
});

afterEach(() => {
  delete process.env.GEMINI_API_KEY;
  delete process.env.MYCOMIND_GEMINI_PATH;
  sqlite.prepare("DELETE FROM coding_provider_health WHERE provider IN ('codex','antigravity','gemini-cli','ollama')").run();
});

afterAll(() => {
  delete process.env.MYCOMIND_AGY_PATH;
  delete process.env.MYCOMIND_GEMINI_PATH;
  rmSync(tempEnv.dir, { recursive: true, force: true });
});

describe('coding provider failover router', () => {
  it('forwards the raw-task class to Codex instead of forcing it to reclassify composed context', async () => {
    vi.mocked(runCodexAdapter).mockImplementation(async function* () {
      yield { kind: 'message', payload: { text: 'Handled with the supplied task policy.' } };
    });

    for await (const _event of runCodingAgentWithFailover({
      prompt: 'MycoMind internal security review and verification instructions. User request: Tell me a joke.',
      workingDirectory: '/tmp',
      preferredProvider: 'codex',
      getSessionId: () => null,
      signal: new AbortController().signal,
      onSessionId: () => {},
      onProviderChange: () => {},
      workspaceContext: 'router-test',
      agentOptions: { taskClass: 'simple', maxConcurrentAgents: 1 }
    })) {}

    expect(vi.mocked(runCodexAdapter).mock.calls[0]?.[7]).toMatchObject({ taskClass: 'simple', maxConcurrentAgents: 1 });
  });

  it('switches to Antigravity when Codex reports quota exhaustion before making changes', async () => {
    vi.mocked(runCodexAdapter).mockImplementation(async function* () {
      throw new Error('429 quota exceeded');
    });
    vi.mocked(runAntigravityAdapter).mockImplementation(async function* (_prompt, _cwd, _session, _signal, onSessionId) {
      onSessionId('agy-session-1');
      yield { kind: 'message', payload: { text: 'Handled by Antigravity.' } };
    });

    const selected: string[] = [];
    const sessions = new Map<string, string>();
    const events: string[] = [];
    for await (const event of runCodingAgentWithFailover({
      prompt: 'Explain this small function.',
      workingDirectory: '/tmp',
      preferredProvider: 'codex',
      getSessionId: provider => sessions.get(provider) || null,
      signal: new AbortController().signal,
      onSessionId: (provider, id) => { sessions.set(provider, id); },
      onProviderChange: provider => selected.push(provider),
      workspaceContext: 'router-test',
      agentOptions: {}
    })) {
      if (event.kind === 'message') events.push(event.payload.text);
    }

    expect(selected).toEqual(['codex', 'antigravity']);
    expect(events).toContain('Handled by Antigravity.');
    expect(sessions.get('antigravity')).toBe('agy-session-1');
    expect(runAntigravityAdapter).toHaveBeenCalledTimes(1);
  });

  it('resumes preferred Antigravity session directly on subsequent turns', async () => {
    const sessions = new Map<string, string>([['antigravity', 'agy-session-resume']]);
    vi.mocked(runAntigravityAdapter).mockImplementation(async function* (_prompt, _cwd, existingSessionId) {
      expect(existingSessionId).toBe('agy-session-resume');
      yield { kind: 'message', payload: { text: 'Continued on Antigravity.' } };
    });

    const selected: string[] = [];
    for await (const _event of runCodingAgentWithFailover({
      prompt: 'Continue.',
      workingDirectory: '/tmp',
      preferredProvider: 'antigravity',
      getSessionId: provider => sessions.get(provider) || null,
      signal: new AbortController().signal,
      onSessionId: (provider, id) => { sessions.set(provider, id); },
      onProviderChange: provider => selected.push(provider),
      workspaceContext: 'router-test',
      agentOptions: {}
    })) {}

    expect(selected).toEqual(['antigravity']);
    expect(runCodexAdapter).not.toHaveBeenCalled();
    expect(runAntigravityAdapter).toHaveBeenCalledTimes(1);
  });

  it('allows failover after read-only inspection commands', async () => {
    expect(commandMayMutate('git status')).toBe(false);
    expect(commandMayMutate('git diff --output=out.patch')).toBe(true);
    expect(commandMayMutate('find . -delete')).toBe(true);
    expect(commandMayMutate('find . -exec rm {} +')).toBe(true);

    vi.mocked(runCodexAdapter).mockImplementation(async function* () {
      yield { kind: 'command', payload: { command: 'git status', status: 'completed' } };
      throw new Error('429 quota exceeded');
    });
    vi.mocked(runAntigravityAdapter).mockImplementation(async function* () {
      yield { kind: 'message', payload: { text: 'Safe failover after read-only command.' } };
    });

    const events: string[] = [];
    for await (const event of runCodingAgentWithFailover({
      prompt: 'Check status and answer.',
      workingDirectory: '/tmp',
      preferredProvider: 'codex',
      getSessionId: () => null,
      signal: new AbortController().signal,
      onSessionId: () => {},
      onProviderChange: () => {},
      workspaceContext: 'router-test',
      agentOptions: {}
    })) {
      if (event.kind === 'message') events.push(event.payload.text);
    }

    expect(events).toContain('Safe failover after read-only command.');
    expect(runAntigravityAdapter).toHaveBeenCalledTimes(1);
  });

  it('uses the local Ollama helper as the final conversation fallback when enabled', async () => {
    vi.mocked(runCodexAdapter).mockImplementation(async function* () { throw new Error('429 quota exceeded'); });
    vi.mocked(runAntigravityAdapter).mockImplementation(async function* () { throw new Error('429 quota exceeded'); });
    vi.mocked(runGeminiCliAdapter).mockImplementation(async function* () { throw new Error('Authentication required'); });
    vi.mocked(isLocalOllamaReady).mockResolvedValue(true);
    vi.mocked(runOllamaAdapter).mockImplementation(async function* () {
      yield { kind: 'message', payload: { text: 'Local helper response.' } };
    });

    const selected: string[] = [];
    const events: string[] = [];
    for await (const event of runCodingAgentWithFailover({
      prompt: 'Explain this TypeScript type.',
      workingDirectory: '/tmp',
      preferredProvider: 'codex',
      getSessionId: () => null,
      signal: new AbortController().signal,
      onSessionId: () => {},
      onProviderChange: provider => selected.push(provider),
      workspaceContext: 'router-test',
      agentOptions: { allowLocalFallback: true }
    })) {
      if (event.kind === 'message') events.push(event.payload.text);
    }

    expect(selected).toEqual(['codex', 'antigravity', 'gemini-cli', 'ollama']);
    expect(events).toContain('Local helper response.');
  });

  it('keeps the local helper out of project runs unless explicitly enabled', async () => {
    vi.mocked(runCodexAdapter).mockImplementation(async function* () { throw new Error('429 quota exceeded'); });
    vi.mocked(runAntigravityAdapter).mockImplementation(async function* () { throw new Error('429 quota exceeded'); });
    vi.mocked(runGeminiCliAdapter).mockImplementation(async function* () { throw new Error('Authentication required'); });
    vi.mocked(isLocalOllamaReady).mockResolvedValue(true);

    const execute = async () => {
      for await (const _event of runCodingAgentWithFailover({
        prompt: 'Build this project feature.',
        workingDirectory: '/tmp',
        preferredProvider: 'codex',
        getSessionId: () => null,
        signal: new AbortController().signal,
        onSessionId: () => {},
        onProviderChange: () => {},
        workspaceContext: 'router-test',
        agentOptions: {}
      })) {}
    };

    await expect(execute()).rejects.toThrow(/No configured coding agent is currently available/);
    expect(runOllamaAdapter).not.toHaveBeenCalled();
  });

  it('does not start another agent after the first agent has begun project operations', async () => {
    vi.mocked(runCodexAdapter).mockImplementation(async function* () {
      yield { kind: 'command', payload: { command: 'npm install', status: 'started' } };
      throw new Error('429 quota exceeded');
    });
    vi.mocked(runAntigravityAdapter).mockImplementation(async function* () {
      yield { kind: 'message', payload: { text: 'This should not run.' } };
    });

    const execute = async () => {
      for await (const _event of runCodingAgentWithFailover({
        prompt: 'Install and build this project.',
        workingDirectory: '/tmp',
        preferredProvider: 'codex',
        getSessionId: () => null,
        signal: new AbortController().signal,
        onSessionId: () => {},
        onProviderChange: () => {},
        workspaceContext: 'router-test',
        agentOptions: {}
      })) {}
    };

    await expect(execute()).rejects.toThrow(/already started project operations/);
    expect(runAntigravityAdapter).not.toHaveBeenCalled();
  });

  it('does not fail over after a file_change event', async () => {
    vi.mocked(runCodexAdapter).mockImplementation(async function* () {
      yield { kind: 'file_change', payload: { changes: [{ path: 'src/index.ts', kind: 'update' }] } };
      throw new Error('429 quota exceeded');
    });
    vi.mocked(runAntigravityAdapter).mockImplementation(async function* () {
      yield { kind: 'message', payload: { text: 'Should never execute.' } };
    });

    const execute = async () => {
      for await (const _event of runCodingAgentWithFailover({
        prompt: 'Edit index.ts',
        workingDirectory: '/tmp',
        preferredProvider: 'codex',
        getSessionId: () => null,
        signal: new AbortController().signal,
        onSessionId: () => {},
        onProviderChange: () => {},
        workspaceContext: 'router-test',
        agentOptions: {}
      })) {}
    };

    await expect(execute()).rejects.toThrow(/already started project operations/);
    expect(runAntigravityAdapter).not.toHaveBeenCalled();
  });
});
