import { useCallback, useEffect, useState } from 'react';
import { Check, CircleAlert, LoaderCircle, Plus, RefreshCw, Trash2, UserRound, ExternalLink } from 'lucide-react';

type UsageBucket = { name: string; remainingFraction: number; resetTime: string | null; window: string };
type Account = {
  id: string; label: string; email: string | null; isDefault: boolean;
  connected: boolean; active: boolean; usage: UsageBucket[];
  lastCheckedAt: string | null; lastError: string | null;
};
type LoginState = { state: string; authUrl: string | null; error: string | null };
type AccountResponse = { accounts: Account[]; activeAccountId: string; limit: number };

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, headers: { 'content-type': 'application/json', ...(init?.headers || {}) } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'The Antigravity account request failed.');
  return data as T;
}

export function AntigravityAccountsPanel() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [limit, setLimit] = useState(10);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [authCode, setAuthCode] = useState('');
  const [login, setLogin] = useState<LoginState>({ state: 'idle', authUrl: null, error: null });
  const [loginAccountId, setLoginAccountId] = useState('');

  const refresh = useCallback(async (force = false) => {
    if (force) setBusy('refresh');
    try {
      const data = await request<AccountResponse>('/api/ai/antigravity/accounts' + (force ? '?refresh=1' : ''));
      setAccounts(data.accounts || []);
      setLimit(data.limit || 10);
      setMessage('');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not load Antigravity accounts.'); }
    finally { setLoading(false); if (force) setBusy(''); }
  }, []);

  useEffect(() => { void refresh(true); }, [refresh]);
  useEffect(() => {
    if (!loginAccountId || ['idle','connected','failed','cancelled'].includes(login.state)) return;
    const timer = window.setInterval(async () => {
      try {
        const data = await request<LoginState>(`/api/ai/antigravity/accounts/${loginAccountId}/login`);
        setLogin(data);
        if (['connected','failed','cancelled'].includes(data.state)) {
          await refresh(true);
        }
      } catch { /* transient poll failure; next poll retries */ }
    }, 1500);
    return () => window.clearInterval(timer);
  }, [loginAccountId, login.state, refresh]);

  async function addAccount() {
    if (busy) return;
    setBusy('add');
    try {
      const data = await request<{ account: { id: string } }>('/api/ai/antigravity/accounts', {
        method: 'POST', body: JSON.stringify({ label: newLabel.trim() || undefined })
      });
      setNewLabel('');
      await refresh();
      await startLogin(data.account.id);
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not add account.'); }
    finally { setBusy(''); }
  }
  async function startLogin(id: string) {
    setBusy(id);
    try {
      await request('/api/ai/antigravity/accounts/' + id + '/login', { method: 'POST', body: '{}' });
      setLoginAccountId(id);
      setAuthCode('');
      setLogin({ state: 'starting', authUrl: null, error: null });
      setMessage('Sign-in started. Open the Google authorization link when it appears.');
      const data = await request<LoginState>('/api/ai/antigravity/accounts/' + id + '/login');
      setLogin(data);
    } catch (error) {
      // A previous click or page refresh may leave the CLI login process running.
      // Recover its state and show the authorization link instead of leaving Connect inert.
      try {
        const state = await request<LoginState>('/api/ai/antigravity/accounts/' + id + '/login');
        if (!['idle', 'cancelled'].includes(state.state) && (state.state !== 'failed' || state.authUrl || state.error)) {
          setLoginAccountId(id);
          setAuthCode('');
          setLogin(state);
          setMessage('Sign-in is already running. Continue with the Google authorization below.');
          return;
        }
      } catch { /* preserve the original start error */ }
      setMessage(error instanceof Error ? error.message : 'Could not start sign-in.');
    }
    finally { setBusy(''); }
  }
  async function submitCode() {
    if (!loginAccountId || !authCode.trim() || busy) return;
    setBusy('code');
    try {
      const data = await request<LoginState>('/api/ai/antigravity/accounts/' + loginAccountId + '/login/code', {
        method: 'POST', body: JSON.stringify({ code: authCode })
      });
      setLogin(data);
      setAuthCode('');
      setMessage('Authorization code submitted. Waiting for Google sign-in to finish.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not submit authorization code.'); }
    finally { setBusy(''); }
  }
  async function selectAccount(id: string) {
    if (busy) return;
    setBusy(id);
    try {
      await request('/api/ai/antigravity/accounts/' + id + '/select', { method: 'POST', body: '{}' });
      await refresh();
      setMessage('Active Antigravity account changed. Existing conversations remain tied to their original account sessions.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not select account.'); }
    finally { setBusy(''); }
  }
  async function renameAccount(account: Account) {
    if (account.isDefault || busy) return;
    const label = window.prompt('Account label', account.label);
    if (label === null || !label.trim()) return;
    setBusy(account.id);
    try {
      await request('/api/ai/antigravity/accounts/' + account.id, { method: 'PATCH', body: JSON.stringify({ label }) });
      await refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not rename account.'); }
    finally { setBusy(''); }
  }
  async function removeAccount(account: Account) {
    if (account.isDefault || busy || !window.confirm(`Remove ${account.label} and its locally stored Antigravity sign-in profile?`)) return;
    setBusy(account.id);
    try {
      await request('/api/ai/antigravity/accounts/' + account.id, { method: 'DELETE' });
      if (loginAccountId === account.id) { setLoginAccountId(''); setLogin({ state: 'idle', authUrl: null, error: null }); }
      await refresh();
      setMessage('Account profile removed from this Mac.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not remove account.'); }
    finally { setBusy(''); }
  }

  return <div className="settings-stack">
    <div className="settings-section-title"><h2>Antigravity accounts</h2><p>Keep up to ten separate Google sign-in profiles. Choose the active account manually.</p></div>
    <section className="settings-card">
      <div className="setting-row">
        <span><b>Account profiles</b><small>{accounts.length} of {limit} profiles. Credentials remain in isolated local profile folders.</small></span>
        <button className="text-button" disabled={busy === 'refresh'} onClick={() => void refresh(true)}><RefreshCw size={13}/> Refresh status</button>
      </div>
      {loading ? <div className="setting-note">Checking local Antigravity profiles…</div> : accounts.map(account => <div className="setting-row antigravity-account" key={account.id}>
        <span className="antigravity-account-main">
          <b><UserRound size={14}/> {account.label} {account.isDefault ? <small>(primary)</small> : null}</b>
          <small>{account.email || (account.connected ? 'Signed in' : 'Not connected')} · {account.active ? 'Currently selected' : account.connected ? 'Available' : 'Sign-in required'}</small>
          {account.usage.length > 0 ? <span className="antigravity-usage">{account.usage.map((bucket, index) => <span key={index}><small>{bucket.name} · {Math.round(bucket.remainingFraction * 100)}% remaining</small><i><em style={{ width: Math.round(bucket.remainingFraction * 100) + '%' }}/></i>{bucket.resetTime ? <small>Resets {new Date(bucket.resetTime).toLocaleString()}</small> : null}</span>)}</span> : null}
          {account.lastError && !account.connected ? <small className="antigravity-error">{account.lastError}</small> : null}
          {account.lastCheckedAt ? <small>Checked {new Date(account.lastCheckedAt).toLocaleString()}</small> : null}
        </span>
        <span className="antigravity-account-actions">
          {account.connected ? <button className={account.active ? 'text-button active' : 'preview-button'} disabled={busy !== '' || account.active} onClick={() => void selectAccount(account.id)}>{account.active ? <><Check size={13}/> Active</> : 'Select'}</button> : <button className="preview-button" disabled={busy !== ''} onClick={() => void startLogin(account.id)}>{busy === account.id ? 'Starting…' : 'Sign in'}</button>}
          {!account.isDefault ? <><button className="text-button" disabled={busy !== ''} onClick={() => renameAccount(account)}>Rename</button><button className="text-button danger" aria-label="Remove account" disabled={busy !== ''} onClick={() => void removeAccount(account)}><Trash2 size={13}/></button></> : null}
        </span>
      </div>)}
      <div className="setting-row">
        <span><b>Add another account</b><small>Creates a separate Antigravity profile before starting Google sign-in.</small></span>
        <span className="antigravity-add"><input value={newLabel} onChange={event => setNewLabel(event.target.value)} placeholder="Optional label" maxLength={80}/><button className="preview-button" disabled={busy !== '' || accounts.length >= limit} onClick={() => void addAccount()}>{busy === 'add' ? <LoaderCircle size={13}/> : <Plus size={13}/>} Add account</button></span>
      </div>
      {message ? <div className="setting-note">{message}</div> : null}
    </section>
    {loginAccountId && !['idle','connected','cancelled'].includes(login.state) ? <section className="settings-card">
      <div className="settings-section-title"><h2>{login.state === 'failed' ? 'Google sign-in needs attention' : 'Google sign-in'}</h2><p>{login.state === 'failed' ? 'Antigravity rejected this sign-in. Review the provider message below before retrying.' : 'Complete authorization for the selected isolated profile.'}</p></div>
      {login.authUrl ? <div className="setting-row"><span><b>{login.state === 'failed' ? 'Google verification link' : 'Authorization link'}</b><small>{login.state === 'failed' ? 'Open this link to review and complete any Google account verification required by Antigravity.' : 'Open this link in your browser and sign in to the Google account you want to add.'}</small></span><a href={login.authUrl} target="_blank" rel="noreferrer">{login.state === 'failed' ? 'Continue Google verification' : 'Open Google'} <ExternalLink size={13}/></a></div> : null}
      {login.state !== 'failed' ? <><div className="setting-note">{!login.authUrl ? <><LoaderCircle size={14}/> Waiting for Antigravity to provide its Google authorization link…</> : 'After Google authorization, paste the code below.'}</div><div className="setting-row"><span><b>Authorization code</b><small>Paste the code Google provides after authorization. MycoMind never asks for your Google password.</small></span><span className="antigravity-add"><input value={authCode} onChange={event => setAuthCode(event.target.value)} placeholder="Paste authorization code" autoComplete="off"/><button className="preview-button" disabled={!authCode.trim() || busy !== ''} onClick={() => void submitCode()}>Submit code</button></span></div></> : null}
      {login.error ? <div className="setting-note antigravity-error"><CircleAlert size={14}/> {login.error}</div> : null}
      {login.state === 'failed' ? <div className="setting-row"><span><b>Try again</b><small>Retry only after completing any verification required by Google.</small></span><button className="preview-button" disabled={busy !== ''} onClick={() => void startLogin(loginAccountId)}>Retry sign-in</button></div> : null}
    </section> : null}
    <div className="setting-note">Account switching is manual. MycoMind will not rotate between Antigravity logins to bypass provider quotas or usage limits. If one account is unavailable, it can use another separately authorized provider or a local model where configured.</div>
  </div>;
}
