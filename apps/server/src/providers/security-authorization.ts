import { randomUUID } from 'node:crypto';
import { isIP } from 'node:net';
import { sqlite } from '../db/index';

sqlite.exec(`
  CREATE TABLE IF NOT EXISTS security_target_authorizations (
    id TEXT PRIMARY KEY,
    target TEXT NOT NULL,
    ports_json TEXT NOT NULL,
    tools_json TEXT NOT NULL,
    active_scan_approved INTEGER NOT NULL CHECK(active_scan_approved IN (0,1)),
    approved_by TEXT NOT NULL,
    approved_at TEXT NOT NULL,
    starts_at TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    max_duration_seconds INTEGER NOT NULL,
    max_rate INTEGER NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    revoked_at TEXT
  );
  CREATE INDEX IF NOT EXISTS idx_security_auth_target_window
    ON security_target_authorizations(target, starts_at, expires_at, revoked_at);
  CREATE TABLE IF NOT EXISTS security_execution_events (
    id TEXT PRIMARY KEY,
    authorization_id TEXT,
    tool TEXT NOT NULL,
    target TEXT NOT NULL,
    status TEXT NOT NULL,
    started_at TEXT NOT NULL,
    ended_at TEXT,
    detail_json TEXT NOT NULL DEFAULT '{}'
  );
  CREATE INDEX IF NOT EXISTS idx_security_events_started
    ON security_execution_events(started_at DESC);
`);

const LAB_HOST = '127.0.0.1';
const LAB_PORTS = new Set([18080, 18443, 18081, 18444]);
const LAB_TOOLS = new Set(['nmap', 'site', 'browser', 'testssl']);
const APPROVAL_PHRASE = 'APPROVE MYCOMIND LAB SCANS';

type AuthorizationRow = {
  id: string;
  target: string;
  ports_json: string;
  tools_json: string;
  active_scan_approved: number;
  approved_by: string;
  approved_at: string;
  starts_at: string;
  expires_at: string;
  max_duration_seconds: number;
  max_rate: number;
  notes: string;
  revoked_at: string | null;
};

function present(row: AuthorizationRow) {
  return {
    id: row.id,
    target: row.target,
    ports: JSON.parse(row.ports_json) as number[],
    tools: JSON.parse(row.tools_json) as string[],
    activeScanApproved: row.active_scan_approved === 1,
    approvedBy: row.approved_by,
    approvedAt: row.approved_at,
    startsAt: row.starts_at,
    expiresAt: row.expires_at,
    maxDurationSeconds: row.max_duration_seconds,
    maxRate: row.max_rate,
    notes: row.notes,
    revokedAt: row.revoked_at
  };
}

export function listSecurityAuthorizations() {
  const rows = sqlite.prepare('SELECT * FROM security_target_authorizations ORDER BY approved_at DESC LIMIT 50').all() as AuthorizationRow[];
  return rows.map(present);
}

export function approveSecurityLabScope(input: Record<string, unknown>) {
  const target = String(input.target || '').trim();
  if (target !== LAB_HOST || isIP(target) !== 4) throw new Error('This validation workflow only authorizes the exact loopback lab host 127.0.0.1.');
  if (input.confirmation !== APPROVAL_PHRASE || input.activeScanApproved !== true) {
    throw new Error('Explicit active-scan approval is required. Confirm the lab scope in the Security Workbench.');
  }
  const ports = Array.isArray(input.ports) ? [...new Set(input.ports.map(Number))] : [];
  if (!ports.length || ports.some(port => !Number.isInteger(port) || !LAB_PORTS.has(port))) {
    throw new Error('Only the four documented Security Lab ports can be authorized.');
  }
  const tools = Array.isArray(input.tools) ? [...new Set(input.tools.map(String))] : [];
  if (!tools.length || tools.some(tool => !LAB_TOOLS.has(tool))) throw new Error('Only Nmap, passive site inspection and the isolated Security Browser can be authorized for this lab.');
  const now = new Date();
  const startsAt = now.toISOString();
  const expiresAt = new Date(now.getTime() + 2 * 60 * 60 * 1000).toISOString();
  const id = randomUUID();
  const notes = 'Owner-approved isolated MyCoMind Security Lab scope; loopback only; no external destinations.';
  sqlite.prepare(`
    INSERT INTO security_target_authorizations
      (id,target,ports_json,tools_json,active_scan_approved,approved_by,approved_at,starts_at,expires_at,max_duration_seconds,max_rate,notes)
    VALUES (?,?,?,?,1,?,?,?,?,90,10,?)
  `).run(id, target, JSON.stringify(ports), JSON.stringify(tools), 'local owner via Security Workbench', startsAt, startsAt, expiresAt, notes);
  return present(sqlite.prepare('SELECT * FROM security_target_authorizations WHERE id=?').get(id) as AuthorizationRow);
}

export function requireSecurityAuthorization(target: string, port: number, tool: string, active: boolean) {
  const normalized = target.trim().toLowerCase();
  const deny = (reason: string): never => {
    recordSecurityExecution({tool,target:normalized+':'+port,status:'blocked',detail:{reason,active}});
    throw new Error(reason);
  };
  if (normalized !== LAB_HOST || isIP(normalized) !== 4) return deny('Security Workbench network operations are restricted to explicitly authorized IP-literal lab targets. Hostnames, redirects to other hosts and DNS-based destinations are blocked.');
  const now = new Date().toISOString();
  const rows = sqlite.prepare(`
    SELECT * FROM security_target_authorizations
    WHERE target=? AND revoked_at IS NULL AND starts_at<=? AND expires_at>?
    ORDER BY approved_at DESC
  `).all(normalized, now, now) as AuthorizationRow[];
  const row = rows.find(item => {
    const ports = JSON.parse(item.ports_json) as number[];
    const tools = JSON.parse(item.tools_json) as string[];
    return ports.includes(port) && tools.includes(tool) && (!active || item.active_scan_approved === 1);
  });
  if (!row) return deny('No current owner-approved authorization covers this exact host, port, tool and test window. Approve the lab scope in Security Workbench first.');
  return present(row);
}

export function recordSecurityExecution(input: {
  authorizationId?: string;
  tool: string;
  target: string;
  status: 'started' | 'succeeded' | 'failed' | 'blocked' | 'partial';
  detail?: Record<string, unknown>;
}) {
  sqlite.prepare(`
    INSERT INTO security_execution_events (id,authorization_id,tool,target,status,started_at,ended_at,detail_json)
    VALUES (?,?,?,?,?,?,?,?)
  `).run(
    randomUUID(),
    input.authorizationId || null,
    input.tool,
    input.target,
    input.status,
    new Date().toISOString(),
    input.status === 'started' ? null : new Date().toISOString(),
    JSON.stringify(input.detail || {})
  );
}

export function revokeSecurityAuthorization(id: string) {
  const result = sqlite.prepare('UPDATE security_target_authorizations SET revoked_at=? WHERE id=? AND revoked_at IS NULL')
    .run(new Date().toISOString(), id);
  if (!result.changes) throw new Error('Authorization was not found or is already revoked.');
  return { revoked: true, id };
}

export function securityAuthorizationEvents() {
  return sqlite.prepare('SELECT * FROM security_execution_events ORDER BY started_at DESC LIMIT 100').all();
}

export function latestSecurityExecution(tool: string) {
  return sqlite.prepare('SELECT status,started_at,detail_json FROM security_execution_events WHERE tool=? ORDER BY started_at DESC LIMIT 1').get(tool) as {status:string;started_at:string;detail_json:string}|undefined;
}
