import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import {
  activateNativeDesktopApp,
  captureNativeDesktopWindow,
  getNativeDesktopAccessibilityStatus,
  inspectNativeDesktopApp,
  inspectNativeDesktopWindowTree,
  listNativeDesktopApps,
  nativeDesktopAllowedApps,
  openNativeDesktopApp,
  pressNativeDesktopElement,
  setNativeDesktopElementValue,
  sendNativeDesktopInput,
  raiseNativeDesktopWindow
} from './native-desktop-control';

let tempRoot = '';
let previousBridgePath: string | undefined;

beforeAll(async () => {
  tempRoot = await mkdtemp(join(tmpdir(), 'mycomind-native-bridge-'));
  previousBridgePath = process.env.MYCOMIND_NATIVE_BRIDGE_APP;
  process.env.MYCOMIND_NATIVE_BRIDGE_APP = join(tempRoot, 'MyCoMindDesktopBridge.app');
  execFileSync('bash', ['scripts/build-native-desktop-bridge.sh'], {
    cwd: process.cwd(),
    env: { ...process.env, MYCOMIND_NATIVE_BRIDGE_APP: process.env.MYCOMIND_NATIVE_BRIDGE_APP },
    encoding: 'utf8',
    timeout: 120_000
  });
}, 120_000);

afterAll(async () => {
  if (previousBridgePath === undefined) delete process.env.MYCOMIND_NATIVE_BRIDGE_APP;
  else process.env.MYCOMIND_NATIVE_BRIDGE_APP = previousBridgePath;
  if (tempRoot) await rm(tempRoot, { recursive: true, force: true });
});

describe('native macOS desktop application control', () => {
  it('exposes a finite explicit app allowlist', () => {
    expect(nativeDesktopAllowedApps).toContain('Finder');
    expect(nativeDesktopAllowedApps).toContain('Google Chrome');
    expect(nativeDesktopAllowedApps).not.toContain('System Settings');
  });

  it('lists real running applications and frontmost app', async () => {
    const result = await listNativeDesktopApps();
    expect(result.platform).toBe('macos');
    expect(Array.isArray(result.runningApps)).toBe(true);
    expect(result.runningApps.length).toBeGreaterThan(0);
    expect(result.runningApps.some(app => app.name === 'Finder')).toBe(true);
    expect(typeof result.frontmostApp).toBe('string');
  });

  it('checks the dedicated bridge Accessibility permission without prompting', async () => {
    const status = await getNativeDesktopAccessibilityStatus();
    expect(status.platform).toBe('macos');
    expect(typeof status.accessibilityTrusted).toBe('boolean');
    expect(['granted', 'required']).toContain(status.permission);
    expect(typeof status.screenCaptureTrusted).toBe('boolean');
    expect(['granted', 'required']).toContain(status.screenCapturePermission);
  });

  it('inspects a real Finder accessibility tree when authorized, otherwise reports the precise permission gate', async () => {
    const status = await getNativeDesktopAccessibilityStatus();
    const result = await inspectNativeDesktopWindowTree('Finder');
    if (status.accessibilityTrusted) {
      expect(result.ok).toBe(true);
      expect(result.running).toBe(true);
      expect(result.bundleIdentifier).toBe('com.apple.finder');
      expect(result.windowCount).toBeGreaterThan(0);
      expect(Array.isArray(result.windows)).toBe(true);
    } else {
      expect(result.status).toBe('permission_required');
    }
  });

  it('refuses window screenshots until Screen Recording permission is granted without prompting', async () => {
    const status = await getNativeDesktopAccessibilityStatus();
    if (status.screenCaptureTrusted) return;
    const result = await captureNativeDesktopWindow('Finder', 0);
    expect(result.status).toBe('permission_required');
    expect(result.permission).toBe('screen_capture');
    expect(String(result.message)).toContain('Screen Recording');
  });

  it('inspects Finder process metadata using LaunchServices', async () => {
    const result = await inspectNativeDesktopApp('Finder');
    expect(result.app).toBe('Finder');
    expect(result.running).toBe(true);
    expect(result.pid).toBeGreaterThan(0);
    expect(result.bundleId).toBe('com.apple.finder');
    expect(result.windowInspection).toContain('accessibility');
  });

  it('rejects unapproved apps before invoking the operating system', async () => {
    await expect(inspectNativeDesktopApp('System Settings')).rejects.toThrow('allowlist');
    await expect(openNativeDesktopApp('System Settings')).rejects.toThrow('allowlist');
    await expect(activateNativeDesktopApp('System Settings')).rejects.toThrow('allowlist');
    await expect(inspectNativeDesktopWindowTree('System Settings')).rejects.toThrow('allowlist');
  });

  it('rejects stale or out-of-range window identities without raising a window', async () => {
    await expect(raiseNativeDesktopWindow('System Settings', 0, '', '')).rejects.toThrow('allowlist');
    await expect(raiseNativeDesktopWindow('Finder', 19, '', '')).rejects.toThrow('selected window no longer exists');
  });

  it('rejects stale or out-of-range accessibility paths without pressing a control', async () => {
    const fingerprint = { role: 'AXButton', title: 'Open', label: '', help: '', identifier: '', windowTitle: 'Finder', windowIdentifier: '' };
    await expect(pressNativeDesktopElement('System Settings', [0, 1], fingerprint)).rejects.toThrow('allowlist');
    await expect(pressNativeDesktopElement('Finder', [19, 19], fingerprint)).rejects.toThrow('window index is no longer valid');
  });

  it('rejects native text entry for unapproved apps, invalid paths and oversized payloads', async () => {
    const fingerprint = { role: 'AXTextField', title: '', label: 'Search', help: '', identifier: '', windowTitle: 'Finder', windowIdentifier: '', windowId: '4294967295', valueFingerprint: 'a'.repeat(64) };
    await expect(setNativeDesktopElementValue('System Settings', [0, 1], fingerprint, 'hello')).rejects.toThrow('allowlist');
    await expect(setNativeDesktopElementValue('Finder', [0, 50], fingerprint, 'hello')).rejects.toThrow('exact accessibility path');
    await expect(setNativeDesktopElementValue('Finder', [19, 1], fingerprint, 'hello')).rejects.toThrow('stable macOS window ID');
    await expect(setNativeDesktopElementValue('Finder', [0, 1], fingerprint, 'x'.repeat(10001))).rejects.toThrow('10 KB');
  });

  it('rejects unsafe or malformed native keyboard and mouse requests before dispatch', async () => {
    await expect(sendNativeDesktopInput('System Settings', 0, 4242, 'Settings', '', 'key', 'tab', '')).rejects.toThrow('allowlist');
    await expect(sendNativeDesktopInput('Finder', 0, 0, 'Finder', '', 'key', 'tab', '')).rejects.toThrow('stable macOS window ID');
    await expect(sendNativeDesktopInput('Finder', 0, 4242, 'Finder', '', 'key', 'command-q', '')).rejects.toThrow('safe navigation-key');
    await expect(sendNativeDesktopInput('Finder', 0, 4242, 'Finder', '', 'click', '-1', '20')).rejects.toThrow('non-negative');
    await expect(sendNativeDesktopInput('Finder', 0, 4242, 'Finder', '', 'scroll', '0', '0')).rejects.toThrow('non-zero');
    await expect(sendNativeDesktopInput('Finder', 0, 4242, 'Finder', '', 'scroll', '0', '1201')).rejects.toThrow('non-zero integers');
    await expect(sendNativeDesktopInput('Finder', 0, 4242, 'Finder', '', 'drag', '10', '20')).rejects.toThrow('must be key, click or scroll');
  });

  it('opens and activates Finder without injecting input', async () => {
    const opened = await openNativeDesktopApp('Finder');
    expect(opened.accepted).toBe(true);
    const activated = await activateNativeDesktopApp('Finder');
    expect(activated.accepted).toBe(true);
    expect(activated.requested).toBe('activate');
    const inspected = await inspectNativeDesktopApp('Finder');
    expect(inspected.running).toBe(true);
  });
});
