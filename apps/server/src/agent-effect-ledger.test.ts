import { describe, it, expect } from 'vitest';
import Database from 'better-sqlite3';
import { createEffectLedger, effectFingerprint } from './agent-effect-ledger';

describe('durable effect ledger', () => {
  it('claims once, returns completed results, and rejects mismatched identity', () => {
    const db = new Database(':memory:');
    try {
      const ledger = createEffectLedger(db);
      const hash = effectFingerprint('{"a":1}');
      expect(ledger.claim('key', 'project', hash)).toEqual({ kind: 'execute' });
      expect(ledger.claim('key', 'project', hash).kind).toBe('blocked');
      ledger.complete('key', { ok: true });
      expect(ledger.claim('key', 'project', hash)).toEqual({ kind: 'completed', result: { ok: true } });
      expect(ledger.claim('key', 'other', hash).kind).toBe('blocked');
      expect(ledger.claim('key', 'project', effectFingerprint('different')).kind).toBe('blocked');
      expect(() => ledger.complete('key', null)).toThrow();
    } finally { db.close(); }
  });
  it('never retries an uncertain effect automatically', () => {
    const db = new Database(':memory:');
    try {
      const ledger = createEffectLedger(db);
      ledger.claim('key', 'scope', 'hash');
      expect(ledger.markUncertain('key')).toBe(true);
      expect(ledger.claim('key', 'scope', 'hash').kind).toBe('blocked');
      expect(() => ledger.complete('key', null)).toThrow();
    } finally { db.close(); }
  });
});
