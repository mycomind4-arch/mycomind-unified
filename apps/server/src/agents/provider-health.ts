import { sqlite } from '../db';

export type CodingProvider = 'codex' | 'antigravity' | 'cloudflare-workers-ai' | 'gemini-cli' | 'ollama';
export type ProviderFailureKind = 'quota' | 'auth' | 'transient';

sqlite.exec(`
  CREATE TABLE IF NOT EXISTS coding_provider_health (
    provider TEXT PRIMARY KEY,
    cooldown_until TEXT,
    last_error TEXT,
    last_success_at TEXT,
    updated_at TEXT NOT NULL
  )
`);

const DEFAULT_COOLDOWN_MS: Record<CodingProvider, number> = {
  codex: 24 * 60 * 60 * 1000,
  antigravity: 7 * 24 * 60 * 60 * 1000,
  'cloudflare-workers-ai': 60 * 60 * 1000,
  'gemini-cli': 24 * 60 * 60 * 1000,
  ollama: 5 * 60 * 1000
};

export function classifyProviderFailure(message: string): ProviderFailureKind | null {
  const value = message.toLowerCase();
  if (/quota|rate limit|too many requests|resource[_\s]exhausted|usage limit|429|insufficient_quota|try again at/.test(value)) return 'quota';
  if (/authentication required|not signed in|login required|account verification is required|verify your account|not eligible|eligibility check failed|gemini_api_key|api key.*(missing|required|not set)|not authenticated|invalid api key|unauthorized|\b401\b/.test(value)) return 'auth';
  if (/econnreset|econnrefused|etimedout|ehostunreach|enetunreach|eai_again|enotfound|fetch failed|network error|socket hang up|connection reset|temporarily unavailable|service unavailable|gateway timeout|\b50[0234]\b|timed out|\btimeout\b/.test(value)) return 'transient';
  return null;
}

export function parseProviderRetryAt(message: string, now = Date.now()): Date | null {
  const match = message.match(/(?:try again at|reset(?:s)? at)\s+([A-Za-z]{3,9}\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4}\s+\d{1,2}:\d{2}\s*(?:AM|PM)(?:\s+[A-Z]{2,5})?)/i);
  if (!match) return null;
  const normalized = match[1].replace(/(\d)(st|nd|rd|th)\b/i, '$1');
  const timestamp = Date.parse(normalized);
  return Number.isFinite(timestamp) && timestamp > now ? new Date(timestamp) : null;
}

export function getProviderCooldown(provider: CodingProvider, now = Date.now()): Date | null {
  const row = sqlite.prepare('SELECT cooldown_until FROM coding_provider_health WHERE provider = ?').get(provider) as { cooldown_until: string | null } | undefined;
  if (!row?.cooldown_until) return null;
  const timestamp = Date.parse(row.cooldown_until);
  if (!Number.isFinite(timestamp) || timestamp <= now) {
    sqlite.prepare('UPDATE coding_provider_health SET cooldown_until = NULL, updated_at = ? WHERE provider = ?').run(new Date(now).toISOString(), provider);
    return null;
  }
  return new Date(timestamp);
}

export function markProviderUnavailable(provider: CodingProvider, message: string, kind: ProviderFailureKind, now = Date.now()): Date {
  const retryAt = kind === 'quota' ? parseProviderRetryAt(message, now) : null;
  const cooldownMs = kind === 'auth' ? 2 * 60 * 1000 : kind === 'transient' ? 45 * 1000 : DEFAULT_COOLDOWN_MS[provider];
  const cooldownUntil = retryAt || new Date(now + cooldownMs);
  sqlite.prepare(`
    INSERT INTO coding_provider_health (provider, cooldown_until, last_error, updated_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(provider) DO UPDATE SET cooldown_until = excluded.cooldown_until, last_error = excluded.last_error, updated_at = excluded.updated_at
  `).run(provider, cooldownUntil.toISOString(), message.slice(0, 2000), new Date(now).toISOString());
  return cooldownUntil;
}

export type ProviderHealthSnapshot = {
  provider: CodingProvider;
  cooldownUntil: string | null;
  lastError: string | null;
  lastSuccessAt: string | null;
};

export function getProviderHealth(provider: CodingProvider, now = Date.now()): ProviderHealthSnapshot {
  const cooldown = getProviderCooldown(provider, now);
  const row = sqlite.prepare('SELECT last_error, last_success_at FROM coding_provider_health WHERE provider = ?').get(provider) as { last_error: string | null; last_success_at: string | null } | undefined;
  return {
    provider,
    cooldownUntil: cooldown ? cooldown.toISOString() : null,
    lastError: row?.last_error || null,
    lastSuccessAt: row?.last_success_at || null
  };
}

export function listProviderHealth(now = Date.now()): Record<CodingProvider, ProviderHealthSnapshot> {
  return {
    codex: getProviderHealth('codex', now),
    antigravity: getProviderHealth('antigravity', now),
    'cloudflare-workers-ai': getProviderHealth('cloudflare-workers-ai', now),
    'gemini-cli': getProviderHealth('gemini-cli', now),
    ollama: getProviderHealth('ollama', now)
  };
}

export function clearProviderCooldown(provider: CodingProvider): void {
  sqlite.prepare('UPDATE coding_provider_health SET cooldown_until = NULL, updated_at = ? WHERE provider = ?').run(new Date().toISOString(), provider);
}

export function markProviderSuccess(provider: CodingProvider): void {
  const now = new Date().toISOString();
  sqlite.prepare(`
    INSERT INTO coding_provider_health (provider, cooldown_until, last_error, last_success_at, updated_at)
    VALUES (?, NULL, NULL, ?, ?)
    ON CONFLICT(provider) DO UPDATE SET cooldown_until = NULL, last_error = NULL, last_success_at = excluded.last_success_at, updated_at = excluded.updated_at
  `).run(provider, now, now);
}
