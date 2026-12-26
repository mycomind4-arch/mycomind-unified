import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { existsSync } from 'node:fs';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';

const projectRoot = resolve(import.meta.dirname, '..');
const e2eHome = await mkdtemp(join(tmpdir(), 'mycomind-approval-ui-'));
const workspaceRoot = join(e2eHome, 'workspace');
await mkdir(workspaceRoot, { recursive: true });
const fixturePath = join(workspaceRoot, 'fixture.txt');
await writeFile(fixturePath, 'temporary approval UI fixture\n');
const delayedCleanupScript = join(workspaceRoot, 'approval-ui-fixture.mjs');
await writeFile(delayedCleanupScript, "import { unlinkSync } from 'node:fs'; setTimeout(() => { unlinkSync('fixture.txt'); process.stdout.write('APPROVAL_UI_FIXTURE_REMOVED'); }, 3000);\n");

async function freePort() {
  const server = createServer();
  await new Promise(resolveListen => server.listen(0, '127.0.0.1', resolveListen));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Could not allocate a local test port.');
  await new Promise(resolveClose => server.close(() => resolveClose()));
  return address.port;
}

async function waitFor(url, child) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (child.exitCode !== null || child.signalCode !== null) throw new Error('Acceptance test server exited before becoming ready.');
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch { /* The server is still starting. */ }
    await delay(250);
  }
  throw new Error('Timed out waiting for ' + url);
}

async function stop(child) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  const exited = once(child, 'exit').catch(() => undefined);
  child.kill('SIGTERM');
  await Promise.race([exited, delay(5000)]);
  if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
}

const apiPort = await freePort();
let webPort = await freePort();
while (webPort === apiPort) webPort = await freePort();
const env = {
  ...process.env,
  MYCOMIND_HOME: join(e2eHome, 'home'),
  MYCOMIND_DB_PATH: join(e2eHome, 'home', 'db.sqlite'),
  MYCOMIND_APPROVAL_DB: join(e2eHome, 'home', 'approvals.sqlite'),
  MYCOMIND_APPROVAL_DB_PATH: join(e2eHome, 'home', 'approvals.sqlite'),
  MYCOMIND_DATA_DIR: join(e2eHome, 'home', 'data'),
  MYCOMIND_PUBLIC_DIR: join(e2eHome, 'home', 'public'),
  MYCOMIND_PROJECT_PATH: join(e2eHome, 'home', 'workspace'),
  MYCOMIND_PROJECTS_ROOT: join(e2eHome, 'home', 'projects'),
  PORT: String(apiPort),
  MYCOMIND_API_PORT: String(apiPort),
  MYCOMIND_WEB_PORT: String(webPort),
  MYCOMIND_WEB_ORIGIN: 'http://127.0.0.1:' + webPort
};
Object.assign(process.env, env);
await mkdir(env.MYCOMIND_HOME, { recursive: true });
await mkdir(env.MYCOMIND_DATA_DIR, { recursive: true });
await mkdir(env.MYCOMIND_PUBLIC_DIR, { recursive: true });
await mkdir(env.MYCOMIND_PROJECT_PATH, { recursive: true });
await mkdir(env.MYCOMIND_PROJECTS_ROOT, { recursive: true });

let api;
let web;
let browser;
let rootId = '';
let approvalId = '';
let success = false;
const startApi = () => spawn(process.execPath, ['--import', 'tsx', 'apps/server/src/index.ts'], { cwd: projectRoot, env, stdio: 'ignore' });
try {
  api = startApi();
  web = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--config', 'apps/web/vite.config.ts', '--host', '127.0.0.1', '--port', String(webPort), '--strictPort'], { cwd: projectRoot, env, stdio: 'ignore' });
  await waitFor('http://127.0.0.1:' + apiPort + '/health', api);
  await waitFor('http://127.0.0.1:' + webPort + '/', web);

  const rootResponse = await fetch('http://127.0.0.1:' + apiPort + '/api/filesystem/roots', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ path: workspaceRoot, access: 'read-write' })
  });
  assert.equal(rootResponse.status, 201);
  rootId = (await rootResponse.json()).root.id;

  const { requestLocalProcessStart } = await import('../apps/server/src/providers/local-process-manager.ts');
  const request = await requestLocalProcessStart({
    rootId, cwd: '.', executable: 'npm', args: ['exec', '--offline', '--', 'node', 'approval-ui-fixture.mjs'],
    reason: 'Run the temporary fixture cleanup only after owner approval.'
  });
  assert.equal(request.status, 'approval_required');
  if (request.status !== 'approval_required') throw new Error('High-risk fixture command did not require approval.');
  approvalId = request.approvalId;
  assert.equal(existsSync(fixturePath), true);

  const chromePath = [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium'
  ].find(path => existsSync(path));
  browser = await chromium.launch({ headless: true, ...(chromePath ? { executablePath: chromePath } : {}) });
  const page = await browser.newPage();
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto('http://127.0.0.1:' + webPort + '/', { waitUntil: 'domcontentloaded' });
  await page.getByText('Approvals', { exact: true }).first().click();
  const card = page.locator('.approval-card').filter({ hasText: 'approval-ui-fixture.mjs' });
  await card.waitFor({ timeout: 20_000 });
  const approve = card.getByRole('button', { name: 'Approve & run once' });
  assert.equal(await approve.count(), 1);
  await approve.click();
  await page.getByText('Approved. The check is running; status and output will update here.').waitFor({ timeout: 10_000 });

  // Restart only the API process while the detached native supervisor keeps the command alive.
  await stop(api);
  api = startApi();
  await waitFor('http://127.0.0.1:' + apiPort + '/health', api);

  let completed = null;
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const response = await fetch('http://127.0.0.1:' + apiPort + '/api/approvals?status=all');
    const data = await response.json();
    completed = data.approvals.find(item => item.id === approvalId);
    if (completed?.status === 'executed' || completed?.status === 'failed') break;
    await delay(250);
  }
  assert.equal(completed?.status, 'executed', JSON.stringify(completed));
  assert.equal(completed?.process?.status, 'succeeded', JSON.stringify(completed?.process));
  assert.equal(completed?.process?.exitCode, 0);
  assert.equal(existsSync(fixturePath), false);

  await page.getByRole('button', { name: 'History' }).click();
  await page.waitForTimeout(500);
  const historyText = await page.locator('.approval-card').filter({ hasText: 'approval-ui-fixture.mjs' }).innerText();
  assert.match(historyText, /Executed/);
  assert.deepEqual(pageErrors, []);
  success = true;
  console.log(JSON.stringify({
    status: 'passed',
    workflow: 'real Chrome UI -> Approvals -> exact owner approval -> API restart -> supervisor reattachment -> process completion -> History',
    approvalStatus: completed.status,
    processStatus: completed.process.status,
    exitCode: completed.process.exitCode,
    fixtureRemoved: !existsSync(fixturePath),
    browserPageErrors: pageErrors.length
  }, null, 2));
} finally {
  if (approvalId && !success) {
    try {
      const response = await fetch('http://127.0.0.1:' + apiPort + '/api/approvals?status=all');
      const data = await response.json();
      const record = data.approvals.find(item => item.id === approvalId);
      if (record?.status === 'pending') await fetch('http://127.0.0.1:' + apiPort + '/api/approvals/' + approvalId + '/reject', { method: 'POST' });
      if (record?.status === 'executing') await fetch('http://127.0.0.1:' + apiPort + '/api/approvals/' + approvalId + '/cancel', { method: 'POST' });
    } catch { /* The isolated server may already be unavailable. */ }
  }
  if (rootId) await fetch('http://127.0.0.1:' + apiPort + '/api/filesystem/roots/' + rootId, { method: 'DELETE' }).catch(() => undefined);
  await browser?.close().catch(() => undefined);
  await stop(web);
  await stop(api);
  const db = await import('../apps/server/src/db.ts').catch(() => null);
  db?.sqlite.close();
  await rm(e2eHome, { recursive: true, force: true });
}
