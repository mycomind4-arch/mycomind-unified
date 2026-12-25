import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import semver from 'semver';

const root = process.cwd();
const roots = ['apps', 'packages'];
const packages = [];
for (const base of roots) {
  const dir = path.join(root, base);
  for (const name of fs.readdirSync(dir)) {
    const file = path.join(dir, name, 'package.json');
    if (!fs.existsSync(file)) continue;
    try {
      const manifest = JSON.parse(fs.readFileSync(file, 'utf8'));
      packages.push({ file, dir: path.dirname(file), manifest });
    } catch (error) {
      packages.push({ file, dir: path.dirname(file), error: String(error) });
    }
  }
}
const byName = new Map(packages.filter(p => p.manifest?.name).map(p => [p.manifest.name, p]));
const issues = [];
const checks = { packages: packages.length, dependencyRanges: 0, workspaceEdges: 0, exportTargets: 0, malformedManifests: 0 };

function add(severity, code, file, detail) { issues.push({ severity, code, file: path.relative(root, file), detail }); }
function targets(value, output = []) {
  if (typeof value === 'string') output.push(value);
  else if (Array.isArray(value)) value.forEach(v => targets(v, output));
  else if (value && typeof value === 'object') Object.values(value).forEach(v => targets(v, output));
  return output;
}
for (const item of packages) {
  if (!item.manifest) { checks.malformedManifests++; add('error', 'INVALID_MANIFEST', item.file, item.error); continue; }
  const m = item.manifest;
  for (const field of ['dependencies', 'optionalDependencies', 'devDependencies', 'peerDependencies']) {
    for (const [name, range] of Object.entries(m[field] || {})) {
      checks.dependencyRanges++;
      if (typeof range !== 'string' || !range.trim()) { add('error', 'INVALID_DEPENDENCY_RANGE', item.file, `${field}.${name} has no valid range string`); continue; }
      const local = byName.get(name);
      if (local) {
        checks.workspaceEdges++;
        const clean = range.replace(/^workspace:/, '');
        if (clean.startsWith('file:') || clean.startsWith('link:') || clean === '*' || clean === '') continue;
        if (!semver.validRange(clean)) { add('error', 'INVALID_WORKSPACE_RANGE', item.file, `${name}: ${range}`); continue; }
        const version = local.manifest.version;
        if (!version || !semver.satisfies(version, clean, { includePrerelease: true })) add('error', 'WORKSPACE_VERSION_MISMATCH', item.file, `${name}@${range} does not accept local version ${version || '(missing)'}`);
      } else if (!range.startsWith('file:') && !range.startsWith('link:') && !range.startsWith('git+') && !range.startsWith('http')) {
        if (!semver.validRange(range)) add('warning', 'UNPARSEABLE_DEPENDENCY_RANGE', item.file, `${name}: ${range}`);
      }
    }
  }
  const declaredTargets = [
    ...targets(m.exports),
    ...['main', 'module', 'types', 'typings', 'browser'].flatMap(k => typeof m[k] === 'string' ? [m[k]] : []),
    ...targets(m.bin)
  ];
  for (const target of [...new Set(declaredTargets)]) {
    if (!target.startsWith('./')) continue;
    checks.exportTargets++;
    const resolved = path.resolve(item.dir, target);
    if (!resolved.startsWith(item.dir + path.sep) && resolved !== item.dir) { add('error', 'EXPORT_PATH_ESCAPE', item.file, target); continue; }
    if (!fs.existsSync(resolved)) add('warning', 'MISSING_EXPORT_TARGET', item.file, target);
  }
  if (m.engines?.node && !semver.validRange(m.engines.node)) add('warning', 'INVALID_NODE_ENGINE_RANGE', item.file, String(m.engines.node));
}
const npm = spawnSync('npm', ['ls', '--all', '--json'], { cwd: root, encoding: 'utf8', timeout: 120000, maxBuffer: 16 * 1024 * 1024 });
let npmTree;
try { npmTree = JSON.parse(npm.stdout || '{}'); } catch { npmTree = null; }
function walk(node, prefix = '') {
  for (const [name, dep] of Object.entries(node?.dependencies || {})) {
    const id = prefix ? prefix + ' > ' + name : name;
    if (dep?.invalid || dep?.problems?.length) add('error', 'INSTALLED_DEPENDENCY_INVALID', path.join(root, 'package.json'), id + ': ' + (dep.problems || []).join('; '));
    if (dep?.missing) add('error', 'INSTALLED_DEPENDENCY_MISSING', path.join(root, 'package.json'), id);
    walk(dep, id);
  }
}
if (npmTree) walk(npmTree);
else add('warning', 'NPM_TREE_UNAVAILABLE', path.join(root, 'package.json'), (npm.stderr || 'npm ls did not return JSON').trim().slice(0, 500));

const summary = {
  status: issues.some(i => i.severity === 'error') ? 'blocked' : issues.some(i => i.severity === 'warning') ? 'review_required' : 'passed',
  checks, issueCount: issues.length, issues
};
console.log(JSON.stringify(summary, null, 2));
process.exitCode = summary.status === 'blocked' ? 1 : 0;
