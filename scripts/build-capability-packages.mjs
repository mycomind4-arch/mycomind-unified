#!/usr/bin/env node
/**
 * Build every workspace package that declares a `build` script.
 *
 * The capability validator checks that each declared export target exists on
 * disk, so those packages must be compiled before `validate:capabilities` or
 * `verify:capability-execution` can produce a meaningful result. Packages are
 * built in dependency order, then retried once in case a declaration-order
 * build pulled in a package that had not been compiled yet.
 *
 * Local-only: no network access, no publishing.
 */
import { execFile } from 'node:child_process';
import { readFile, readdir } from 'node:fs/promises';
import { promisify } from 'node:util';
import path from 'node:path';

const run = promisify(execFile);
const repoRoot = path.resolve(new URL('..', import.meta.url).pathname);
const packagesRoot = path.join(repoRoot, 'packages');

async function loadPackages() {
  const entries = await readdir(packagesRoot, { withFileTypes: true });
  const packages = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const manifestPath = path.join(packagesRoot, entry.name, 'package.json');
    let manifest;
    try {
      manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
    } catch {
      continue;
    }
    if (!manifest.scripts?.build) continue;
    packages.push({
      dir: entry.name,
      name: manifest.name || entry.name,
      workspaceDeps: Object.keys({ ...manifest.dependencies, ...manifest.devDependencies, ...manifest.peerDependencies })
        .filter(dependency => dependency.startsWith('@mycomind/') || dependency.startsWith('packages/'))
    });
  }
  return packages;
}

function orderByDependencies(packages) {
  const byName = new Map(packages.map(item => [item.name, item]));
  const ordered = [];
  const visiting = new Set();
  const visited = new Set();
  function visit(item) {
    if (visited.has(item.name)) return;
    if (visiting.has(item.name)) return;
    visiting.add(item.name);
    for (const dependency of item.workspaceDeps) {
      const target = byName.get(dependency);
      if (target) visit(target);
    }
    visiting.delete(item.name);
    visited.add(item.name);
    ordered.push(item);
  }
  for (const item of packages) visit(item);
  return ordered;
}

async function build(item) {
  try {
    await run('npm', ['run', 'build', '--prefix', path.join('packages', item.dir)], {
      cwd: repoRoot,
      env: process.env,
      maxBuffer: 32 * 1024 * 1024
    });
    return { dir: item.dir, ok: true };
  } catch (error) {
    const output = `${error.stdout || ''}${error.stderr || ''}`.trim();
    return { dir: item.dir, ok: false, output: output.split('\n').slice(-12).join('\n') };
  }
}

const packages = orderByDependencies(await loadPackages());
console.log(`Building ${packages.length} capability packages in dependency order.`);

const failures = [];
for (const item of packages) {
  const result = await build(item);
  if (result.ok) {
    console.log(`  built ${item.dir}`);
  } else {
    failures.push(result);
    console.log(`  FAILED ${item.dir}`);
  }
}

if (failures.length) {
  // One retry: an earlier failure can be caused by a package that was not yet compiled.
  console.log(`Retrying ${failures.length} failed package(s) after the first pass.`);
  const retry = [];
  for (const failure of failures) {
    const item = packages.find(candidate => candidate.dir === failure.dir);
    const result = await build(item);
    if (result.ok) {
      console.log(`  built ${item.dir} on retry`);
    } else {
      retry.push(result);
      console.log(`  STILL FAILING ${item.dir}\n${result.output}`);
    }
  }
  if (retry.length) {
    console.error(`\n${retry.length} capability package(s) failed to build.`);
    process.exit(1);
  }
}

console.log('All capability packages built.');
