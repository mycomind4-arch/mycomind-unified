import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

describe('Security Workbench target authorization', () => {
  let directory = '';
  let sqlite: any;
  let api: typeof import('./security-authorization');

  beforeAll(async () => {
    directory = mkdtempSync(join(tmpdir(), 'mycomind-security-auth-'));
    process.env.MYCOMIND_DB_PATH = join(directory, 'security-test.sqlite');
    process.env.MYCOMIND_PROJECTS_ROOT = join(directory, 'projects');
    vi.resetModules();
    api = await import('./security-authorization');
    const database = await import('../db/index');
    sqlite = database.sqlite;
  });

  afterAll(() => {
    sqlite?.close();
    delete process.env.MYCOMIND_DB_PATH;
    delete process.env.MYCOMIND_PROJECTS_ROOT;
    if (directory) rmSync(directory, { recursive: true, force: true });
  });

  beforeEach(() => {
    sqlite.prepare('DELETE FROM security_execution_events').run();
    sqlite.prepare('DELETE FROM security_target_authorizations').run();
  });

  const approval = () => api.approveSecurityLabScope({
    target: '127.0.0.1',
    ports: [18080, 18443, 18081, 18444],
    tools: ['nmap', 'site', 'browser', 'testssl'],
    activeScanApproved: true,
    confirmation: 'APPROVE MYCOMIND LAB SCANS'
  });

  it('fails closed and records blocked attempts when no target authorization exists', () => {
    expect(() => api.requireSecurityAuthorization('127.0.0.1', 18080, 'nmap', true)).toThrow(/No current owner-approved authorization/);
    expect(api.securityAuthorizationEvents()).toHaveLength(1);
    expect((api.securityAuthorizationEvents()[0] as any).status).toBe('blocked');
  });

  it('requires an explicit active-scan approval phrase', () => {
    expect(() => api.approveSecurityLabScope({
      target: '127.0.0.1',
      ports: [18080],
      tools: ['nmap'],
      activeScanApproved: true,
      confirmation: 'yes'
    })).toThrow(/Explicit active-scan approval is required/);
  });

  it('rejects hostnames, other IPs, and non-lab ports', () => {
    expect(() => api.approveSecurityLabScope({ target: 'localhost', ports: [18080], tools: ['nmap'], activeScanApproved: true, confirmation: 'APPROVE MYCOMIND LAB SCANS' })).toThrow(/exact loopback lab host/);
    expect(() => api.approveSecurityLabScope({ target: '192.168.1.10', ports: [18080], tools: ['nmap'], activeScanApproved: true, confirmation: 'APPROVE MYCOMIND LAB SCANS' })).toThrow(/exact loopback lab host/);
    expect(() => api.approveSecurityLabScope({ target: '127.0.0.1', ports: [22], tools: ['nmap'], activeScanApproved: true, confirmation: 'APPROVE MYCOMIND LAB SCANS' })).toThrow(/four documented Security Lab ports/);
  });

  it('persists and enforces exact host, port, tool and active-scan scope', () => {
    const created = approval();
    expect(created.target).toBe('127.0.0.1');
    expect(created.activeScanApproved).toBe(true);
    expect(api.listSecurityAuthorizations()).toHaveLength(1);
    expect(api.requireSecurityAuthorization('127.0.0.1', 18080, 'nmap', true).id).toBe(created.id);
    expect(api.requireSecurityAuthorization('127.0.0.1', 18443, 'testssl', true).id).toBe(created.id);
    expect(api.requireSecurityAuthorization('127.0.0.1', 18444, 'site', false).id).toBe(created.id);
    expect(() => api.requireSecurityAuthorization('127.0.0.1', 22, 'nmap', true)).toThrow(/No current owner-approved authorization/);
    expect(() => api.requireSecurityAuthorization('127.0.0.1', 18080, 'nuclei', true)).toThrow(/No current owner-approved authorization/);
    expect(() => api.requireSecurityAuthorization('localhost', 18080, 'nmap', true)).toThrow(/IP-literal lab targets/);
  });

  it('records execution evidence and rejects revoked authorization', () => {
    const created = approval();
    api.recordSecurityExecution({ authorizationId: created.id, tool: 'nmap', target: '127.0.0.1:18080', status: 'succeeded', detail: { ports: [18080] } });
    expect(api.securityAuthorizationEvents()).toHaveLength(1);
    expect(api.revokeSecurityAuthorization(created.id)).toEqual({ revoked: true, id: created.id });
    expect(() => api.requireSecurityAuthorization('127.0.0.1', 18080, 'nmap', true)).toThrow(/No current owner-approved authorization/);
    expect(api.listSecurityAuthorizations().find((item: any) => item.id === created.id)?.revokedAt).toBeTruthy();
  });

  it('expires authorization outside its approved test window', () => {
    const created = approval();
    sqlite.prepare('UPDATE security_target_authorizations SET expires_at=? WHERE id=?').run('2000-01-01T00:00:00.000Z', created.id);
    expect(() => api.requireSecurityAuthorization('127.0.0.1', 18080, 'nmap', true)).toThrow(/No current owner-approved authorization/);
  });
});
