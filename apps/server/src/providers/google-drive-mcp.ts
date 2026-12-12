import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { execFileSync } from 'node:child_process';

const SERVICE = 'MycoMind-XX1-Google-Drive';
function keychainRead(account: string): string {
  return execFileSync('/usr/bin/security', ['find-generic-password', '-s', SERVICE, '-a', account, '-w'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
}
function keychainWrite(account: string, value: string) {
  execFileSync('/usr/bin/security', ['add-generic-password', '-U', '-s', SERVICE, '-a', account, '-w', value], { stdio: 'ignore' });
}
let cachedToken = '';
let expiresAt = 0;
async function accessToken(): Promise<string> {
  if (cachedToken && Date.now() < expiresAt - 60000) return cachedToken;
  const creds = JSON.parse(keychainRead('oauth-client')) as { clientId: string; clientSecret: string };
  const tokens = JSON.parse(keychainRead('oauth-tokens')) as { access_token?: string; refresh_token?: string; expires_at?: number };
  if (!tokens.refresh_token) throw new Error('Google Drive is not authorized. Reconnect it from MycoMind Plugins.');
  if (tokens.access_token && tokens.expires_at && Date.now() < tokens.expires_at - 60000) { cachedToken = tokens.access_token; expiresAt = tokens.expires_at; return cachedToken; }
  const body = new URLSearchParams({ client_id: creds.clientId, client_secret: creds.clientSecret, refresh_token: tokens.refresh_token, grant_type: 'refresh_token' });
  const response = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body });
  const refreshed = await response.json() as { access_token?: string; expires_in?: number; error?: string; error_description?: string };
  if (!response.ok || !refreshed.access_token) throw new Error(`Google token refresh failed: ${refreshed.error_description || refreshed.error || response.statusText}`);
  const updated = { ...tokens, access_token: refreshed.access_token, expires_at: Date.now() + (refreshed.expires_in || 3600) * 1000 };
  keychainWrite('oauth-tokens', JSON.stringify(updated)); cachedToken = updated.access_token!; expiresAt = updated.expires_at!; return cachedToken;
}
async function drive(url: string, init: RequestInit = {}) {
  const token = await accessToken();
  const response = await fetch(url, { ...init, headers: { authorization: `Bearer ${token}`, ...(init.headers || {}) } });
  if (!response.ok) { const message = await response.text(); throw new Error(`Google Drive API ${response.status}: ${message.slice(0, 800)}`); }
  return response;
}
function result(value: unknown) { return { content: [{ type: 'text' as const, text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) }] }; }
function escapeQuery(value: string) { return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'"); }
const server = new McpServer({ name: 'mycomind-google-drive', version: '1.0.0' });
server.registerTool('search_files', { description: 'Search the connected Google Drive for files by name or full text. Use when the user asks to open Drive or find a document.', inputSchema: { query: z.string().min(1).max(300), pageSize: z.number().int().min(1).max(50).default(20) }, annotations: { readOnlyHint: true, openWorldHint: true } }, async ({ query, pageSize }) => {
  const q = `trashed = false and (name contains '${escapeQuery(query)}' or fullText contains '${escapeQuery(query)}')`;
  const url = new URL('https://www.googleapis.com/drive/v3/files'); url.searchParams.set('q', q); url.searchParams.set('pageSize', String(pageSize)); url.searchParams.set('orderBy', 'modifiedTime desc'); url.searchParams.set('fields', 'files(id,name,mimeType,modifiedTime,webViewLink,size,description),nextPageToken');
  return result(await (await drive(url.toString())).json());
});
server.registerTool('list_recent_files', { description: 'List recently modified files in the connected Google Drive.', inputSchema: { pageSize: z.number().int().min(1).max(50).default(20), pageToken: z.string().optional() }, annotations: { readOnlyHint: true, openWorldHint: true } }, async ({ pageSize, pageToken }) => {
  const url = new URL('https://www.googleapis.com/drive/v3/files'); url.searchParams.set('q', 'trashed = false'); url.searchParams.set('pageSize', String(pageSize)); url.searchParams.set('orderBy', 'modifiedTime desc'); url.searchParams.set('fields', 'files(id,name,mimeType,modifiedTime,webViewLink,size,description),nextPageToken'); if (pageToken) url.searchParams.set('pageToken', pageToken);
  return result(await (await drive(url.toString())).json());
});
server.registerTool('get_file_metadata', { description: 'Get metadata and the browser link for a Google Drive file by ID.', inputSchema: { fileId: z.string().min(1) }, annotations: { readOnlyHint: true, openWorldHint: true } }, async ({ fileId }) => {
  const url = new URL(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`); url.searchParams.set('fields', 'id,name,mimeType,modifiedTime,webViewLink,size,description,parents,owners,shared');
  return result(await (await drive(url.toString())).json());
});
server.registerTool('read_file_content', { description: 'Read the text content of a Google Drive file. Google Docs are exported as plain text; other files are downloaded when text-readable. Content is limited to 1 MB.', inputSchema: { fileId: z.string().min(1) }, annotations: { readOnlyHint: true, openWorldHint: true } }, async ({ fileId }) => {
  const metadataUrl = new URL(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`); metadataUrl.searchParams.set('fields', 'id,name,mimeType,size,webViewLink');
  const metadata = await (await drive(metadataUrl.toString())).json() as { id: string; name: string; mimeType: string; size?: string; webViewLink?: string };
  const googleDoc = metadata.mimeType === 'application/vnd.google-apps.document';
  const googleSheet = metadata.mimeType === 'application/vnd.google-apps.spreadsheet';
  if (metadata.mimeType.startsWith('application/vnd.google-apps.') && !googleDoc && !googleSheet) return result({ ...metadata, note: 'This Google Workspace file type is not yet exportable as plain text.', webViewLink: metadata.webViewLink });
  const textMime = /^text\//.test(metadata.mimeType) || ['application/json','application/xml','application/javascript','application/csv'].includes(metadata.mimeType);
  if (!googleDoc && !googleSheet && !textMime) return result({ ...metadata, note: 'This is not a text-readable file. Open it in Google Drive using the link.', webViewLink: metadata.webViewLink });
  const exportType = googleSheet ? 'text/csv' : 'text/plain';
  const contentUrl = googleDoc || googleSheet ? `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/export?mimeType=${encodeURIComponent(exportType)}` : `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`;
  const response = await drive(contentUrl); const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.byteLength > 1024 * 1024) throw new Error('This file exceeds the 1 MB text-read limit. Use the file link to open it in Drive.');
  return result({ ...metadata, content: buffer.toString('utf8') });
});

await server.connect(new StdioServerTransport());
