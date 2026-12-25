import { spawn } from 'node:child_process';

export function browserTarget(value: unknown): string | undefined {
  if (value === undefined || value === '') return undefined;
  if (typeof value !== 'string' || value.length > 4096) throw new Error('Provide a valid HTTP(S) URL.');
  let url: URL;
  try { url = new URL(value); } catch { throw new Error('Provide a valid HTTP(S) URL.'); }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error('Only HTTP(S) URLs without credentials are supported.');
  return url.href;
}

export async function openDesktopBrowser(value?: unknown): Promise<{opened: true; target: string}> {
  const url = browserTarget(value);
  if (process.platform !== 'darwin') throw new Error('Desktop browser launch is currently supported on macOS only.');
  await new Promise<void>((resolve, reject) => {
    const child = spawn('/usr/bin/open', url ? ['-a', 'Safari', url] : ['-a', 'Safari'], { stdio: 'ignore' });
    child.once('error', reject);
    child.once('exit', code => code === 0 ? resolve() : reject(new Error('Browser launch failed (exit ' + code + ').')));
  });
  return { opened: true, target: url || 'Safari' };
}
