import { describe, it, expect, vi } from 'vitest';
import { SqliteSaver } from '@langchain/langgraph-checkpoint-sqlite';
import { buildApprovalGate, Command } from './agent-approval-gate';

const { lookup } = vi.hoisted(() => ({ lookup: vi.fn() }));
vi.mock('./approval-store', () => ({ getToolApproval: lookup }));

describe('approval graph gate', () => {
  it('pauses and reads the authoritative decision on resume', async () => {
    const saver = SqliteSaver.fromConnString(':memory:');
    try {
      const graph = buildApprovalGate(saver);
      const config = { configurable: { thread_id: 'approval-test' }, durability: 'sync' as const };
      lookup.mockReturnValue({ id: 'a', status: 'pending', tool_name: 'example', description: 'Review action' });
      const paused = await graph.invoke({ approvalId: 'a' }, config);
      expect((paused as typeof paused & { __interrupt__?: Array<{ value: unknown }> }).__interrupt__?.[0]?.value).toMatchObject({ approvalId: 'a' });
      lookup.mockReturnValue({ id: 'a', status: 'rejected' });
      const result = await graph.invoke(new Command({ resume: true }), config);
      expect(result.decision).toBe('rejected');
    } finally { saver.db.close(); }
  });
  it('does not treat a resume value as approval', async () => {
    const saver = SqliteSaver.fromConnString(':memory:');
    try {
      const graph = buildApprovalGate(saver);
      const config = { configurable: { thread_id: 'still-pending' } };
      lookup.mockReturnValue({ id: 'a', status: 'pending', tool_name: 'example', description: 'Review' });
      await graph.invoke({ approvalId: 'a' }, config);
      await expect(graph.invoke(new Command({ resume: true }), config)).rejects.toThrow('still pending');
    } finally { saver.db.close(); }
  });
});
