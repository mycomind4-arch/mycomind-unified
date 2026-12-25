import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const root = path.resolve(new URL('..', import.meta.url).pathname);
const script = path.join(root, 'scripts/embedded-toolchain-doctor.mjs');

test('embedded toolchain doctor emits a bounded read-only JSON inventory', () => {
  const result = spawnSync(process.execPath, [script, '--json'], { cwd: root, encoding: 'utf8', timeout: 15000 });
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.equal(report.schemaVersion, 1);
  assert.equal(report.readOnly, true);
  assert.ok(Array.isArray(report.tools));
  assert.ok(report.tools.some(tool => tool.name === 'esptool'));
  assert.ok(report.tools.every(tool => typeof tool.available === 'boolean'));
  assert.ok(Array.isArray(report.serialPorts));
  assert.equal(report.usb.status, 'not_requested');
  assert.match(report.notes.join(' '), /does not install, flash, erase, connect to, or modify hardware/);
});
