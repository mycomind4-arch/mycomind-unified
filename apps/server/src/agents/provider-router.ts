import { existsSync, readFileSync } from 'node:fs';
import { delimiter, join } from 'node:path';
import { homedir } from 'node:os';
import { runCodexAdapter } from './codex';
import { findAntigravityBinary, runAntigravityAdapter } from './antigravity';
import { runGeminiCliAdapter } from './gemini-cli';
import { runCloudflareWorkersAIAdapter } from './cloudflare-workers-ai';
import { providerStatus } from '../ai-provider';
import { isLocalOllamaReady, localOllamaModel, runOllamaAdapter } from './ollama-local';
import { getActiveAntigravityAccountEnvironment } from './antigravity-accounts';
import type { AdapterEvent } from './fake';
import {
  classifyProviderFailure,
  getProviderCooldown,
  listProviderHealth,
  markProviderSuccess,
  markProviderUnavailable,
  type CodingProvider
} from './provider-health';

import type { AgentTaskClass } from './agent-runtime';

export type CodingAgentOptions = {
  maxConcurrentAgents?: number;
  maxSpecialists?: number;
  timeoutMs?: number;
  reasoningEffort?: 'low' | 'medium' | 'high';
  model?: string;
  taskClass?: AgentTaskClass;
  taskHandoffId?: string;
  researchMode?: boolean;
  allowLocalFallback?: boolean;
  /** Restrict mission stages to providers with native specialist delegation. */
  requireSpecialistRuntime?: boolean;
};

function hasGeminiApiKey(): boolean {
  if (process.env.GEMINI_API_KEY?.trim()) return true;
  try {
    return /^\s*GEMINI_API_KEY\s*=\s*['"]?[^#\r\n]+/m.test(readFileSync(join(homedir(), '.gemini', '.env'), 'utf8'));
  } catch { return false; }
}

function findGeminiBinary(): string | null {
  const configured = process.env.MYCOMIND_GEMINI_PATH?.trim();
  if (configured && existsSync(configured)) return configured;
  return (process.env.PATH || '').split(delimiter).filter(Boolean)
    .map(path => join(path, 'gemini'))
    .find(candidate => existsSync(candidate)) || null;
}

async function providerAvailable(provider: CodingProvider): Promise<boolean> {
  if (provider === 'ollama') return await isLocalOllamaReady();
  if (provider === 'codex') return true;
  if (provider === 'cloudflare-workers-ai') return providerStatus().cloudflareWorkersAI.connected;
  if (provider === 'antigravity') return Boolean(findAntigravityBinary());
  if (!hasGeminiApiKey()) return false;
  return Boolean(findGeminiBinary());
}

export async function getCodingProviderStatus() {
  const health = listProviderHealth();
  const agyBinary = findAntigravityBinary();
  const geminiBinary = findGeminiBinary();
  const geminiKey = hasGeminiApiKey();
  const cloudflare = providerStatus().cloudflareWorkersAI;
  const ollamaReady = await isLocalOllamaReady();
  return {
    codex: {
      available: true,
      ready: !health.codex.cooldownUntil,
      cooldownUntil: health.codex.cooldownUntil,
      lastError: health.codex.lastError,
      lastSuccessAt: health.codex.lastSuccessAt,
      kind: 'cli' as const
    },
    antigravity: {
      available: Boolean(agyBinary),
      binaryFound: Boolean(agyBinary),
      ready: Boolean(agyBinary) && !health.antigravity.cooldownUntil,
      cooldownUntil: health.antigravity.cooldownUntil,
      lastError: health.antigravity.lastError,
      lastSuccessAt: health.antigravity.lastSuccessAt,
      kind: 'cli' as const
    },
    'cloudflare-workers-ai': {
      available: cloudflare.connected,
      connected: cloudflare.connected,
      ready: cloudflare.connected && !health['cloudflare-workers-ai'].cooldownUntil,
      model: cloudflare.model,
      cooldownUntil: health['cloudflare-workers-ai'].cooldownUntil,
      lastError: health['cloudflare-workers-ai'].lastError,
      lastSuccessAt: health['cloudflare-workers-ai'].lastSuccessAt,
      kind: 'api' as const
    },
    'gemini-cli': {
      available: Boolean(geminiBinary) && geminiKey,
      binaryFound: Boolean(geminiBinary),
      apiKeyConfigured: geminiKey,
      ready: Boolean(geminiBinary) && geminiKey && !health['gemini-cli'].cooldownUntil,
      cooldownUntil: health['gemini-cli'].cooldownUntil,
      lastError: health['gemini-cli'].lastError,
      lastSuccessAt: health['gemini-cli'].lastSuccessAt,
      kind: 'cli' as const
    },
    ollama: {
      connected: ollamaReady,
      available: ollamaReady,
      ready: ollamaReady && !health.ollama.cooldownUntil,
      model: localOllamaModel(),
      cooldownUntil: health.ollama.cooldownUntil,
      lastError: health.ollama.lastError,
      lastSuccessAt: health.ollama.lastSuccessAt,
      kind: 'local' as const
    }
  };
}

function orderedProviders(preferred: string): CodingProvider[] {
  const all: CodingProvider[] = ['antigravity', 'cloudflare-workers-ai', 'codex', 'gemini-cli', 'ollama'];
  const first = all.includes(preferred as CodingProvider) ? preferred as CodingProvider : 'antigravity';
  return [first, ...all.filter(provider => provider !== first)];
}

export function commandMayMutate(command: string): boolean {
  const value = command.trim().toLowerCase();
  if (!value || /[;&|<>]/.test(value)) return true;
  if (/(?:^|\s)(-delete|-exec|-execdir|-ok|-okdir|--output)(?:=|\s|$)/.test(value)) return true;
  return !/^(git\s+(status|diff|log|show|branch|remote|rev-parse|ls-files)\b|ls\b|pwd\b|cat\b|head\b|tail\b|grep\b|rg\b|find\b|stat\b|file\b|wc\b|du\b|df\b|which\b|command\s+-v\b|node\s+(--version|-v)\b|npm\s+(--version|-v)\b|tsc\s+(--version|-v)\b)/.test(value);
}

export async function* runCodingAgentWithFailover(args: {
  prompt: string;
  workingDirectory: string;
  preferredProvider: string;
  getSessionId: (provider: CodingProvider) => string | null;
  signal: AbortSignal;
  onSessionId: (provider: CodingProvider, sessionId: string) => void;
  onProviderChange: (provider: CodingProvider, reason?: string) => void;
  selectedModel?: string;
  workspaceContext: string;
  agentOptions?: CodingAgentOptions;
  antigravityAccountEnvironment?: NodeJS.ProcessEnv;
}): AsyncGenerator<AdapterEvent> {
  const providers: CodingProvider[] = args.agentOptions?.requireSpecialistRuntime
    ? args.preferredProvider === 'ollama'
      ? [] // An explicit Ollama selection cannot silently become a cloud specialist run.
      : orderedProviders(args.preferredProvider).filter(provider => provider === 'codex' || provider === 'antigravity')
    : args.preferredProvider === 'ollama'
      ? ['ollama'] // Explicit local-model test selection must never silently switch to a cloud provider.
      : orderedProviders(args.preferredProvider).filter(provider => provider !== 'ollama' || args.agentOptions?.allowLocalFallback === true);
  const failures: string[] = [];
  let previousFailure = '';

  for (const provider of providers) {
    if (args.signal.aborted) throw new DOMException('Run cancelled', 'AbortError');
    const cooldown = getProviderCooldown(provider);
    if (cooldown) {
      const reason = `${provider} quota/auth cooldown until ${cooldown.toLocaleString()}.`;
      failures.push(reason);
      previousFailure = reason;
      continue;
    }
    if (!(await providerAvailable(provider))) {
      const reason = provider === 'ollama'
        ? 'Local Ollama server or selected model is unavailable.'
        : provider === 'cloudflare-workers-ai'
          ? 'Cloudflare Workers AI is not connected or is unavailable.'
        : provider === 'gemini-cli' && !hasGeminiApiKey()
          ? 'Gemini CLI is installed, but headless mode needs a GEMINI_API_KEY from Google AI Studio.'
          : `${provider} CLI is not installed or is not available on PATH.`;
      failures.push(reason);
      previousFailure = reason;
      continue;
    }

    args.onProviderChange(provider, previousFailure || undefined);
    let mayHaveChangedFiles = false;
    try {
      const sessionId = args.getSessionId(provider);
      const stream = provider === 'codex'
        ? runCodexAdapter(args.prompt, args.workingDirectory, sessionId, args.signal, id => args.onSessionId(provider, id), args.selectedModel, args.workspaceContext, args.agentOptions)
        : provider === 'antigravity'
          ? runAntigravityAdapter(args.prompt, args.workingDirectory, sessionId, args.signal, id => args.onSessionId(provider, id), { ...args.agentOptions, model: args.selectedModel || args.agentOptions?.model }, args.workspaceContext, args.antigravityAccountEnvironment || getActiveAntigravityAccountEnvironment())
          : provider === 'cloudflare-workers-ai'
            ? runCloudflareWorkersAIAdapter(args.prompt, args.signal, args.workspaceContext, args.agentOptions?.taskHandoffId)
          : provider === 'gemini-cli'
            ? runGeminiCliAdapter(args.prompt, args.workingDirectory, sessionId, args.signal, id => args.onSessionId(provider, id))
            : runOllamaAdapter(args.prompt, args.signal);

      for await (const event of stream) {
        if (event.kind === 'file_change' || (event.kind === 'command' && commandMayMutate(String((event.payload as { command?: unknown }).command || '')))) mayHaveChangedFiles = true;
        yield event;
      }
      markProviderSuccess(provider);
      return;
    } catch (error) {
      if (args.signal.aborted || (error instanceof Error && error.name === 'AbortError')) throw new DOMException('Run cancelled', 'AbortError');
      const message = error instanceof Error ? error.message : String(error);
      const failureKind = classifyProviderFailure(message);
      if (!failureKind) throw error;
      const cooldownUntil = markProviderUnavailable(provider, message, failureKind);
      const reason = failureKind === 'quota' ? 'free quota is exhausted' : failureKind === 'auth' ? 'needs authentication' : 'is temporarily unavailable';
      const summary = `${provider} ${reason}; cooling down until ${cooldownUntil.toLocaleString()}.`;
      failures.push(summary);
      previousFailure = summary;
      if (mayHaveChangedFiles) {
        throw new Error(`${summary} The agent had already started project operations, so MycoMind stopped rather than risk a second agent duplicating or conflicting with partial changes. Inspect the checkpoint before retrying.`);
      }
      // The provider-change callback publishes the switch to the active run/conversation UI.
    }
  }

  throw new Error(`No configured coding agent is currently available. ${failures.join(' ')} Complete any required sign-in, wait for a transient provider recovery or quota refresh, then retry.`);
}
