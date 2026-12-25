import { spawn, type ChildProcess } from 'node:child_process';
import { createServer } from 'node:net';
import { access, readFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { EventEmitter } from 'node:events';
import { sqlite } from './db';

export type PreviewStatus = 'installing' | 'starting' | 'ready' | 'failed' | 'stopping' | 'stopped';
export type PreviewSnapshot = { projectId: string; status: PreviewStatus; port: number | null; url: string | null; logs: string[]; error: string | null; startedAt: string | null };
type Project = { id: string; path: string };
type LivePreview = PreviewSnapshot & { child: ChildProcess | null; generation: number; controller: AbortController };
const previews = new Map<string, LivePreview>();
const bus = new EventEmitter();
const PORT_START = 5180;
const PORT_END = 5280;
const MAX_LOGS = 160;
const reservedPorts = new Set<number>();

function push(preview: LivePreview, line: string) {
  preview.logs.push(line);
  if (preview.logs.length > MAX_LOGS) preview.logs.splice(0, preview.logs.length - MAX_LOGS);
  bus.emit('change', snapshot(preview));
}
function snapshot(p: LivePreview): PreviewSnapshot {
  return { projectId: p.projectId, status: p.status, port: p.port, url: p.url, logs: [...p.logs], error: p.error, startedAt: p.startedAt };
}
function isInside(root: string, candidate: string) {
  const path = resolve(candidate);
  return path.startsWith(resolve(root) + sep);
}
async function portIsFree(port: number): Promise<boolean> {
  return new Promise(resolvePromise => {
    const server = createServer();
    server.once('error', () => resolvePromise(false));
    server.listen(port, '127.0.0.1', () => server.close(() => resolvePromise(true)));
  });
}
async function allocatePort(): Promise<number> {
  for (let port = PORT_START; port <= PORT_END; port++) {
    if (reservedPorts.has(port)) continue;
    // Reserve synchronously before awaiting the OS check so concurrent starts
    // cannot both claim the same currently-free port.
    reservedPorts.add(port);
    if (await portIsFree(port)) return port;
    reservedPorts.delete(port);
  }
  throw new Error('No free preview ports are available (5180–5280). Stop an unused preview and retry.');
}
function releasePort(preview: LivePreview) {
  if (preview.port !== null) reservedPorts.delete(preview.port);
}
function runCommand(command: string, args: string[], cwd: string, onLine: (line: string) => void, timeoutMs: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(command, args, { cwd, env: { ...process.env, CI: '1', FORCE_COLOR: '0' }, stdio: ['ignore', 'pipe', 'pipe'], detached: process.platform !== 'win32' });
    let output = '';
    let settled = false;
    let abort = () => {};
    const finish = (error?: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal.removeEventListener('abort', abort);
      error ? reject(error) : resolvePromise();
    };
    const collect = (chunk: Buffer) => {
      const lines = chunk.toString().split(/\r?\n/).filter(Boolean);
      for (const line of lines) { output = (output + line + '\n').slice(-12000); onLine(line); }
    };
    child.stdout?.on('data', collect);
    child.stderr?.on('data', collect);
    abort = () => { if (child.pid) { try { process.kill(process.platform === 'win32' ? child.pid : -child.pid, 'SIGTERM'); } catch {} } finish(new Error('Preview startup cancelled.')); };
    signal.addEventListener('abort', abort, { once: true });
    if (signal.aborted) abort();
    child.once('error', error => finish(error));
    child.once('exit', code => code === 0 ? finish() : finish(new Error('Command exited with code ' + code + (output ? ': ' + output.slice(-1200) : ''))));
    const timer = setTimeout(() => {
      if (child.pid) { try { process.kill(process.platform === 'win32' ? child.pid : -child.pid, 'SIGTERM'); } catch {} }
      finish(new Error('Command timed out after ' + Math.round(timeoutMs / 1000) + ' seconds.'));
    }, timeoutMs);
  });
}
function terminate(child: ChildProcess | null) {
  if (!child?.pid) return;
  try { process.kill(process.platform === 'win32' ? child.pid : -child.pid, 'SIGTERM'); } catch {}
  const pid = child.pid;
  const timer = setTimeout(() => { try { process.kill(process.platform === 'win32' ? pid : -pid, 'SIGKILL'); } catch {} }, 2500);
  timer.unref();
}
function delay(ms: number) { return new Promise(resolvePromise => setTimeout(resolvePromise, ms)); }

export function getPreview(projectId: string): PreviewSnapshot {
  const found = previews.get(projectId);
  return found ? snapshot(found) : { projectId, status: 'stopped', port: null, url: null, logs: [], error: null, startedAt: null };
}
export function subscribePreview(listener: (value: PreviewSnapshot) => void) {
  bus.on('change', listener);
  return () => bus.off('change', listener);
}
export function listPreviews(): PreviewSnapshot[] { return [...previews.values()].map(snapshot); }

export async function startPreview(project: Project, projectsRoot: string): Promise<PreviewSnapshot> {
  const existing = previews.get(project.id);
  if (existing && ['installing', 'starting', 'ready'].includes(existing.status)) return snapshot(existing);
  const projectPath = resolve(project.path);
  if (!isInside(projectsRoot, projectPath)) throw new Error('Project path is outside the local workspace.');
  const packagePath = resolve(projectPath, 'package.json');
  if (!isInside(projectPath, packagePath)) throw new Error('Invalid project package path.');
  let manifest: { scripts?: { dev?: string; start?: string } } = {};
  try { manifest = JSON.parse(await readFile(packagePath, 'utf8')); } catch { /* static HTML projects may not have a package manifest */ }
  const script: 'dev' | 'start' | null = manifest.scripts?.dev ? 'dev' : manifest.scripts?.start ? 'start' : null;
  const staticEntry = await access(resolve(projectPath, 'index.html')).then(() => true).catch(() => false);
  if (!script && !staticEntry) throw new Error('This project needs a package.json dev/start script or an index.html entry point for the built-in preview. Its files are still editable.');
  const port = await allocatePort();
  const preview: LivePreview = { projectId: project.id, status: 'installing', port, url: null, logs: [], error: null, startedAt: new Date().toISOString(), child: null, generation: (existing?.generation || 0) + 1, controller: new AbortController() };
  previews.set(project.id, preview);
  sqlite.prepare('UPDATE projects SET preview_port = ?, updated_at = ? WHERE id = ?').run(port, new Date().toISOString(), project.id);
  push(preview, 'Preparing local preview on port ' + port + '.');
  void launch(preview, projectPath, port, script);
  return snapshot(preview);
}
async function launch(preview: LivePreview, projectPath: string, port: number, script: 'dev' | 'start' | null) {
  const packagePath = resolve(projectPath, 'package.json');
  const generation = preview.generation;
  try {
    const modules = resolve(projectPath, 'node_modules');
    if (script) {
      try { await access(modules); push(preview, 'Using existing project dependencies.'); }
      catch {
        push(preview, 'Installing project dependencies with npm install (no paid services).');
        await runCommand('npm', ['install', '--no-audit', '--no-fund'], projectPath, line => push(preview, line), 180000, preview.controller.signal);
      }
    }
    if (previews.get(preview.projectId) !== preview || preview.generation !== generation) return;
    preview.status = 'starting';
    push(preview, 'Starting the project development server.');
    let command = script ? 'npm' : resolve(process.cwd(), 'node_modules/.bin/vite');
    let args = script ? (script === 'dev' ? ['run', 'dev', '--', '--host', '127.0.0.1', '--port', String(port), '--strictPort'] : ['run', 'start', '--', '--host', '127.0.0.1', '--port', String(port)]) : ['--host', '127.0.0.1', '--port', String(port), '--strictPort'];
    if (script && /(^|[ /])next( |$)/.test((await readFile(packagePath, 'utf8')))) args = ['run', script, '--', '--hostname', '127.0.0.1', '--port', String(port)];
    const child = spawn(command, args, {
      cwd: projectPath, env: { ...process.env, HOST: '127.0.0.1', PORT: String(port), BROWSER: 'none', FORCE_COLOR: '0' }, stdio: ['ignore', 'pipe', 'pipe'], detached: process.platform !== 'win32'
    });
    preview.child = child;
    const collect = (chunk: Buffer) => { for (const line of chunk.toString().split(/\r?\n/).filter(Boolean)) push(preview, line); };
    child.stdout?.on('data', collect); child.stderr?.on('data', collect);
    child.once('error', error => fail(preview, error.message));
    child.once('exit', code => {
      if (previews.get(preview.projectId) !== preview || preview.status === 'stopping' || preview.status === 'stopped') return;
      if (preview.status !== 'failed') {
        preview.status = 'failed'; preview.error = 'Preview server exited' + (code === null ? '.' : ' with code ' + code + '.');
        releasePort(preview);
        push(preview, preview.error);
      }
    });
    const deadline = Date.now() + 20000;
    while (Date.now() < deadline && previews.get(preview.projectId) === preview && preview.status === 'starting') {
      try {
        const response = await fetch('http://127.0.0.1:' + port + '/', { signal: AbortSignal.timeout(900) });
        if (response.ok) {
          preview.status = 'ready'; preview.url = 'http://127.0.0.1:' + port;
          push(preview, 'Preview is responding successfully at ' + preview.url);
          return;
        }
      } catch {}
      if (child.exitCode !== null) break;
      await delay(300);
    }
    if (preview.status === 'starting') fail(preview, 'Preview did not return a successful HTTP response within 20 seconds.');
  } catch (error) {
    fail(preview, error instanceof Error ? error.message : 'Preview startup failed.');
  }
}
function fail(preview: LivePreview, message: string) {
  if (preview.status === 'stopping' || preview.status === 'stopped') return;
  preview.status = 'failed'; preview.error = message; releasePort(preview); push(preview, message);
}
export function stopPreview(projectId: string): PreviewSnapshot {
  const preview = previews.get(projectId);
  if (!preview) return getPreview(projectId);
  preview.status = 'stopping'; push(preview, 'Stopping preview process.');
  preview.controller.abort();
  releasePort(preview);
  terminate(preview.child);
  preview.child = null;
  preview.status = 'stopped'; preview.url = null;
  sqlite.prepare('UPDATE projects SET preview_port = NULL, updated_at = ? WHERE id = ?').run(new Date().toISOString(), projectId);
  push(preview, 'Preview stopped.');
  return snapshot(preview);
}
export function stopAllPreviews() { for (const id of previews.keys()) stopPreview(id); }

