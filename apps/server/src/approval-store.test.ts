import { afterAll, describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { rm } from 'node:fs/promises';

process.env.MYCOMIND_APPROVAL_DB = join(tmpdir(), 'mycomind-approval-store-test-' + process.pid + '.sqlite');
const store = await import('./approval-store');

describe('one-time tool approval store', () => {
  it('records the exact tool, risk, reason and arguments as pending', () => {
    const row = store.createToolApproval({ toolName: 'example_modify', risk: 'medium', description: 'Modify an example record.', reason: 'The user requested this exact update.', args: { id: 'abc', value: 4 } });
    expect(row.status).toBe('pending');
    expect(JSON.parse(row.args_json)).toEqual({ id: 'abc', value: 4 });
    expect(store.listToolApprovals('pending')).toHaveLength(1);
  });

  it('allows a single pending-to-approved-to-executing-to-executed transition', () => {
    const row = store.createToolApproval({ toolName: 'example_publish', risk: 'high', description: 'Publish content.', reason: 'The user requested publication.', args: { draftId: 'draft-1' } });
    expect(store.transitionToolApproval(row.id, 'pending', 'approved', true)).toBe(true);
    expect(store.transitionToolApproval(row.id, 'pending', 'approved', true)).toBe(false);
    expect(store.transitionToolApproval(row.id, 'approved', 'executing')).toBe(true);
    expect(store.transitionToolApproval(row.id, 'approved', 'executing')).toBe(false);
    store.finishToolApproval(row.id, 'executed', { published: true });
    const finished = store.getToolApproval(row.id)!;
    expect(finished.status).toBe('executed');
    expect(JSON.parse(finished.result_json!)).toEqual({ published: true });
  });

  it('does not allow a rejected request to be executed', () => {
    const row = store.createToolApproval({ toolName: 'example_delete', risk: 'high', description: 'Delete a record.', reason: 'The user explicitly requested deletion.', args: { id: 'abc' } });
    expect(store.transitionToolApproval(row.id, 'pending', 'rejected', true)).toBe(true);
    expect(store.transitionToolApproval(row.id, 'approved', 'executing')).toBe(false);
    expect(store.getToolApproval(row.id)?.status).toBe('rejected');
  });

  it('expires requests and refuses transitions after expiry', () => {
    const row = store.createToolApproval({ toolName: 'example_action', risk: 'medium', description: 'Run an action.', reason: 'The action was requested.', args: {} });
    store.approvalDb.prepare('UPDATE tool_approvals SET expires_at=? WHERE id=?').run(new Date(Date.now()-1000).toISOString(), row.id);
    store.expireToolApproval(row.id);
    expect(store.getToolApproval(row.id)?.status).toBe('expired');
    expect(store.transitionToolApproval(row.id, 'pending', 'approved', true)).toBe(false);
  });
});

afterAll(async () => {
  store.approvalDb.close();
  const file = process.env.MYCOMIND_APPROVAL_DB!;
  await Promise.all([rm(file,{force:true}),rm(file+'-wal',{force:true}),rm(file+'-shm',{force:true})]);
});
