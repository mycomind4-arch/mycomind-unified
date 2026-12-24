import { describe, expect, it } from 'vitest';
import { describeCapabilities, searchCapabilities, resolveCapabilityReferences } from './capability-exchange';
import type { PromptPackRecord } from '../../../../packages/prompt-pack-engine/src/index';

const pack = (status: PromptPackRecord['status']): PromptPackRecord => ({
  id: 'sample', name: 'Sample', domain: 'business', status, description: 'Example',
  sourceNotes: 'Archive', workflow: [], safety: [], engineIds: ['calc'], toolNames: ['calculate']
});
describe('capability exchange metadata', () => {
  it('federates sources without mutating them or claiming activation', () => {
    const p = pack('recovered');
    const items = describeCapabilities([{ name: 'Calculator', path: 'packages/calc' }], [p]);
    expect(items.map(i => i.kind)).toEqual(['library', 'prompt-pack']);
    expect(items[1].dependencies).toEqual(['calc']);
    items[1].dependencies.push('other');
    expect(p.engineIds).toEqual(['calc']);
    expect(items.every(i => i.activation === 'not_assessed')).toBe(true);
    expect(searchCapabilities(items, 'calculate').count).toBe(1);
  });
  it('blocks incomplete sources and bounds results', () => {
    for (const status of ['pointer_only', 'review_required'] as const)
      expect(describeCapabilities([], [pack(status)])[0].activation).toBe('blocked');
    expect(searchCapabilities(describeCapabilities([], [pack('partial')]), '', 0).items).toHaveLength(1);
  });
});

describe('capability reference resolution', () => {
  it('distinguishes declared references from runtime verification', () => {
    const item = describeCapabilities([], [pack('recovered')])[0];
    const result = resolveCapabilityReferences(item, { engines: ['calc'], tools: [] });
    expect(result.dependencies).toEqual([{ id: 'calc', declared: true }]);
    expect(result.unresolved).toEqual(['tool:calculate']);
    expect(result.runtimeVerified).toBe(false);
  });
  it('does not unblock restricted sources when references exist', () => {
    const item = describeCapabilities([], [pack('pointer_only')])[0];
    expect(resolveCapabilityReferences(item, { engines: ['calc'], tools: ['calculate'] }).activation).toBe('blocked');
  });
});
