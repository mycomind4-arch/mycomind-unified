import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { randomUUID } from 'node:crypto';
import { homedir } from 'node:os';
import { chmod, mkdir, lstat, realpath, rm } from 'node:fs/promises';
import { isAbsolute, relative, resolve, join, sep } from 'node:path';
import { sqlite } from '../db';
import { findAntigravityBinary } from './antigravity';

const execFileAsync = promisify(execFile);
const accountRoot = resolve(process.env.MYCOMIND_HOME || join(homedir(), '.mycomind'), 'antigravity-accounts');
const MAX_ACCOUNTS = 10;

type AccountRow = {
  id: string; label: string; email: string | null; is_default: number;
  connected: number; usage_json: string | null; last_checked_at: string | null;
  last_error: string | null; created_at: string; updated_at: string;
};
type UsageBucket = { name: string; remainingFraction: number; resetTime: string | null; window: string };
type LoginSession = {
  child: ReturnType<typeof spawn>; authUrl: string | null;
  state: 'starting' | 'awaiting_code' | 'exchanging' | 'connected' | 'failed' | 'cancelled';
  error: string | null;
};
const loginSessions = new Map<string, LoginSession>();

sqlite.exec(`
  CREATE TABLE IF NOT EXISTS antigravity_accounts (
    id TEXT PRIMARY KEY, label TEXT NOT NULL, email TEXT,
    is_default INTEGER NOT NULL DEFAULT 0,
    connected INTEGER NOT NULL DEFAULT 0,
    usage_json TEXT,
    last_checked_at TEXT,
    last_error TEXT,
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL
  );
`);

function ensureDefaultAccount(): void {
  const now = new Date().toISOString();
  sqlite.prepare(`
    INSERT OR IGNORE INTO antigravity_accounts
      (id,label,email,is_default,connected,created_at,updated_at)
    VALUES ('default','Primary Antigravity account',NULL,1,0,?,?)
  `).run(now, now);
}

function getAccount(id: string): AccountRow | undefined {
  ensureDefaultAccount();
  return sqlite.prepare('SELECT * FROM antigravity_accounts WHERE id=?').get(id) as AccountRow | undefined;
}
function profilePaths(id: string) {
  if (id === 'default') return null;
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error('Invalid Antigravity account profile.');
  const base = resolve(accountRoot, id);
  return { home: join(base, 'home'), appData: join(base, 'appdata') };
}
function accountEnvironment(id: string): NodeJS.ProcessEnv {
  const paths = profilePaths(id);
  if (!paths) return {};
  return {
    HOME: paths.home,
    USERPROFILE: paths.home,
    XDG_CONFIG_HOME: join(paths.home, '.config'),
    XDG_DATA_HOME: join(paths.home, '.local', 'share'),
    XDG_CACHE_HOME: join(paths.home, '.cache'),
    JETSKI_APP_DATA_DIR: paths.appData
  };
}
export function getActiveAntigravityAccountId(): string {
  ensureDefaultAccount();
  const row = sqlite.prepare("SELECT value_json FROM settings WHERE key='active_antigravity_account_id'").get() as { value_json: string } | undefined;
  if (!row) return 'default';
  try {
    const id = JSON.parse(row.value_json) as string;
    return getAccount(id) ? id : 'default';
  } catch { return 'default'; }
}
export function getActiveAntigravityAccountEnvironment(): NodeJS.ProcessEnv {
  return accountEnvironment(getActiveAntigravityAccountId());
}
export function getActiveAntigravitySessionKey(): string {
  const id = getActiveAntigravityAccountId();
  return id === 'default' ? 'antigravity' : `antigravity:${id}`;
}

async function runAgy(id: string, args: string[]) {
  const binary = findAntigravityBinary();
  if (!binary) throw new Error('Antigravity CLI (agy) is not installed or could not be found.');
  try {
    const result = await execFileAsync(binary, args, {
      env: { ...process.env, ...accountEnvironment(id) },
      timeout: 20000, maxBuffer: 1024 * 1024
    });
    return { stdout: String(result.stdout || ''), stderr: String(result.stderr || ''), code: 0 };
  } catch (error) {
    const failure = error as Error & { stdout?: string; stderr?: string; code?: number | string };
    return {
      stdout: String(failure.stdout || ''), stderr: String(failure.stderr || ''),
      code: typeof failure.code === 'number' ? failure.code : 1
    };
  }
}
function parseUsage(raw: string): UsageBucket[] {
  try {
    const parsed = JSON.parse(raw) as { command?: { data?: { groups?: Array<{ name?: string; buckets?: Array<{ name?: string; remaining_fraction?: number; reset_time?: string; window?: string }> }> } } };
    return (parsed.command?.data?.groups || []).flatMap(group =>
      (group.buckets || []).map(bucket => ({
        name: bucket.name || group.name || 'Usage',
        remainingFraction: Math.max(0, Math.min(1, Number(bucket.remaining_fraction || 0))),
        resetTime: bucket.reset_time || null,
        window: bucket.window || 'unknown'
      }))
    );
  } catch { return []; }
}
async function refreshOne(id: string) {
  const account = getAccount(id);
  if (!account) throw new Error('Antigravity account not found.');
  const status = await runAgy(id, ['login', '--status']);
  const emailMatch = status.stdout.match(/Signed in as\s+([^\s(]+(?:\s+[^\s(]+)*)/i);
  const connected = status.code === 0 && /Signed in as/i.test(status.stdout);
  let usage: UsageBucket[] = [];
  let lastError: string | null = null;
  if (connected) {
    const usageResult = await runAgy(id, ['usage', '--json']);
    usage = parseUsage(usageResult.stdout);
    if (usageResult.code !== 0) lastError = usageResult.stderr.slice(0, 500) || 'Could not read provider usage.';
  } else {
    lastError = status.stderr.slice(0, 500) || status.stdout.slice(0, 500) || 'This profile is not signed in.';
  }
  const now = new Date().toISOString();
  sqlite.prepare(`
    UPDATE antigravity_accounts SET email=COALESCE(?,email),connected=?,usage_json=?,
      last_checked_at=?,last_error=?,updated_at=? WHERE id=?
  `).run(emailMatch?.[1]?.trim() || null, connected ? 1 : 0, JSON.stringify(usage), now, lastError, now, id);
  return getAccount(id)!;
}

export async function listAntigravityAccounts(refresh = false) {
  ensureDefaultAccount();
  const rows = sqlite.prepare('SELECT * FROM antigravity_accounts ORDER BY is_default DESC,created_at,id').all() as AccountRow[];
  const activeId = getActiveAntigravityAccountId();
  const accounts = await Promise.all(rows.map(async row => {
    const updated = refresh ? await refreshOne(row.id) : row;
    let usage: UsageBucket[] = [];
    try { usage = updated.usage_json ? JSON.parse(updated.usage_json) as UsageBucket[] : []; } catch { /* ignore malformed cache */ }
    return {
      id: updated.id, label: updated.label, email: updated.email,
      isDefault: Boolean(updated.is_default), connected: Boolean(updated.connected),
      active: updated.id === activeId, usage, lastCheckedAt: updated.last_checked_at,
      lastError: updated.last_error
    };
  }));
  return { accounts, activeAccountId: activeId, limit: MAX_ACCOUNTS };
}

export async function refreshActiveAntigravityAccount(): Promise<boolean> {
  const id = getActiveAntigravityAccountId();
  try { return Boolean((await refreshOne(id)).connected); }
  catch { return false; }
}

export async function createAntigravityAccount(label?: string) {
  ensureDefaultAccount();
  const count = Number((sqlite.prepare('SELECT COUNT(*) AS count FROM antigravity_accounts').get() as { count: number }).count);
  if (count >= MAX_ACCOUNTS) throw new Error('MycoMind supports up to 10 Antigravity accounts.');
  const id = randomUUID();
  const paths = profilePaths(id)!;
  await mkdir(paths.home, { recursive: true, mode: 0o700 });
  await mkdir(paths.appData, { recursive: true, mode: 0o700 });
  await chmod(resolve(accountRoot, id), 0o700).catch(() => {});
  await chmod(paths.home, 0o700);
  await chmod(paths.appData, 0o700);
  const now = new Date().toISOString();
  const defaultLabel = `Antigravity account ${count + 1}`;
  sqlite.prepare('INSERT INTO antigravity_accounts (id,label,is_default,created_at,updated_at) VALUES (?,?,0,?,?)')
    .run(id, (label || defaultLabel).trim().slice(0, 80) || defaultLabel, now, now);
  return { id, label: label || defaultLabel };
}

export function renameAntigravityAccount(id: string, label: string) {
  if (id === 'default') throw new Error('The primary account label cannot be changed.');
  const clean = label.trim().slice(0, 80);
  if (!clean) throw new Error('Enter an account label.');
  const result = sqlite.prepare('UPDATE antigravity_accounts SET label=?,updated_at=? WHERE id=? AND is_default=0')
    .run(clean, new Date().toISOString(), id);
  if (!result.changes) throw new Error('Antigravity account not found.');
  return { id, label: clean };
}

export function selectAntigravityAccount(id: string) {
  const account = getAccount(id);
  if (!account) throw new Error('Antigravity account not found.');
  if (!account.connected) throw new Error('Connect this Antigravity account before selecting it.');
  const now = new Date().toISOString();
  sqlite.prepare(`INSERT INTO settings (key,value_json) VALUES ('active_antigravity_account_id',?)
    ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json`).run(JSON.stringify(id));
  sqlite.prepare('UPDATE antigravity_accounts SET updated_at=? WHERE id=?').run(now, id);
  return { activeAccountId: id };
}

export async function removeAntigravityAccount(id: string) {
  const account = getAccount(id);
  if (!account || account.is_default) throw new Error('The primary Antigravity profile cannot be removed.');
  const session = loginSessions.get(id);
  if (session && !['connected','failed','cancelled'].includes(session.state)) session.child.kill('SIGTERM');
  const profileRoot = resolve(accountRoot, id);
  const rootInfo = await lstat(accountRoot).catch(() => null);
  if (rootInfo?.isSymbolicLink()) throw new Error('Antigravity profile storage cannot be a symlink.');
  const realRoot = await realpath(accountRoot);
  const realProfile = await realpath(profileRoot);
  const rel = relative(realRoot, realProfile);
  if (!rel || rel.startsWith('..' + sep) || isAbsolute(rel)) throw new Error('Refusing to remove a profile outside MycoMind storage.');
  const wasActive = getActiveAntigravityAccountId() === id;
  if (wasActive) sqlite.prepare("INSERT INTO settings (key,value_json) VALUES ('active_antigravity_account_id','\"default\"') ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json").run();
  await rm(realProfile, { recursive: true, force: false });
  sqlite.prepare('DELETE FROM antigravity_accounts WHERE id=? AND is_default=0').run(id);
  loginSessions.delete(id);
  return { removed: true, activeAccountId: getActiveAntigravityAccountId() };
}

export function getAntigravityLoginState(id: string) {
  const session = loginSessions.get(id);
  if (!session) return { state: 'idle' as const, authUrl: null, error: null };
  return { state: session.state, authUrl: session.authUrl, error: session.error };
}

export function beginAntigravityLogin(id: string) {
  const account = getAccount(id);
  if (!account) throw new Error('Antigravity account profile not found.');
  const existing = loginSessions.get(id);
  if (existing && !['connected','failed','cancelled'].includes(existing.state)) throw new Error('A sign-in is already running for this profile.');
  const binary = findAntigravityBinary();
  if (!binary) throw new Error('Antigravity CLI (agy) is not installed or could not be found.');
  const child = spawn(binary, ['login', '--no-browser'], {
    env: { ...process.env, ...accountEnvironment(id) },
    stdio: ['pipe','pipe','pipe']
  });
  const session: LoginSession = { child, authUrl: null, state: 'starting', error: null };
  loginSessions.set(id, session);
  const collect = (chunk: unknown) => {
    const text = String(chunk || '');
    const match = text.match(/https:\/\/accounts\.google\.com\/[^\s]+/);
    if (match) { session.authUrl = match[0]; session.state = 'awaiting_code'; }
    if (/Paste the authorization code/i.test(text)) session.state = 'awaiting_code';
  };
  child.stdout.on('data', collect);
  child.stderr.on('data', chunk => { collect(chunk); session.error = String(chunk || '').slice(-1000); });
  child.on('error', error => { session.state = 'failed'; session.error = error.message.slice(0, 500); });
  child.on('close', async code => {
    if (session.state === 'cancelled') return;
    try {
      const refreshed = await refreshOne(id);
      session.state = refreshed.connected ? 'connected' : 'failed';
      if (!refreshed.connected && !session.error) session.error = code === 0 ? 'Sign-in ended but this profile is not authenticated.' : 'Sign-in did not complete.';
    } catch (error) {
      session.state = 'failed';
      session.error = error instanceof Error ? error.message.slice(0, 500) : 'Sign-in failed.';
    }
  });
  return { id, state: session.state };
}

export function submitAntigravityAuthorizationCode(id: string, value: string) {
  const session = loginSessions.get(id);
  if (!session || session.state !== 'awaiting_code') throw new Error('Start sign-in before submitting the authorization code.');
  const code = value.trim();
  if (!code || code.length > 4096 || /[\r\n\0]/.test(code)) throw new Error('Enter the authorization code or callback URL from Google.');
  if (!session.child.stdin || session.child.stdin.destroyed) throw new Error('The Antigravity sign-in process is no longer accepting an authorization code. Restart sign-in for this profile.');
  session.state = 'exchanging';
  session.child.stdin.write(code + '\n');
  return { state: session.state };
}

export function cancelAntigravityLogin(id: string) {
  const session = loginSessions.get(id);
  if (!session || ['connected','failed','cancelled'].includes(session.state)) return { cancelled: false };
  session.state = 'cancelled';
  session.child.kill('SIGTERM');
  return { cancelled: true };
}
