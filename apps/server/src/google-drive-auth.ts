import { createHash, randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';

const SERVICE = 'MycoMind-Google-Drive';
export const GOOGLE_REDIRECT_URI = process.env.MYCOMIND_GOOGLE_REDIRECT_URI || `http://127.0.0.1:${process.env.PORT || 4326}`;
const pending = new Map<string, { verifier: string; createdAt: number }>();
function keychainWrite(account: string, value: string) {
  execFileSync('/usr/bin/security', ['add-generic-password', '-U', '-s', SERVICE, '-a', account, '-w', value], { stdio: 'ignore' });
}
function keychainDelete(account: string) {
  try { execFileSync('/usr/bin/security', ['delete-generic-password', '-s', SERVICE, '-a', account], { stdio: 'ignore' }); } catch { /* missing item */ }
}
export function startGoogleDriveOAuth(clientIdInput: string, clientSecretInput: string) {
  const clientId = String(clientIdInput || '').trim(); const clientSecret = String(clientSecretInput || '').trim();
  if (!clientId.endsWith('.apps.googleusercontent.com') || clientSecret.length < 8) throw new Error('Enter a valid Google OAuth client ID and client secret.');
  keychainWrite('oauth-client', JSON.stringify({ clientId, clientSecret }));
  const state = randomBytes(32).toString('base64url'); const verifier = randomBytes(48).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  pending.set(state, { verifier, createdAt: Date.now() });
  for (const [key, value] of pending) if (Date.now() - value.createdAt > 10 * 60 * 1000) pending.delete(key);
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.searchParams.set('client_id', clientId); url.searchParams.set('redirect_uri', GOOGLE_REDIRECT_URI); url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', 'https://www.googleapis.com/auth/drive.readonly');
  url.searchParams.set('access_type', 'offline'); url.searchParams.set('prompt', 'consent'); url.searchParams.set('include_granted_scopes', 'true');
  url.searchParams.set('state', state); url.searchParams.set('code_challenge', challenge); url.searchParams.set('code_challenge_method', 'S256');
  return { authorizationUrl: url.toString(), redirectUri: GOOGLE_REDIRECT_URI };
}
export async function finishGoogleDriveOAuth(code: string, state: string) {
  const entry = pending.get(state); pending.delete(state);
  if (!entry || Date.now() - entry.createdAt > 10 * 60 * 1000) throw new Error('Google sign-in expired or the state did not match. Start the connection again.');
  if (!code || code.length > 4096) throw new Error('Google did not return a valid authorization code.');
  const client = JSON.parse(execFileSync('/usr/bin/security', ['find-generic-password', '-s', SERVICE, '-a', 'oauth-client', '-w'], { encoding: 'utf8', stdio: ['ignore','pipe','ignore'] })) as { clientId: string; clientSecret: string };
  const body = new URLSearchParams({ client_id: client.clientId, client_secret: client.clientSecret, code, code_verifier: entry.verifier, grant_type: 'authorization_code', redirect_uri: GOOGLE_REDIRECT_URI });
  const response = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body });
  const tokens = await response.json() as { access_token?: string; refresh_token?: string; expires_in?: number; scope?: string; token_type?: string; error?: string; error_description?: string };
  if (!response.ok || !tokens.access_token) throw new Error(`Google token exchange failed: ${tokens.error_description || tokens.error || response.statusText}`);
  if (!tokens.refresh_token) throw new Error('Google did not return a refresh token. Revoke the MycoMind authorization in your Google Account and try again.');
  keychainWrite('oauth-tokens', JSON.stringify({ ...tokens, expires_at: Date.now() + (tokens.expires_in || 3600) * 1000 }));
  return { connected: true, scopes: tokens.scope || '' };
}
export function clearGoogleDriveCredentials() { keychainDelete('oauth-client'); keychainDelete('oauth-tokens'); }
