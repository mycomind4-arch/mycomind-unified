import { afterEach, describe, expect, it } from 'vitest';
import { sqlite } from './db';
import { buildCapabilityLearningContext, recordVerifiedCapabilityLearning, searchCapabilityLearnings } from './capability-learning';

const runIds: string[] = [];
afterEach(() => {
  for (const runId of runIds.splice(0)) sqlite.prepare('DELETE FROM capability_learnings WHERE run_id=?').run(runId);
});

describe('verified capability learning', () => {
  it('does not learn from failed or unverified work', () => {
    const runId = 'learning-failed-' + crypto.randomUUID();
    runIds.push(runId);
    expect(recordVerifiedCapabilityLearning({ projectId:'test', runId, task:'Build a stock image search provider', verificationStatus:'failed', checks:[{name:'typecheck',status:'passed'}] })).toBe(false);
    expect(searchCapabilityLearnings('stock image search')).toHaveLength(0);
  });

  it('stores a reusable pattern only after independent checks pass', () => {
    const runId = 'learning-pass-' + crypto.randomUUID();
    runIds.push(runId);
    expect(recordVerifiedCapabilityLearning({
      projectId:'test-project', runId, task:'Build a stock image search provider',
      summary:'Added a license-aware Wikimedia provider and verified its API mapping.',
      reusableAssets:['apps/server/src/web-search.ts'],
      verificationStatus:'verified',
      checks:[{name:'provider mapping tests',status:'passed'},{name:'typecheck',status:'passed'}]
    })).toBe(true);
    expect(searchCapabilityLearnings('stock image search')[0]?.reusableAssets).toContain('apps/server/src/web-search.ts');
    expect(buildCapabilityLearningContext('Wikimedia stock image')).toContain('VERIFIED CAPABILITY LEARNINGS');
  });

  it('redacts credentials and deduplicates a run', () => {
    const runId = 'learning-redact-' + crypto.randomUUID();
    runIds.push(runId);
    const input = { projectId:'test', runId, task:'Integrate provider using sk-12345678901234567890 and user@example.com', verificationStatus:'verified', checks:[{name:'tests',status:'passed'}] };
    expect(recordVerifiedCapabilityLearning(input)).toBe(true);
    expect(recordVerifiedCapabilityLearning(input)).toBe(false);
    const result = searchCapabilityLearnings('integrate provider')[0];
    expect(result?.task).not.toContain('sk-12345678901234567890');
    expect(result?.task).not.toContain('user@example.com');
  });
});
