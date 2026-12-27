import type Database from 'better-sqlite3';
import { createHash } from 'node:crypto';

export type EffectStatus = 'started' | 'completed' | 'uncertain';
export type EffectRecord = { key: string; scope: string; fingerprint: string; status: EffectStatus; result_json: string | null; updated_at: string };
export type EffectClaim = { kind: 'execute' } | { kind: 'completed'; result: unknown } | { kind: 'blocked'; reason: string };

/** Durable, fail-closed ledger. A started action is never automatically retried:
 * the external side effect may have happened before the process stopped. */
export function createEffectLedger(db: Database.Database) {
  db.exec(`CREATE TABLE IF NOT EXISTS agent_effect_ledger (
    key TEXT PRIMARY KEY, scope TEXT NOT NULL, fingerprint TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('started','completed','uncertain')),
    result_json TEXT, updated_at TEXT NOT NULL
  )`);
  const get = (key: string) => db.prepare('SELECT * FROM agent_effect_ledger WHERE key=?').get(key) as EffectRecord | undefined;
  const claim = db.transaction((key: string, scope: string, fingerprint: string): EffectClaim => {
    if (!key || !scope || !fingerprint) throw new Error('Effect identity is required.');
    const existing = get(key);
    if (existing) {
      if (existing.scope !== scope || existing.fingerprint !== fingerprint) return { kind: 'blocked', reason: 'Effect identity mismatch.' };
      if (existing.status === 'completed') return { kind: 'completed', result: existing.result_json === null ? null : JSON.parse(existing.result_json) };
      return { kind: 'blocked', reason: 'Previous execution may have had side effects; reconcile before retrying.' };
    }
    db.prepare("INSERT INTO agent_effect_ledger (key,scope,fingerprint,status,updated_at) VALUES (?,?,?,'started',?)")
      .run(key, scope, fingerprint, new Date().toISOString());
    return { kind: 'execute' };
  });
  function complete(key: string, result: unknown) {
    const json = JSON.stringify(result ?? null);
    if (json === undefined) throw new Error('Effect result must be JSON serializable.');
    const changed = db.prepare("UPDATE agent_effect_ledger SET status='completed',result_json=?,updated_at=? WHERE key=? AND status='started'")
      .run(json, new Date().toISOString(), key).changes;
    if (changed !== 1) throw new Error('Effect is not in started state.');
  }
  function markUncertain(key: string) {
    return db.prepare("UPDATE agent_effect_ledger SET status='uncertain',updated_at=? WHERE key=? AND status='started'")
      .run(new Date().toISOString(), key).changes === 1;
  }
  return { get, claim: (key: string, scope: string, fingerprint: string) => claim.immediate(key, scope, fingerprint), complete, markUncertain };
}

/** Fingerprint exact serialized arguments; callers must reuse the same bytes on retry. */
export function effectFingerprint(serializedArgs: string) {
  return createHash('sha256').update(serializedArgs).digest('hex');
}
