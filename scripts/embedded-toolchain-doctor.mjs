#!/usr/bin/env node
import os from 'node:os';
import path from 'node:path';
import { readdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';

const json = process.argv.includes('--json');
const includeUsb = process.argv.includes('--usb');
const windows = process.platform === 'win32';
const candidates = [
  'python3', 'python', 'git', 'cmake', 'ninja', 'make',
  'esptool', 'esptool.py', 'idf.py', 'arduino-cli', 'platformio', 'pio',
  'west', 'twister', 'openocd', 'probe-rs', 'JLinkExe', 'nrfjprog',
  'arm-none-eabi-gcc', 'riscv32-esp-elf-gcc', 'kicad-cli'
];
const versions = new Map([
  ['python3', ['--version']], ['python', ['--version']], ['git', ['--version']],
  ['cmake', ['--version']], ['ninja', ['--version']], ['esptool', ['version']],
  ['esptool.py', ['version']], ['idf.py', ['--version']], ['arduino-cli', ['version']],
  ['platformio', ['--version']], ['pio', ['--version']], ['west', ['--version']],
  ['twister', ['--version']], ['openocd', ['--version']], ['probe-rs', ['--version']],
  ['JLinkExe', ['-version']], ['nrfjprog', ['--version']], ['arm-none-eabi-gcc', ['--version']],
  ['riscv32-esp-elf-gcc', ['--version']], ['kicad-cli', ['version']]
]);

function locate(name) {
  const result = spawnSync(windows ? 'where.exe' : 'which', [name], { encoding: 'utf8', timeout: 1500, windowsHide: true });
  if (result.status !== 0) return null;
  return result.stdout.split(/\r?\n/).map(line => line.trim()).find(Boolean) || null;
}
function versionAt(executable, args) {
  const result = spawnSync(executable, args, { encoding: 'utf8', timeout: 2500, windowsHide: true });
  const output = (result.stdout || '') + '\n' + (result.stderr || '');
  return output.split(/\r?\n/).map(line => line.trim()).find(line => line && !/^warning:/i.test(line))?.slice(0, 180) || (result.error ? result.error.message : 'version unavailable');
}
async function serialPorts() {
  if (process.platform === 'darwin') {
    const entries = await readdir('/dev').catch(() => []);
    return entries.filter(name => /^(cu|tty)\.(usb|wch|SLAB|usbserial|usbmodem|Bluetooth)/i.test(name)).sort().map(name => path.join('/dev', name));
  }
  if (process.platform === 'linux') {
    const entries = await readdir('/dev').catch(() => []);
    return entries.filter(name => /^(ttyUSB|ttyACM|ttyAMA|ttyS)\d+$/.test(name)).sort().map(name => path.join('/dev', name));
  }
  return [];
}
function flattenUsb(value, output = []) {
  if (Array.isArray(value)) for (const item of value) flattenUsb(item, output);
  else if (value && typeof value === 'object') {
    const name = value._name || value.name;
    if (typeof name === 'string' && (value.vendor_id || value.product_id || value.manufacturer)) {
      output.push({ name, manufacturer: value.manufacturer || null, vendorId: value.vendor_id || null, productId: value.product_id || null });
    }
    for (const [key, nested] of Object.entries(value)) if (key !== 'serial_num' && key !== 'serial_number') flattenUsb(nested, output);
  }
  return output;
}
async function usbDevices() {
  if (process.platform !== 'darwin') return { status: 'not_supported_by_this_doctor', devices: [] };
  const result = spawnSync('/usr/sbin/system_profiler', ['SPUSBDataType', '-json'], { encoding: 'utf8', timeout: 10000, maxBuffer: 4 * 1024 * 1024, windowsHide: true });
  if (result.status !== 0) return { status: 'unavailable', error: result.error?.message || (result.stderr || 'system_profiler failed').trim(), devices: [] };
  try {
    const parsed = JSON.parse(result.stdout);
    return { status: 'read_only_inventory', devices: flattenUsb(parsed) };
  } catch {
    return { status: 'unavailable', error: 'Could not parse system_profiler output.', devices: [] };
  }
}

const tools = candidates.map(name => {
  const executable = locate(name);
  return { name, available: Boolean(executable), path: executable, version: executable ? versionAt(executable, versions.get(name) || ['--version']) : null };
});
const report = {
  schemaVersion: 1,
  readOnly: true,
  generatedAt: new Date().toISOString(),
  host: { platform: process.platform, release: os.release(), architecture: os.arch() },
  tools,
  serialPorts: await serialPorts(),
  usb: includeUsb ? await usbDevices() : { status: 'not_requested', devices: [] },
  notes: [
    'This report only detects tools and enumerates host-visible ports/devices. It does not install, flash, erase, connect to, or modify hardware.',
    'A serial port or USB device entry does not prove a board is correctly wired or ready to flash.',
    'Version output is informational; board, chip revision, SDK and target compatibility must be checked separately.'
  ]
};
if (json) console.log(JSON.stringify(report, null, 2));
else {
  console.log(`Embedded toolchain doctor — ${report.host.platform} ${report.host.architecture}`);
  console.log('\nTool availability:');
  for (const tool of tools) console.log(`${tool.available ? 'FOUND' : 'MISSING'}  ${tool.name}${tool.version ? ' — ' + tool.version : ''}`);
  console.log('\nSerial ports:');
  console.log(report.serialPorts.length ? report.serialPorts.join('\n') : 'No matching serial ports detected.');
  if (includeUsb) {
    console.log('\nUSB devices:');
    console.log(report.usb.devices.length ? JSON.stringify(report.usb.devices, null, 2) : report.usb.status);
  }
  console.log('\nRead-only check only. No hardware or system configuration was changed.');
}
