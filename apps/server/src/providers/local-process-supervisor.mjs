import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { rename, writeFile } from 'node:fs/promises';

const config = JSON.parse(process.argv[2] || '{}');
const MAX_OUTPUT = 24_000;
let output = '';
let dirty = false;
let child;
let finished = false;
let cancelled = false;
let timedOut = false;
let timeout;
let forceKill;
let flushTimer;

async function atomicJson(filePath, value) {
  const temporary = filePath + '.' + randomUUID() + '.tmp';
  await writeFile(temporary, JSON.stringify(value), { mode: 0o600 });
  await rename(temporary, filePath);
}

async function flushOutput() {
  if (!dirty) return;
  dirty = false;
  await writeFile(config.logPath, output, { mode: 0o600 });
}

function append(chunk) {
  output = (output + String(chunk)).slice(-MAX_OUTPUT);
  dirty = true;
}

function signalChild(signal) {
  if (!child?.pid) return;
  try {
    if (process.platform !== 'win32') process.kill(-child.pid, signal);
    else child.kill(signal);
  } catch { /* The process group may already have exited. */ }
}

async function finish(exitCode, errorText = null) {
  if (finished) return;
  finished = true;
  clearTimeout(timeout);
  clearTimeout(forceKill);
  clearInterval(flushTimer);
  if (errorText) append('\n' + errorText + '\n');
  await flushOutput().catch(() => undefined);
  await atomicJson(config.statusPath, {
    exitCode,
    cancelled,
    timedOut,
    error: errorText,
    finishedAt: new Date().toISOString()
  }).catch(() => undefined);
  process.exitCode = exitCode === 0 ? 0 : 1;
}

function requestStop(kind) {
  if (finished) return;
  if (kind === 'cancelled') { cancelled = true; append('\nCancellation requested; stopping the process tree.\n'); }
  if (kind === 'timed_out') timedOut = true;
  signalChild('SIGTERM');
  forceKill = setTimeout(() => signalChild('SIGKILL'), 3000);
  forceKill.unref();
}

process.on('SIGTERM', () => requestStop('cancelled'));
process.on('SIGINT', () => requestStop('cancelled'));

try {
  await atomicJson(config.startedPath, {
    supervisorPid: process.pid,
    childPid: null,
    startedAt: new Date().toISOString()
  });
  child = spawn(config.executable, config.args, {
    cwd: config.cwd,
    env: process.env,
    detached: process.platform !== 'win32',
    shell: false,
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true
  });
  child.stdout?.on('data', append);
  child.stderr?.on('data', append);
  child.once('error', error => { void finish(null, error.message); });
  child.once('close', code => { void finish(code); });
  timeout = setTimeout(() => requestStop('timed_out'), config.timeoutMs);
  timeout.unref();
  flushTimer = setInterval(() => { void flushOutput().catch(() => undefined); }, 250);
  flushTimer.unref();
  await atomicJson(config.startedPath, {
    supervisorPid: process.pid,
    childPid: child.pid || null,
    startedAt: new Date().toISOString()
  });
} catch (error) {
  await finish(null, error instanceof Error ? error.message : String(error));
}
