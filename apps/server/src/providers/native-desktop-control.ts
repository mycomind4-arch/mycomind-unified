import { execFile } from 'node:child_process';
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
  return { app, running: Boolean(pid), pid, bundleId, state, frontmost, windows: null, windowInspection: 'not_available_without_macos_accessibility_permission', note: 'LaunchServices metadata only. Grant Accessibility permission to MycoMind’s server runtime to enable window-level inspection and controlled GUI interaction.' };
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

export const nativeDesktopAllowedApps = [...allowedApps].sort();
