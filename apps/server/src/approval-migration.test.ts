import { afterAll, expect, it } from 'vitest';
import Database from 'better-sqlite3';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { rm } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';

const path = join(tmpdir(), 'mycomind-approval-migration-' + randomUUID() + '.sqlite');
const old = new Database(path);
old.exec(`
CREATE TABLE tool_approvals (
 id TEXT PRIMARY KEY, tool_name TEXT NOT NULL, risk TEXT NOT NULL CHECK(risk IN ('medium','high')),
 description TEXT NOT NULL, reason TEXT NOT NULL, args_json TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('pending','approved','rejected','executing','executed','failed','expired')),
 requested_at TEXT NOT NULL, expires_at TEXT NOT NULL, decided_at TEXT, executed_at TEXT,
 result_json TEXT, error TEXT
);
CREATE INDEX idx_tool_approvals_status_requested ON tool_approvals(status, requested_at DESC);
INSERT INTO tool_approvals VALUES ('legacy','example','medium','description','reason','{}','executed','2026-01-01','2099-01-01',NULL,NULL,'{"ok":true}',NULL);
`);
old.close();
process.env.MYCOMIND_APPROVAL_DB = path;
const store = await import('./approval-store');

it('upgrades the legacy approval constraint while preserving history', () => {
  expect(store.getToolApproval('legacy')).toMatchObject({ status: 'executed', result_json: '{"ok":true}' });
  const row = store.createToolApproval({ toolName: 'example', risk: 'medium', description: 'Check', reason: 'Test', args: {} });
  expect(store.transitionToolApproval(row.id, 'pending', 'approved')).toBe(true);
  expect(store.transitionToolApproval(row.id, 'approved', 'executing')).toBe(true);
  store.finishToolApproval(row.id, 'cancelled', { status: 'cancelled' });
  expect(store.getToolApproval(row.id)?.status).toBe('cancelled');
});

afterAll(async () => {
  store.approvalDb.close();
  await Promise.all([path, path + '-wal', path + '-shm'].map(file => rm(file, { force: true })));
});
