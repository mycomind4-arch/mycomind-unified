import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const root = path.resolve(new URL('..', import.meta.url).pathname);
const script = path.join(root, 'scripts/capability-bundle.mjs');
const temporary = [];
async function tempDir(prefix) {
  const dir = await mkdtemp(path.join(os.tmpdir(), prefix));
  temporary.push(dir);
  return dir;
}
function run(home, ...args) {
  const result = spawnSync(process.execPath, [script, ...args], {
    cwd: root, encoding: 'utf8', env: { ...process.env, MYCOMIND_HOME: home }
  });
  return result;
}
async function skill(home, id = 'sample-skill') {
  const dir = path.join(home, 'workspace/agent/skills', id);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, 'SKILL.md'), [
    '---', 'name: sample-skill', 'description: Test skill', '---', '',
    '# Sample', '## Purpose', 'A test procedure.', '## Source status', '**RECOVERED**',
    '## Operating workflow', '1. Inspect.', '## Safety and quality boundaries', '- Do not execute external actions.'
  ].join('\n'));
  return dir;
}
afterEach(async () => { await Promise.all(temporary.splice(0).map(dir => rm(dir, { recursive: true, force: true }))); });

test('exports, inspects, installs, disables and re-enables a skill without overwriting', async () => {
  const sourceHome = await tempDir('mycomind-bundle-source-');
  const home = await tempDir('mycomind-bundle-install-');
  const output = await tempDir('mycomind-bundle-output-');
  await skill(sourceHome);
  const bundle = path.join(output, 'sample-skill.mcap');
  let result = run(sourceHome, 'export-skill', 'sample-skill', bundle);
  assert.equal(result.status, 0, result.stderr);
  result = run(home, 'inspect', bundle);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /"valid": true/);
  result = run(home, 'install', bundle);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout.includes('installed_unreviewed'), true);
  assert.equal(await import('node:fs/promises').then(fs => fs.access(path.join(home, 'workspace/agent/skills/sample-skill')).then(() => true).catch(() => false)), false);
  const registry = JSON.parse(await readFile(path.join(home, 'capabilities/registry.json'), 'utf8'));
  assert.equal(registry.capabilities[0].status, 'installed_unreviewed');
  result = run(home, 'enable', 'sample-skill');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /--reviewed/);
  result = run(home, 'enable', 'sample-skill', '--reviewed');
  assert.equal(result.status, 0, result.stderr);
  result = run(home, 'disable', 'sample-skill');
  assert.equal(result.status, 0, result.stderr);
  let updated = JSON.parse(await readFile(path.join(home, 'capabilities/registry.json'), 'utf8'));
  assert.equal(updated.capabilities[0].status, 'disabled');
  result = run(home, 'enable', 'sample-skill', '--reviewed');
  assert.equal(result.status, 0, result.stderr);
  updated = JSON.parse(await readFile(path.join(home, 'capabilities/registry.json'), 'utf8'));
  assert.equal(updated.capabilities[0].status, 'active_owner_reviewed');
  assert.match(await readFile(path.join(home, 'workspace/agent/skills/sample-skill/SKILL.md'), 'utf8'), /Safety and quality boundaries/);
});

test('rejects a tampered payload before installation', async () => {
  const sourceHome = await tempDir('mycomind-bundle-source-');
  const home = await tempDir('mycomind-bundle-install-');
  const output = await tempDir('mycomind-bundle-output-');
  await skill(sourceHome);
  const bundle = path.join(output, 'tamper.mcap');
  let result = run(sourceHome, 'export-skill', 'sample-skill', bundle);
  assert.equal(result.status, 0, result.stderr);
  await writeFile(path.join(bundle, 'payload/SKILL.md'), 'tampered');
  result = run(home, 'install', bundle);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /integrity check failed/);
});

test('exports and stages an engine bundle without activating or executing it', async () => {
  const home = await tempDir('mycomind-engine-home-');
  const output = await tempDir('mycomind-engine-output-');
  const packageDir = await (async () => { const dir = await import('node:fs/promises').then(fs => fs.mkdtemp(path.join(root, 'packages/capability-engine-test-'))); temporary.push(dir); return dir; })();
  await writeFile(path.join(packageDir, 'package.json'), JSON.stringify({ name: '@mycomind/test-engine', version: '1.2.3', scripts: { install: 'node install.js' } }));
  await writeFile(path.join(packageDir, 'index.js'), 'throw new Error("must never execute");');
  const bundle = path.join(output, 'test-engine.mcap');
  let result = run(home, 'export-engine', packageDir, bundle);
  assert.equal(result.status, 0, result.stderr);
  result = run(home, 'install', bundle);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /installed_inactive/);
  const registry = JSON.parse(await readFile(path.join(home, 'capabilities/registry.json'), 'utf8'));
  assert.equal(registry.capabilities[0].status, 'installed_inactive');
  const installed = path.join(home, registry.capabilities[0].path);
  assert.match(await readFile(path.join(installed, 'index.js'), 'utf8'), /must never execute/);
  await rm(packageDir, { recursive: true, force: true });
});

test('rejects path traversal and refuses to overwrite an existing bundle', async () => {
  const home = await tempDir('mycomind-bundle-source-');
  const output = await tempDir('mycomind-bundle-output-');
  await skill(home);
  const bundle = path.join(output, 'sample.mcap');
  assert.equal(run(home, 'export-skill', 'sample-skill', bundle).status, 0);
  const second = run(home, 'export-skill', 'sample-skill', bundle);
  assert.equal(second.status, 1);
  assert.match(second.stderr, /already exists/);
  const manifest = JSON.parse(await readFile(path.join(bundle, 'manifest.json'), 'utf8'));
  manifest.payload.files[0].path = '../escape';
  await writeFile(path.join(bundle, 'manifest.json'), JSON.stringify(manifest));
  const inspected = run(home, 'inspect', bundle);
  assert.equal(inspected.status, 1);
  assert.match(inspected.stderr, /Unsafe path/);
});
