import { afterEach, describe, expect, it } from 'vitest';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { grantApprovedFilesystemRoot, revokeApprovedFilesystemRoot, inspectApprovedDeletion } from './local-filesystem';
import { createToolApproval, getToolApproval } from '../approval-store';
import { approveAndExecute, rejectApproval } from '../approval-manager';

let dir = '', rootId = '';
afterEach(async () => {
  if (rootId) revokeApprovedFilesystemRoot(rootId);
  if (dir) await rm(dir, { recursive: true, force: true });
  dir = ''; rootId = '';
});
async function fixture() {
  dir = await mkdtemp(join(tmpdir(), 'myco-delete-'));
  rootId = (await grantApprovedFilesystemRoot(dir, 'read-write')).id;
  await writeFile(join(dir, 'draft.txt'), 'original');
  const snapshot = await inspectApprovedDeletion(rootId, 'draft.txt');
  return createToolApproval({ toolName: 'mycomind_filesystem_delete_file', risk: 'high', description: 'Delete draft.txt', reason: 'Owner requested cleanup', args: snapshot });
}
describe('native file deletion approval', () => {
  it('does not delete until approved and cannot replay', async () => {
    const approval = await fixture();
    expect(await readFile(join(dir, 'draft.txt'), 'utf8')).toBe('original');
    await approveAndExecute(approval.id);
    expect(getToolApproval(approval.id)?.status).toBe('executed');
    await expect(readFile(join(dir, 'draft.txt'))).rejects.toThrow();
    await expect(approveAndExecute(approval.id)).rejects.toThrow();
  });
  it('preserves rejected and changed files', async () => {
    const approval = await fixture();
    await writeFile(join(dir, 'draft.txt'), 'changed content');
    await expect(approveAndExecute(approval.id)).rejects.toThrow('changed');
    expect(await readFile(join(dir, 'draft.txt'), 'utf8')).toBe('changed content');
    const snapshot = await inspectApprovedDeletion(rootId, 'draft.txt');
    const second = createToolApproval({ toolName: 'mycomind_filesystem_delete_file', risk: 'high', description: 'Delete draft', reason: 'Owner requested cleanup', args: snapshot });
    rejectApproval(second.id);
    await expect(approveAndExecute(second.id)).rejects.toThrow();
    expect(await readFile(join(dir, 'draft.txt'), 'utf8')).toBe('changed content');
  });
  it('requires write access and rejects traversal', async () => {
    await fixture();
    await expect(inspectApprovedDeletion(rootId, '../draft.txt')).rejects.toThrow();
    await grantApprovedFilesystemRoot(dir, 'read');
    await expect(inspectApprovedDeletion(rootId, 'draft.txt')).rejects.toThrow('read-only');
  });
});
