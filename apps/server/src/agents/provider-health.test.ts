import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import { rmSync } from 'node:fs';

const tempHome = vi.hoisted(() => {
  const base = (process.env.TMPDIR || '/tmp').replace(/\/$/, '');
  const dir = `${base}/mycomind-provider-health-test-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  process.env.MYCOMIND_HOME = dir;
  process.env.MYCOMIND_DB_PATH = `${dir}/db.sqlite`;
  return dir;
});

import { sqlite } from '../db';
import {
  classifyProviderFailure,
  getProviderCooldown,
  listProviderHealth,
  markProviderSuccess,
  markProviderUnavailable,
  parseProviderRetryAt
} from './provider-health';

afterEach(() => {
  sqlite.prepare("DELETE FROM coding_provider_health WHERE provider IN ('codex','antigravity','gemini-cli','ollama')").run();
});
afterAll(() => {
  rmSync(tempHome, { recursive: true, force: true });
});

describe('coding provider failover health', () => {
  it('recognizes quota exhaustion and authentication failures', () => {
    expect(classifyProviderFailure("You've hit your usage limit. Try again later.")).toBe('quota');
    expect(classifyProviderFailure('API error: 429 - Resource exhausted')).toBe('quota');
    expect(classifyProviderFailure('gRPC status RESOURCE_EXHAUSTED')).toBe('quota');
    expect(classifyProviderFailure('Account verification is required for your personal plan.')).toBe('auth');
    expect(classifyProviderFailure('Eligibility check failed: your current account is not eligible for Antigravity. Verify your account.')).toBe('auth');
    expect(classifyProviderFailure('Unexpected syntax error')).toBeNull();
    expect(classifyProviderFailure('ECONNRESET: socket hang up')).toBe('transient');
    expect(classifyProviderFailure('HTTP 503 Service Unavailable')).toBe('transient');
  });

  it('parses an explicit provider quota reset time', () => {
    const retryAt = parseProviderRetryAt("You've hit your usage limit. Try again at Dec 31st, 2026 2:28 PM.");
    expect(retryAt).toBeInstanceOf(Date);
    expect(retryAt!.getFullYear()).toBe(2026);
    expect(retryAt!.getMonth()).toBe(11);
    expect(retryAt!.getDate()).toBe(31);
  });

  it('uses a short bounded cooldown for transient provider failures', () => {
    const now = Date.now();
    const until = markProviderUnavailable('gemini-cli', 'ECONNRESET', 'transient', now);
    expect(until.getTime()).toBe(now + 45_000);
    expect(getProviderCooldown('gemini-cli', now)).toEqual(until);
  });

  it('persists provider cooldowns and clears them after a successful run', () => {
    const until = markProviderUnavailable('codex', '429 quota exceeded', 'quota');
    expect(until.getTime()).toBeGreaterThan(Date.now());
    expect(getProviderCooldown('codex')).toBeInstanceOf(Date);
    const snapshot = listProviderHealth();
    expect(snapshot.codex.cooldownUntil).toBeTruthy();
    expect(snapshot.codex.lastError).toContain('429');
    markProviderSuccess('codex');
    expect(getProviderCooldown('codex')).toBeNull();
    expect(listProviderHealth().codex.lastSuccessAt).toBeTruthy();
  });
});
