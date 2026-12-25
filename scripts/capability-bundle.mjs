import { createHash } from 'node:crypto';
import { cp, lstat, mkdir, readFile, readdir, realpath, rename, rm, stat, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const repoRoot = path.resolve(new URL('..', import.meta.url).pathname);
const home = path.resolve(process.env.MYCOMIND_HOME || path.join(os.homedir(), '.mycomind'));
const skillsRoot = path.join(home, 'workspace', 'agent', 'skills');
const capabilityRoot = path.join(home, 'capabilities');
const installedRoot = path.join(capabilityRoot, 'installed');
const disabledRoot = path.join(capabilityRoot, 'disabled');
const ledgerPath = path.join(capabilityRoot, 'registry.json');
const FORMAT = 'mycomind-capability-bundle';
const VERSION = 1;
const MAX_FILES = 2000;
const MAX_FILE_BYTES = 20 * 1024 * 1024;
const MAX_TOTAL_BYTES = 100 * 1024 * 1024;
const blocked = new Set(['.git', 'node_modules', '.DS_Store', '.env', '.env.local', '.npmrc', '.pypirc', 'secrets', 'credentials']);

function fail(message) { throw new Error(message); }
function safeId(value) {
  if (typeof value !== 'string' || !/^[a-z0-9][a-z0-9._-]{0,79}$/.test(value)) fail('Invalid capability ID.');
  return value;
}
function sha256(buffer) { return createHash('sha256').update(buffer).digest('hex'); }
function inside(base, target) { const rel = path.relative(base, target); return rel === '' || (!rel.startsWith('..' + path.sep) && rel !== '..' && !path.isAbsolute(rel)); }
async function assertNoSymlinkPath(target) {
  // Resolve trusted OS-level aliases such as macOS /tmp, then reject symlinks
  // inside the canonical capability tree (readTree checks every child).
  return realpath(path.resolve(target));
}
async function readTree(source) {
  const files = [];
  let total = 0;
  async function visit(dir, prefix = '') {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      if (blocked.has(entry.name) || entry.name.startsWith('.env.')) continue;
      const absolute = path.join(dir, entry.name);
      const relative = prefix ? prefix + '/' + entry.name : entry.name;
      if (entry.isSymbolicLink()) fail('Capability bundle source contains a symlink: ' + relative);
      if (entry.isDirectory()) await visit(absolute, relative);
      else if (entry.isFile()) {
        const info = await stat(absolute);
        if (info.size > MAX_FILE_BYTES) fail('File exceeds bundle size limit: ' + relative);
        total += info.size;
        if (total > MAX_TOTAL_BYTES || files.length >= MAX_FILES) fail('Capability bundle exceeds size/file limits.');
        const data = await readFile(absolute);
        files.push({ path: relative, size: data.length, sha256: sha256(data), data });
      }
    }
  }
  await visit(source);
  return { files, total };
}
function validateSkillText(text) {
  if (text.length > 200_000 || !/^---\s*\n[\s\S]*?\n---\s*\n/.test(text)) fail('Skill file has invalid or oversized frontmatter.');
  for (const heading of ['## Purpose', '## Source status', '## Operating workflow', '## Safety and quality boundaries']) {
    if (!text.includes(heading)) fail('Skill file is missing required section: ' + heading);
  }
}
async function readLedger() {
  try {
    const parsed = JSON.parse(await readFile(ledgerPath, 'utf8'));
    if (parsed.schemaVersion !== 1 || !Array.isArray(parsed.capabilities)) fail('Capability registry is invalid.');
    const seen = new Set();
    for (const item of parsed.capabilities) {
      safeId(item.id);
      if (!['skill', 'engine'].includes(item.kind) || typeof item.path !== 'string' || path.isAbsolute(item.path) || item.path.split(/[\\/]/).some(part => part === '..')) fail('Capability registry contains an unsafe entry.');
      const key = item.kind + ':' + item.id;
      if (seen.has(key)) fail('Capability registry contains duplicate entries.');
      seen.add(key);
    }
    return parsed;
  } catch (error) {
    if (error.code === 'ENOENT') return { schemaVersion: 1, updatedAt: new Date().toISOString(), capabilities: [] };
    throw error;
  }
}
async function writeLedger(ledger) {
  await mkdir(capabilityRoot, { recursive: true });
  ledger.updatedAt = new Date().toISOString();
  const temp = ledgerPath + '.tmp-' + process.pid;
  await writeFile(temp, JSON.stringify(ledger, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
  await rename(temp, ledgerPath);
}
function usage() {
  console.log('MycoMind capability bundles (local-only; imports never execute code)\n' +
    '  export-skill <skill-id> <bundle-dir>\n' +
    '  export-engine <package-dir> <bundle-dir>\n' +
    '  inspect <bundle-dir>\n  install <bundle-dir>\n  disable <capability-id>\n  enable <capability-id> --reviewed');
}
async function exportBundle(kind, sourceArg, destinationArg) {
  if (!sourceArg || !destinationArg) fail('Source and destination are required.');
  const source = path.resolve(sourceArg.startsWith('~') ? path.join(os.homedir(), sourceArg.slice(1)) : path.resolve(repoRoot, sourceArg));
  const destination = path.resolve(destinationArg.startsWith('~') ? path.join(os.homedir(), destinationArg.slice(1)) : path.resolve(destinationArg));
  const sourceInfo = await lstat(source);
  if (sourceInfo.isSymbolicLink()) fail('Export source cannot be a symlink.');
  const sourceReal = await assertNoSymlinkPath(source);
  const permittedRoot = await realpath(kind === 'skill' ? skillsRoot : path.join(repoRoot, 'packages'));
  if (!inside(permittedRoot, sourceReal)) fail('Export source is outside the permitted skill/package root.');
  const info = await stat(sourceReal);
  if (!info.isDirectory()) fail('Export source must be a directory.');
  const id = safeId(path.basename(sourceReal).toLowerCase().replace(/[^a-z0-9._-]/g, '-').slice(0, 80));
  const { files, total } = await readTree(sourceReal);
  if (!files.length) fail('Cannot export an empty capability.');
  let sourceVersion = null;
  if (kind === 'skill') {
    const skill = files.find(file => file.path === 'SKILL.md');
    if (!skill) fail('Skill export requires SKILL.md.');
    validateSkillText(skill.data.toString('utf8'));
  } else {
    const manifest = files.find(file => file.path === 'package.json');
    if (!manifest) fail('Engine export requires package.json.');
    const parsed = JSON.parse(manifest.data.toString('utf8'));
    if (typeof parsed.name !== 'string' || typeof parsed.version !== 'string') fail('Engine package manifest must declare name and version.');
    sourceVersion = parsed.version;
    if (parsed.scripts && Object.keys(parsed.scripts).some(name => /^(preinstall|install|postinstall|prepare)$/.test(name))) {
      // Scripts are recorded as source metadata only; they are never executed by this importer.
    }
  }
  if (existsSync(destination)) fail('Export destination already exists; refusing to overwrite.');
  await mkdir(path.dirname(destination), { recursive: true });
  await mkdir(path.join(destination, 'payload'), { recursive: true });
  try {
    for (const file of files) {
      const target = path.resolve(destination, 'payload', ...file.path.split('/'));
      if (!inside(path.join(destination, 'payload'), target)) fail('Unsafe source path in bundle.');
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(target, file.data, { flag: 'wx', mode: 0o600 });
    }
    const manifest = {
      format: FORMAT, schemaVersion: VERSION, id, kind,
      source: { path: path.relative(repoRoot, sourceReal) || sourceReal, repository: 'MyCoMind-Unified', version: sourceVersion, exportedAt: new Date().toISOString() },
      provenance: { status: kind === 'skill' ? 'source-status-retained-in-skill' : 'local-package-source', licenseFile: files.some(f => /^(LICENSE|NOTICE)(\.|$)/i.test(f.path)), sourceReviewRequired: true },
      payload: { fileCount: files.length, totalBytes: total, files: files.map(({ path, size, sha256 }) => ({ path, size, sha256 })) },
      activation: 'inactive-until-installed-and-reviewed'
    };
    await writeFile(path.join(destination, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
    console.log(JSON.stringify({ exported: true, id, kind, destination, files: files.length, bytes: total, executableCodeRun: false }, null, 2));
  } catch (error) {
    await rm(destination, { recursive: true, force: true });
    throw error;
  }
}
async function inspectBundle(bundleArg) {
  const bundle = await assertNoSymlinkPath(path.resolve(bundleArg || ''));
  const manifestOriginal = path.join(bundle, 'manifest.json');
  if ((await lstat(manifestOriginal)).isSymbolicLink()) fail('Capability manifest cannot be a symlink.');
  const manifestPath = await assertNoSymlinkPath(manifestOriginal);
  if (!inside(bundle, manifestPath)) fail('Capability manifest resolves outside the bundle.');
  const manifestInfo = await stat(manifestPath);
  if (manifestInfo.size > 2_000_000) fail('Capability manifest exceeds size limit.');
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  if (manifest.format !== FORMAT || manifest.schemaVersion !== VERSION || !['skill', 'engine'].includes(manifest.kind)) fail('Unsupported capability bundle format.');
  safeId(manifest.id);
  if (!Array.isArray(manifest.payload?.files) || manifest.payload.files.length > MAX_FILES) fail('Invalid bundle file index.');
  let total = 0;
  const seenPaths = new Set();
  for (const entry of manifest.payload.files) {
    if (typeof entry.path !== 'string' || entry.path.startsWith('/') || entry.path.split('/').some(part => !part || part === '.' || part === '..')) fail('Unsafe path in bundle manifest.');
    if (seenPaths.has(entry.path)) fail('Duplicate path in bundle manifest: ' + entry.path);
    seenPaths.add(entry.path);
    const file = path.resolve(bundle, 'payload', ...entry.path.split('/'));
    if (!inside(path.join(bundle, 'payload'), file)) fail('Bundle path escapes payload.');
    const payloadRoot = await realpath(path.join(bundle, 'payload'));
    const canonicalFile = await assertNoSymlinkPath(file);
    if (!inside(payloadRoot, canonicalFile)) fail('Bundle file resolves outside payload.');
    const data = await readFile(canonicalFile);
    if (data.length !== entry.size || sha256(data) !== entry.sha256) fail('Bundle integrity check failed: ' + entry.path);
    if (data.length > MAX_FILE_BYTES) fail('Bundle file exceeds size limit.');
    total += data.length;
    if (total > MAX_TOTAL_BYTES) fail('Bundle exceeds total size limit.');
    if (manifest.kind === 'skill' && entry.path === 'SKILL.md') validateSkillText(data.toString('utf8'));
    if (manifest.kind === 'engine' && entry.path === 'package.json') {
      const pkg = JSON.parse(data.toString('utf8'));
      if (typeof pkg.name !== 'string' || typeof pkg.version !== 'string') fail('Engine manifest identity is invalid.');
    }
  }
  const actualFiles = [];
  async function inspectTree(dir, prefix = '') {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const rel = prefix ? prefix + '/' + entry.name : entry.name;
      const absolute = path.join(dir, entry.name);
      if (entry.isSymbolicLink()) fail('Bundle payload contains a symlink: ' + rel);
      if (entry.isDirectory()) await inspectTree(absolute, rel);
      else if (entry.isFile()) actualFiles.push(rel);
      else fail('Unsupported filesystem entry in bundle: ' + rel);
    }
  }
  await inspectTree(path.join(bundle, 'payload'));
  const indexed = [...seenPaths].sort();
  const actual = actualFiles.sort();
  if (indexed.length !== actual.length || indexed.some((item, index) => item !== actual[index])) fail('Bundle payload contains missing or unindexed files.');
  if (total !== manifest.payload.totalBytes || manifest.payload.files.length !== manifest.payload.fileCount) fail('Bundle manifest totals do not match payload.');
  if (manifest.kind === 'skill' && !manifest.payload.files.some(f => f.path === 'SKILL.md')) fail('Skill bundle is missing SKILL.md.');
  if (manifest.kind === 'engine' && !manifest.payload.files.some(f => f.path === 'package.json')) fail('Engine bundle is missing package.json.');
  return { manifest, total };
}
async function installBundle(bundleArg) {
  const { manifest, total } = await inspectBundle(bundleArg);
  const id = safeId(manifest.id);
  const target = path.join(installedRoot, id);
  if (existsSync(target) || existsSync(path.join(skillsRoot, id)) || existsSync(path.join(disabledRoot, id))) fail('Capability already exists; install never overwrites owner files. Disable or export it first, then choose a new ID for a reviewed version.');
  const source = path.resolve(bundleArg, 'payload');
  await mkdir(path.dirname(target), { recursive: true });
  await cp(source, target, { recursive: true, errorOnExist: true, force: false, verbatimSymlinks: false });
  const ledger = await readLedger();
  ledger.capabilities = ledger.capabilities.filter(item => item.id !== id || item.kind !== manifest.kind);
  ledger.capabilities.push({ id, kind: manifest.kind, version: manifest.source?.version || null, status: manifest.kind === 'skill' ? 'installed_unreviewed' : 'installed_inactive', bundleHash: sha256(Buffer.from(JSON.stringify(manifest.payload))), installedAt: new Date().toISOString(), path: path.relative(home, target), source: manifest.source });
  await writeLedger(ledger);
  console.log(JSON.stringify({ installed: true, id, kind: manifest.kind, status: manifest.kind === 'skill' ? 'installed_unreviewed' : 'installed_inactive', path: target, bytes: total, codeExecuted: false }, null, 2));
}
async function setEnabled(idValue, enabled, argsReviewed = false) {
  const id = safeId(idValue);
  const ledger = await readLedger();
  const entry = ledger.capabilities.find(item => item.id === id && item.kind === 'skill');
  if (!entry) fail('No installed skill with this ID is registered.');
  if (enabled && argsReviewed !== true) fail('Skill activation requires explicit --reviewed confirmation after owner review.');
  const from = path.resolve(home, entry.path);
  if (!inside(home, from)) fail('Registered capability path escapes the MycoMind home.');
  const canonicalFrom = await assertNoSymlinkPath(from);
  if (!inside(await realpath(home), canonicalFrom)) fail('Registered capability resolves outside the MycoMind home.');
  const to = enabled ? path.join(skillsRoot, id) : path.join(disabledRoot, id);
  if (!existsSync(from)) fail('Registered skill files are missing; refusing to change registry status.');
  if (existsSync(to)) fail('Destination already exists; refusing to overwrite.');
  await mkdir(path.dirname(to), { recursive: true });
  await rename(from, to);
  entry.path = path.relative(home, to);
  entry.status = enabled ? 'active_owner_reviewed' : 'disabled';
  entry.updatedAt = new Date().toISOString();
  await writeLedger(ledger);
  console.log(JSON.stringify({ id, enabled, status: entry.status, path: to }, null, 2));
}

const [command, ...args] = process.argv.slice(2);
try {
  switch (command) {
    case 'export-skill': await exportBundle('skill', args[0] ? path.join(skillsRoot, safeId(args[0])) : '', args[1]); break;
    case 'export-engine': await exportBundle('engine', args[0], args[1]); break;
    case 'inspect': { const result = await inspectBundle(args[0]); console.log(JSON.stringify({ valid: true, id: result.manifest.id, kind: result.manifest.kind, files: result.manifest.payload.fileCount, bytes: result.total, activation: result.manifest.activation }, null, 2)); break; }
    case 'install': await installBundle(args[0]); break;
    case 'disable': await setEnabled(args[0], false); break;
    case 'enable': await setEnabled(args[0], true, args[1] === '--reviewed'); break;
    default: usage(); if (command) process.exitCode = 2;
  }
} catch (error) {
  console.error('Capability bundle error:', error.message);
  process.exitCode = 1;
}
