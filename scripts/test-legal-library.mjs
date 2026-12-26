#!/usr/bin/env node
/**
 * Run the legal-intelligence-library Python test suites.
 *
 * These packages live under engines/ and are deliberately dependency-light, so
 * they are discovered and run here instead of through the npm workspace test
 * runner. Any suite that exists must pass; a suite that reports "no tests
 * found" is treated as a failure so a silently empty package cannot pass.
 */
import { execFile } from 'node:child_process';
import { readdir, stat } from 'node:fs/promises';
import { promisify } from 'node:util';
import path from 'node:path';

const run = promisify(execFile);
const repoRoot = path.resolve(new URL('..', import.meta.url).pathname);
const libraryRoot = path.join(repoRoot, 'engines', 'legal-intelligence-library');

async function findSuites() {
  const suites = [];
  for (const entry of await readdir(libraryRoot, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const testsDir = path.join(libraryRoot, entry.name, 'tests');
    try {
      if (!(await stat(testsDir)).isDirectory()) continue;
    } catch {
      continue;
    }
    suites.push({ name: entry.name, dir: path.join(libraryRoot, entry.name) });
  }
  return suites;
}

const suites = await findSuites();
if (!suites.length) {
  console.error('No legal-intelligence-library test suites were found.');
  process.exit(1);
}

let totalTests = 0;
let totalSkipped = 0;
const failures = [];

for (const suite of suites) {
  try {
    const { stdout, stderr } = await run('python3', ['-m', 'unittest', 'discover', '-s', 'tests', '-v'], {
      cwd: suite.dir,
      maxBuffer: 16 * 1024 * 1024
    });
    const output = `${stdout}${stderr}`;
    const ran = /Ran (\d+) tests?/.exec(output);
    const skipped = /skipped=(\d+)/.exec(output);
    const count = ran ? Number(ran[1]) : 0;
    if (count === 0) {
      failures.push({ name: suite.name, output: 'Suite ran zero tests.' });
      console.log(`  FAILED ${suite.name}: zero tests discovered`);
      continue;
    }
    totalTests += count;
    if (skipped) totalSkipped += Number(skipped[1]);
    console.log(`  passed ${suite.name} (${count} tests)`);
  } catch (error) {
    const output = `${error.stdout || ''}${error.stderr || ''}`.trim();
    failures.push({ name: suite.name, output: output.split('\n').slice(-20).join('\n') });
    console.log(`  FAILED ${suite.name}`);
  }
}

console.log(`\nLegal intelligence library: ${totalTests} tests passed across ${suites.length - failures.length} suites${totalSkipped ? `, ${totalSkipped} skipped` : ''}.`);

if (failures.length) {
  for (const failure of failures) console.error(`\n--- ${failure.name} ---\n${failure.output}`);
  console.error(`\n${failures.length} legal suite(s) failed.`);
  process.exit(1);
}
