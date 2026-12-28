import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const allowedApps = new Set([
  'Google Chrome', 'Safari', 'Firefox', 'Visual Studio Code', 'Xcode',
  'Finder', 'Preview', 'Terminal', 'TextEdit', 'Activity Monitor',
  'Notes', 'Calendar', 'Mail', 'Pages', 'Numbers', 'Keynote', 'Photos', 'Music'
]);

function assertMacOS() {
  if (process.platform !== 'darwin') throw new Error('Native desktop application control is currently supported on macOS only.');
}
function assertAllowedApp(name: string) {
  const app = String(name || '').trim();
  if (!allowedApps.has(app)) throw new Error('That application is not in MycoMind’s explicit desktop application allowlist.');
  return app;
}

export async function listNativeDesktopApps() {
  assertMacOS();
  const [{ stdout: list }, { stdout: front }] = await Promise.all([
    execFileAsync('/usr/bin/lsappinfo', ['list'], { timeout: 8000, maxBuffer: 512 * 1024 }),
    execFileAsync('/usr/bin/lsappinfo', ['front'], { timeout: 8000, maxBuffer: 32 * 1024 })
  ]);
  const lines = list.split('\n');
  const starts = lines.map((line, index) => ({ line: line.trim(), index })).filter(item => {
    const marker = item.line.indexOf(') "');
    return marker > 0 && /^\d+$/.test(item.line.slice(0, marker).trim());
  });
  const records = starts.map((item, position) => {
    const block = lines.slice(item.index, starts[position + 1]?.index ?? lines.length).join('\n');
    const marker = item.line.indexOf(') "');
    const name = item.line.slice(marker + 3).split('"')[0];
    const asn = 'ASN:' + (item.line.split('ASN:')[1] || '').split(' ')[0];
    const bundleId = (block.split('bundleID="')[1] || '').split('"')[0];
    const pid = Number((block.split('pid = ')[1] || '').split(' ')[0]);
    return { name, asn, bundleId, pid };
  }).filter(item => item.name && item.bundleId && Number.isFinite(item.pid));
  const runningApps = records;
  const frontmostApp = runningApps.find(app => app.asn === front.trim())?.name || null;
  return { platform: 'macos', frontmostApp, runningApps, interaction: 'read-only LaunchServices inventory; no screen content or input captured' };
}

export async function inspectNativeDesktopApp(appInput: string) {
  assertMacOS();
  const app = assertAllowedApp(appInput);
  const { stdout } = await execFileAsync('/usr/bin/lsappinfo', ['info', '-app', app], { timeout: 8000, maxBuffer: 64 * 1024 });
  if (!stdout.trim()) return { app, running: false };
  const bundleId = stdout.match(/bundleID="([^"]+)"/)?.[1] || null;
  const pid = Number(stdout.match(/pid = (\d+)/)?.[1] || 0) || null;
  const state = stdout.match(/type="([^"]+)"/)?.[1] || null;
  const frontmost = (await listNativeDesktopApps()).frontmostApp === app;
  const accessibility = await getNativeDesktopAccessibilityStatus().catch(() => null);
  const accessibilityTrusted = accessibility?.accessibilityTrusted === true;
  return {
    app, running: Boolean(pid), pid, bundleId, state, frontmost,
    accessibilityTrusted,
    windows: null,
    windowInspection: accessibilityTrusted ? 'available_with_accessibility_permission' : 'not_available_without_macos_accessibility_permission',
    note: accessibilityTrusted
      ? 'LaunchServices metadata only; use desktop window inspection for the bounded accessibility tree.'
      : 'LaunchServices metadata only. Grant Accessibility permission to MycoMind Desktop Bridge to enable window-level inspection and controlled GUI interaction.'
  };
}

export async function openNativeDesktopApp(appInput: string) {
  assertMacOS();
  const app = assertAllowedApp(appInput);
  await execFileAsync('/usr/bin/open', ['-a', app], { timeout: 15000, maxBuffer: 64 * 1024 });
  return { app, requested: 'open', accepted: true, note: 'The OS was asked to launch or activate the allowlisted app. Inspect it separately to verify its state.' };
}

export async function activateNativeDesktopApp(appInput: string) {
  assertMacOS();
  const app = assertAllowedApp(appInput);
  await execFileAsync('/usr/bin/open', ['-a', app], { timeout: 15000, maxBuffer: 64 * 1024 });
  return { app, requested: 'activate', accepted: true, note: 'The OS was asked to bring the allowlisted app forward. Inspect it separately to verify focus.' };
}

function nativeDesktopBridgeBinaryPath() {
  const app = process.env.MYCOMIND_NATIVE_BRIDGE_APP
    ? resolve(process.env.MYCOMIND_NATIVE_BRIDGE_APP)
    : join(process.env.MYCOMIND_HOME || join(homedir(), '.mycomind'), 'native', 'MyCoMindDesktopBridge.app');
  return join(app, 'Contents', 'MacOS', 'MyCoMindDesktopBridge');
}

async function runNativeDesktopBridge(args: string[], maxBuffer = 2 * 1024 * 1024) {
  assertMacOS();
  const binary = nativeDesktopBridgeBinaryPath();
  if (!existsSync(binary)) throw new Error('MycoMind Desktop Bridge is not built. Run npm run build:desktop-bridge first.');
  try {
    const { stdout } = await execFileAsync(binary, args, { timeout: 20000, maxBuffer });
    return JSON.parse(stdout.trim()) as Record<string, unknown>;
  } catch (error) {
    const stdout = String((error as { stdout?: string }).stdout || '').trim();
    if (stdout) {
      try {
        const result = JSON.parse(stdout) as Record<string, unknown>;
        const details = Object.fromEntries(Object.entries(result).filter(([key]) => !['ok','error','message'].includes(key)));
        const suffix = Object.keys(details).length ? ' Diagnostics: ' + JSON.stringify(details) : '';
        throw new Error(String(result.error || result.message || 'Native desktop bridge rejected the request.') + suffix);
      } catch (parseError) {
        if (parseError instanceof Error && parseError.message !== 'Unexpected end of JSON input') throw parseError;
      }
    }
    throw error;
  }
}

export async function getNativeDesktopAccessibilityStatus() {
  return runNativeDesktopBridge(['status']);
}

/** Request macOS-owned TCC consent UI. Call only after an explicit user request. */
export async function requestNativeDesktopPermissions() {
  return runNativeDesktopBridge(['request-permissions']);
}

export async function inspectNativeDesktopWindowTree(appInput: string) {
  const app = assertAllowedApp(appInput);
  return runNativeDesktopBridge(['inspect', app]);
}

export async function raiseNativeDesktopWindow(appInput: string, windowIndexInput: unknown, windowTitleInput: unknown, windowIdentifierInput: unknown) {
  const app = assertAllowedApp(appInput);
  const windowIndex = Number(windowIndexInput);
  if (!Number.isInteger(windowIndex) || windowIndex < 0 || windowIndex > 19) throw new Error('Window index must be between 0 and 19.');
  if (typeof windowTitleInput !== 'string' || windowTitleInput.length > 160 || typeof windowIdentifierInput !== 'string' || windowIdentifierInput.length > 160) {
    throw new Error('A fresh inspected window title and identifier are required.');
  }
  return runNativeDesktopBridge(['raise', app, String(windowIndex), windowTitleInput, windowIdentifierInput]);
}

export async function captureNativeDesktopWindow(appInput: string, windowIndexInput: unknown) {
  const app = assertAllowedApp(appInput);
  const windowIndex = Number(windowIndexInput);
  if (!Number.isInteger(windowIndex) || windowIndex < 0 || windowIndex > 19) throw new Error('Window index must be between 0 and 19.');
  return runNativeDesktopBridge(['screenshot', app, String(windowIndex)], 16 * 1024 * 1024);
}

export async function pressNativeDesktopElement(appInput: string, pathInput: unknown, fingerprintInput: unknown) {
  const app = assertAllowedApp(appInput);
  if (!Array.isArray(pathInput) || pathInput.length < 2 || pathInput.length > 17
    || pathInput.some(value => !Number.isInteger(value) || Number(value) < 0 || Number(value) > 49)) {
    throw new Error('Choose an exact accessibility path returned by desktop window inspection.');
  }
  if (!fingerprintInput || typeof fingerprintInput !== 'object' || Array.isArray(fingerprintInput)) {
    throw new Error('A fresh inspected UI-control fingerprint is required.');
  }
  const fingerprint = fingerprintInput as Record<string, unknown>;
  const expected = ['role', 'title', 'label', 'help', 'identifier', 'windowTitle', 'windowIdentifier'];
  if (expected.some(key => typeof (fingerprint[key] ?? '') !== 'string' || String(fingerprint[key] ?? '').length > 160)) {
    throw new Error('The inspected UI-control fingerprint is invalid.');
  }
  const windowId = String(fingerprint.windowId ?? '');
  if (windowId && !/^[1-9]\d{0,9}$/.test(windowId)) throw new Error('The inspected UI-control window ID is invalid.');
  const path = pathInput.map(Number);
  const encodedFingerprint = Buffer.from(JSON.stringify({ ...Object.fromEntries(expected.map(key => [key, String(fingerprint[key] ?? '')])), windowId })).toString('base64');
  return runNativeDesktopBridge(['press', app, path.join(','), encodedFingerprint]);
}

export async function setNativeDesktopElementValue(appInput: string, pathInput: unknown, fingerprintInput: unknown, textInput: unknown) {
  const app = assertAllowedApp(appInput);
  if (!Array.isArray(pathInput) || pathInput.length < 2 || pathInput.length > 17
    || pathInput.some(value => !Number.isInteger(value) || Number(value) < 0 || Number(value) > 49)) {
    throw new Error('Choose an exact accessibility path returned by desktop window inspection.');
  }
  if (!fingerprintInput || typeof fingerprintInput !== 'object' || Array.isArray(fingerprintInput)) {
    throw new Error('A fresh inspected text-field fingerprint is required.');
  }
  const fingerprint = fingerprintInput as Record<string, unknown>;
  const expected = ['role', 'title', 'label', 'help', 'identifier', 'windowTitle', 'windowIdentifier', 'valueFingerprint'];
  if (expected.some(key => typeof fingerprint[key] !== 'string' || String(fingerprint[key]).length > 160)
    || !/^[a-f0-9]{64}$/.test(String(fingerprint.valueFingerprint || ''))
    || !/^[1-9]\d{0,9}$/.test(String(fingerprint.windowId || ''))) {
    throw new Error('The inspected text-field fingerprint is invalid or has no stable window ID.');
  }
  if (typeof textInput !== 'string' || Buffer.byteLength(textInput, 'utf8') > 10000 || textInput.includes('\0')) {
    throw new Error('Text entry must be a UTF-8 string no larger than 10 KB and contain no NUL characters.');
  }
  const path = pathInput.map(Number);
  const encodedFingerprint = Buffer.from(JSON.stringify({ ...Object.fromEntries(expected.map(key => [key, String(fingerprint[key])])), windowId: String(fingerprint.windowId) })).toString('base64');
  const encodedText = Buffer.from(textInput, 'utf8').toString('base64');
  return runNativeDesktopBridge(['set-value', app, path.join(','), encodedFingerprint, encodedText]);
}


export async function sendNativeDesktopInput(appInput: string, windowIndexInput: unknown, windowIdInput: unknown, windowTitleInput: unknown, windowIdentifierInput: unknown, actionInput: unknown, arg1Input: unknown, arg2Input: unknown) {
  const app = assertAllowedApp(appInput);
  const windowIndex = Number(windowIndexInput);
  if (!Number.isInteger(windowIndex) || windowIndex < 0 || windowIndex > 19) throw new Error('Window index must be between 0 and 19.');
  const windowId = Number(windowIdInput);
  if (!Number.isSafeInteger(windowId) || windowId <= 0 || windowId > 0xffffffff) throw new Error('A fresh stable macOS window ID is required.');
  if (typeof windowTitleInput !== 'string' || windowTitleInput.length > 160 || typeof windowIdentifierInput !== 'string' || windowIdentifierInput.length > 160) throw new Error('A fresh inspected window title and identifier are required.');
  const action = String(actionInput || '');
  const arg1 = String(arg1Input ?? '');
  const arg2 = String(arg2Input ?? '');
  if (action === 'key' && !['tab','return','escape','space','left','right','up','down','home','end','pageup','pagedown','backspace','forwarddelete'].includes(arg1.toLowerCase())) throw new Error('That key is not in the safe navigation-key allowlist.');
  if (action === 'click') {
    const x = Number(arg1), y = Number(arg2);
    if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x > 10000 || y > 10000) throw new Error('Mouse coordinates must be non-negative and bounded.');
  } else if (action === 'scroll') {
    const dx = Number(arg1), dy = Number(arg2);
    if (!Number.isInteger(dx) || !Number.isInteger(dy) || Math.abs(dx) > 1200 || Math.abs(dy) > 1200 || (dx === 0 && dy === 0)) throw new Error('Scroll deltas must be non-zero integers within +/-1200.');
  } else if (action !== 'key') throw new Error('Input action must be key, click or scroll.');
  return runNativeDesktopBridge(['input', app, String(windowIndex), windowTitleInput, windowIdentifierInput, action, arg1, arg2, '', '', String(windowId)]);
}

export const nativeDesktopAllowedApps = [...allowedApps].sort();
