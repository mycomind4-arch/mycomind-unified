import { describe, expect, it } from 'vitest';
import { activateNativeDesktopApp, inspectNativeDesktopApp, listNativeDesktopApps, nativeDesktopAllowedApps, openNativeDesktopApp } from './native-desktop-control';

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

  it('inspects Finder windows using read-only accessibility metadata', async () => {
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
  });

  it('opens and activates Finder without injecting input', async () => {
    const opened = await openNativeDesktopApp('Finder');
    expect(opened.accepted).toBe(true);
    const activated = await activateNativeDesktopApp('Finder');
    expect(activated.accepted).toBe(true);
    const inspected = await inspectNativeDesktopApp('Finder');
    expect(inspected.running).toBe(true);
  });
});
