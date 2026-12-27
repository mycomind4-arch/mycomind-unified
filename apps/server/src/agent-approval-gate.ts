import { StateGraph, StateSchema, START, END, interrupt, Command } from '@langchain/langgraph';
import { z } from 'zod/v4';
import type { SqliteSaver } from '@langchain/langgraph-checkpoint-sqlite';
import { getToolApproval } from './approval-store';

const State = new StateSchema({
  approvalId: z.string(),
  decision: z.enum(['waiting', 'approved', 'rejected']).default('waiting')
});

/** A resumable observation gate, not an action executor. The approval manager
 * remains authoritative. Resuming the graph cannot grant permission. */
export function buildApprovalGate(checkpointer: SqliteSaver) {
  return new StateGraph(State)
    .addNode('review', state => {
      const row = getToolApproval(state.approvalId);
      if (!row) throw new Error('Approval not found.');
      if (row.status === 'pending') {
        interrupt({ approvalId: row.id, toolName: row.tool_name, description: row.description });
      }
      // Read again on resume: the owner must have decided through the approval manager.
      const current = getToolApproval(state.approvalId);
      if (!current || current.status === 'pending') throw new Error('Approval is still pending.');
      return { decision: (['approved', 'executing', 'executed'].includes(current.status) ? 'approved' : 'rejected') as 'approved' | 'rejected' };
    })
    .addEdge(START, 'review').addEdge('review', END)
    .compile({ checkpointer });
}

export { Command };
