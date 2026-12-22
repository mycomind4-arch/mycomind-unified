import './config/paths';
import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { homedir } from 'node:os';
import { randomUUID } from 'node:crypto';

export type ToolApprovalStatus = 'pending'|'approved'|'rejected'|'executing'|'executed'|'failed'|'cancelled'|'expired';
export type ToolApproval = {
  id: string; tool_name: string; risk: 'medium'|'high'; description: string; reason: string;
  args_json: string; status: ToolApprovalStatus; requested_at: string; expires_at: string;
  decided_at: string|null; executed_at: string|null; result_json: string|null; error: string|null;
};
const dbPath = resolve(process.env.MYCOMIND_APPROVAL_DB || resolve(process.env.MYCOMIND_HOME || resolve(homedir(), '.mycomind'), 'approvals.sqlite'));
mkdirSync(dirname(dbPath), { recursive: true });
export const approvalDb = new Database(dbPath);
// Install the busy handler before changing journal mode: several MycoMind
// workers may initialize the same local approval database simultaneously.
approvalDb.pragma('busy_timeout = 10000');
try {
  approvalDb.pragma('journal_mode = WAL');
} catch (error) {
  const code = (error as { code?: string }).code;
  // A concurrent process may already be changing/using the journal. SQLite's
  // rollback journal remains safe; only transient lock errors are tolerated.
  if (code !== 'SQLITE_BUSY' && code !== 'SQLITE_LOCKED') throw error;
}
approvalDb.exec(`
CREATE TABLE IF NOT EXISTS tool_approvals (
  id TEXT PRIMARY KEY, tool_name TEXT NOT NULL, risk TEXT NOT NULL CHECK(risk IN ('medium','high')),
  description TEXT NOT NULL, reason TEXT NOT NULL, args_json TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('pending','approved','rejected','executing','executed','failed','cancelled','expired')),
  requested_at TEXT NOT NULL, expires_at TEXT NOT NULL, decided_at TEXT, executed_at TEXT,
  result_json TEXT, error TEXT
);
CREATE INDEX IF NOT EXISTS idx_tool_approvals_status_requested ON tool_approvals(status, requested_at DESC);
`);

// Upgrade the original CHECK constraint without discarding approval history.
// The transaction serializes concurrent startup migrations.
approvalDb.transaction(() => {
  const schema = approvalDb.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='tool_approvals'").get() as { sql: string };
  if (schema.sql.includes("'cancelled'")) return;
  approvalDb.exec(`
    ALTER TABLE tool_approvals RENAME TO tool_approvals_legacy;
    CREATE TABLE tool_approvals (
      id TEXT PRIMARY KEY, tool_name TEXT NOT NULL, risk TEXT NOT NULL CHECK(risk IN ('medium','high')),
      description TEXT NOT NULL, reason TEXT NOT NULL, args_json TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('pending','approved','rejected','executing','executed','failed','cancelled','expired')),
      requested_at TEXT NOT NULL, expires_at TEXT NOT NULL, decided_at TEXT, executed_at TEXT,
      result_json TEXT, error TEXT
    );
    INSERT INTO tool_approvals SELECT * FROM tool_approvals_legacy;
    DROP TABLE tool_approvals_legacy;
    CREATE INDEX IF NOT EXISTS idx_tool_approvals_status_requested ON tool_approvals(status, requested_at DESC);
  `);
}).immediate();

export function createToolApproval(input: { toolName: string; risk: 'medium'|'high'; description: string; reason: string; args: Record<string, unknown> }) {
  const argsJson = JSON.stringify(input.args);
  if (Buffer.byteLength(argsJson, 'utf8') > 100_000) throw new Error('Tool arguments exceed the 100 KB approval limit.');
  const id = randomUUID();
  const requestedAt = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  approvalDb.prepare('INSERT INTO tool_approvals (id,tool_name,risk,description,reason,args_json,status,requested_at,expires_at) VALUES (?,?,?,?,?,?,?,?,?)')
    .run(id, input.toolName, input.risk, input.description.slice(0, 1000), input.reason.slice(0, 1000), argsJson, 'pending', requestedAt, expiresAt);
  return getToolApproval(id)!;
}
export function getToolApproval(id: string): ToolApproval | undefined {
  return approvalDb.prepare('SELECT * FROM tool_approvals WHERE id=?').get(id) as ToolApproval|undefined;
}
export function listToolApprovals(status = 'pending', limit = 100) {
  if (status !== 'all' && !['pending','approved','rejected','executing','executed','failed','cancelled','expired'].includes(status)) throw new Error('Invalid approval status.');
  const rows = status === 'all'
    ? approvalDb.prepare('SELECT * FROM tool_approvals ORDER BY requested_at DESC LIMIT ?').all(Math.max(1, Math.min(limit, 200)))
    : approvalDb.prepare('SELECT * FROM tool_approvals WHERE status=? ORDER BY requested_at DESC LIMIT ?').all(status, Math.max(1, Math.min(limit, 200)));
  return (rows as ToolApproval[]).map(row => ({ ...row, args: JSON.parse(row.args_json) as Record<string, unknown>, result: row.result_json ? JSON.parse(row.result_json) : null }));
}
export function transitionToolApproval(id: string, from: ToolApprovalStatus, to: ToolApprovalStatus, decided = false) {
  const now = new Date().toISOString();
  const result = approvalDb.prepare('UPDATE tool_approvals SET status=?, decided_at=CASE WHEN ? THEN ? ELSE decided_at END WHERE id=? AND status=? AND expires_at>?')
    .run(to, decided ? 1 : 0, now, id, from, now);
  return result.changes === 1;
}
export function finishToolApproval(id: string, status: 'executed'|'failed'|'cancelled', result: unknown, error?: string) {
  const now = new Date().toISOString();
  approvalDb.prepare('UPDATE tool_approvals SET status=?, executed_at=?, result_json=?, error=? WHERE id=? AND status=?')
    .run(status, now, result === undefined ? null : JSON.stringify(result).slice(0, 200_000), error?.slice(0, 4000) || null, id, 'executing');
}
export function expireToolApproval(id: string) {
  approvalDb.prepare("UPDATE tool_approvals SET status='expired' WHERE id=? AND status='pending' AND expires_at<=?").run(id, new Date().toISOString());
}

export function failApprovedToolApproval(id: string, error: string) {
  approvalDb.prepare("UPDATE tool_approvals SET status='failed', error=? WHERE id=? AND status='approved'").run(error.slice(0, 4000), id);
}
