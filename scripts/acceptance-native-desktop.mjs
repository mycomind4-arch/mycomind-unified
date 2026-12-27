import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import * as bridge from '../apps/server/src/providers/native-desktop-control.ts';

const root = await mkdtemp(join(tmpdir(), 'myco-desktop-acceptance-'));
const fixtureName = `MycoCommander-acceptance-${root.split('/').pop()}.txt`;
const file = join(root, fixtureName);
await writeFile(file, 'MycoCommander acceptance fixture\n');
let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('PASS', name); }
  catch (e) { failed++; console.error('FAIL', name, e.message); }
}
const app = 'TextEdit';
async function window() {
  const tree = await bridge.inspectNativeDesktopWindowTree(app);
  const w = tree.windows?.find(x => x.title === fixtureName);
  assert.ok(w, 'fixture window not found');
  return w;
}
function flatten(w) { return [w, ...(w.children || []).flatMap(flatten)]; }
function fingerprint(e,w) {
  return {role:e.role, title:e.title || '', label:e.label || '', help:e.help || '', identifier:e.identifier || '', windowTitle:w.title || '', windowIdentifier:w.identifier || '', windowId:String(w.windowId || ''), valueFingerprint:e.valueFingerprint || ''};
}
try {
  await test('permissions', async () => {
    const s = await bridge.getNativeDesktopAccessibilityStatus();
    assert.equal(s.accessibilityTrusted,true); assert.equal(s.screenCaptureTrusted,true);
  });
  await test('application inventory', async () => assert.ok((await bridge.listNativeDesktopApps()).runningApps.length));
  await test('reject unapproved app', async () => assert.rejects(bridge.openNativeDesktopApp('System Settings'), /allowlist/));
  execFileSync('/usr/bin/open',['-a',app,file]);
  for(let i=0;i<20;i++) { try { await window(); break; } catch { await new Promise(r=>setTimeout(r,500)); } }
  await test('inspect fixture', async () => assert.ok((await window()).windowId));
  await test('capture fixture window', async () => {
    const w=await window(); const s=await bridge.captureNativeDesktopWindow(app,w.path[0]);
    assert.equal(s.ok,true); assert.ok(s.imageBase64?.length>100); assert.equal(s.windowId,w.windowId);
  });
  await test('raise fixture', async () => {
    const w=await window(); const r=await bridge.raiseNativeDesktopWindow(app,w.path[0],w.title,w.identifier||''); assert.equal(r.ok,true);
  });
  await test('set fixture text and verify fingerprint', async () => {
    const w=await window(), e=flatten(w).find(x=>x.role==='AXTextArea' && x.valueFingerprint);
    assert.ok(e); const before=e.valueFingerprint;
    const r=await bridge.setNativeDesktopElementValue(app,e.path,fingerprint(e,w),'MycoCommander live edit verified\n');
    assert.equal(r.ok,true);
    const next=flatten(await window()).find(x=>x.role==='AXTextArea' && x.valueFingerprint);
    assert.ok(next); assert.notEqual(next.valueFingerprint,before);
  });
  await test('reject stale text fingerprint', async () => {
    const w=await window(), e=flatten(w).find(x=>x.role==='AXTextArea' && x.valueFingerprint);
    await assert.rejects(bridge.setNativeDesktopElementValue(app,e.path,{...fingerprint(e,w),valueFingerprint:'0'.repeat(64)},'stale'),/match|changed|fingerprint/i);
  });
  await test('navigation key', async () => {
    const w=await window(); const r=await bridge.sendNativeDesktopInput(app,w.path[0],w.windowId,w.title,w.identifier||'','key','left',''); assert.equal(r.ok,true);
  });
  await test('mouse click bounded', async () => {
    const w=await window(); const r=await bridge.sendNativeDesktopInput(app,w.path[0],w.windowId,w.title,w.identifier||'','click','150','120'); assert.equal(r.ok,true);
  });
  await test('scroll', async () => {
    const w=await window(); const r=await bridge.sendNativeDesktopInput(app,w.path[0],w.windowId,w.title,w.identifier||'','scroll','0','20'); assert.equal(r.ok,true);
  });
  await test('reject wrong window identity', async () => {
    const w=await window(); await assert.rejects(bridge.sendNativeDesktopInput(app,w.path[0],w.windowId,'wrong title',w.identifier||'','key','left',''),/match|identified/i);
  });
  await test('reject unsafe key', async () => {
    const w=await window(); await assert.rejects(bridge.sendNativeDesktopInput(app,w.path[0],w.windowId,w.title,w.identifier||'','key','command-q',''),/allowlist/);
  });
  await test('reject oversized text', async () => {
    const w=await window(), e=flatten(w).find(x=>x.role==='AXTextArea' && x.valueFingerprint);
    await assert.rejects(bridge.setNativeDesktopElementValue(app,e.path,fingerprint(e,w),'x'.repeat(10001)),/10 KB/);
  });
} finally { console.log('RESULT',JSON.stringify({passed,failed,fixture:root})); if(failed) process.exitCode=1; }
