import { constants } from 'node:fs';
import { open, lstat, mkdir, readdir, realpath, rename, stat } from 'node:fs/promises';
import { resolve, relative, sep, isAbsolute, dirname } from 'node:path';
import { randomUUID } from 'node:crypto';
import { sqlite } from '../db';

export type FilesystemRoot = { id: string; path: string; access: 'read' | 'read-write'; created_at: string };

export function listApprovedFilesystemRoots(): FilesystemRoot[] {
  return sqlite.prepare('SELECT id,path,access,created_at FROM approved_filesystem_roots ORDER BY created_at').all() as FilesystemRoot[];
}

export async function grantApprovedFilesystemRoot(pathInput: string, accessMode: 'read' | 'read-write' = 'read') {
  if (typeof pathInput !== 'string' || !isAbsolute(pathInput)) throw new Error('Choose an absolute folder path.');
  const canonical = await realpath(pathInput);
  const info = await stat(canonical);
  if (!info.isDirectory()) throw new Error('Only an existing directory can be approved.');
  if (canonical === sep) throw new Error('The filesystem root cannot be approved.');
  const existing = sqlite.prepare('SELECT id,path,access,created_at FROM approved_filesystem_roots WHERE path=?').get(canonical) as FilesystemRoot | undefined;
  if (existing) {
    sqlite.prepare('UPDATE approved_filesystem_roots SET access=? WHERE id=?').run(accessMode, existing.id);
    return { ...existing, access: accessMode };
  }
  const root = { id: randomUUID(), path: canonical, access: accessMode, created_at: new Date().toISOString() } as FilesystemRoot;
  sqlite.prepare('INSERT INTO approved_filesystem_roots (id,path,access,created_at) VALUES (?,?,?,?)').run(root.id, root.path, root.access, root.created_at);
  return root;
}

export function revokeApprovedFilesystemRoot(id: string) {
  const result = sqlite.prepare('DELETE FROM approved_filesystem_roots WHERE id=?').run(id);
  return result.changes > 0;
}

function rootById(rootId: string, write = false): FilesystemRoot {
  const root = sqlite.prepare('SELECT id,path,access,created_at FROM approved_filesystem_roots WHERE id=?').get(rootId) as FilesystemRoot | undefined;
  if (!root) throw new Error('This folder has not been approved in MycoMind.');
  if (write && root.access !== 'read-write') throw new Error('This folder is approved as read-only. Request read-write access from the owner.');
  return root;
}

function relativeTarget(root: FilesystemRoot, relativePath: string, allowRoot = false) {
  if (typeof relativePath !== 'string' || isAbsolute(relativePath)) throw new Error('Use a relative path inside the approved folder.');
  const normalized = relativePath.replace(/\\/g, '/');
  const parts = normalized.split('/');
  if ((!allowRoot && !normalized) || parts.some(part => part === '..' || part === '.' || part === '' && normalized !== '')) throw new Error('Path traversal and empty path segments are not allowed.');
  if (parts.some(part => /^\.env($|\.)/i.test(part) || /^(credentials|secret)/i.test(part) || part === '.ssh' || part === '.gnupg')) throw new Error('Sensitive credential paths are blocked from filesystem tools.');
  const target = resolve(root.path, normalized || '.');
  const rel = relative(root.path, target);
  if (rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel)) throw new Error('Path is outside the approved folder.');
  return target;
}

async function assertExistingInside(root: FilesystemRoot, target: string) {
  const info = await lstat(target);
  if (info.isSymbolicLink()) throw new Error('Symbolic links are not followed by MycoMind filesystem tools.');
  const actual = await realpath(target);
  const rel = relative(root.path, actual);
  if (rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel)) throw new Error('Resolved path is outside the approved folder.');
  return { actual, info };
}

async function assertParentInside(root: FilesystemRoot, target: string) {
  const parent = await realpath(dirname(target));
  const rel = relative(root.path, parent);
  if (rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel)) throw new Error('Parent folder resolves outside the approved folder.');
  return parent;
}

export async function listApprovedDirectory(rootId: string, relativePath = '') {
  const root = rootById(rootId);
  const target = relativeTarget(root, relativePath, true);
  const { actual, info } = await assertExistingInside(root, target);
  if (!info.isDirectory()) throw new Error('Requested path is not a directory.');
  const entries = await readdir(actual, { withFileTypes: true });
  return entries.map(entry => ({ name: entry.name, type: entry.isSymbolicLink() ? 'symlink' : entry.isDirectory() ? 'directory' : entry.isFile() ? 'file' : 'other' }));
}

export async function readApprovedFile(rootId: string, relativePath: string) {
  const root = rootById(rootId);
  const target = relativeTarget(root, relativePath);
  const { actual, info } = await assertExistingInside(root, target);
  if (!info.isFile()) throw new Error('Only regular files can be read.');
  if (info.size > 2 * 1024 * 1024) throw new Error('File is larger than the 2 MB text-read limit.');
  const handle = await open(actual, constants.O_RDONLY | (constants.O_NOFOLLOW || 0));
  try {
    const bytes = await handle.readFile();
    const content = bytes.toString('utf8');
    const disallowedControls = [...content].filter(char => {
      const code = char.charCodeAt(0);
      return (code < 0x20 && ![0x09, 0x0a, 0x0c, 0x0d].includes(code)) || code === 0x7f;
    }).length;
    if (bytes.includes(0) || !Buffer.from(content, 'utf8').equals(bytes) || disallowedControls > Math.max(1, Math.floor(content.length * 0.01))) {
      throw new Error('Binary or non-UTF-8 files cannot be read by the text filesystem tool.');
    }
    return content;
  } finally { await handle.close(); }
}

export async function writeApprovedFile(rootId: string, relativePath: string, content: string) {
  const root = rootById(rootId, true);
  if (typeof content !== 'string' || Buffer.byteLength(content, 'utf8') > 1024 * 1024) throw new Error('Text content must be no larger than 1 MB.');
  const target = relativeTarget(root, relativePath);
  await assertParentInside(root, target);
  const { info } = await assertExistingInside(root, target);
  if (!info.isFile()) throw new Error('Only existing regular files can be edited.');
  const handle = await open(target, constants.O_WRONLY | constants.O_TRUNC | (constants.O_NOFOLLOW || 0));
  try { await handle.writeFile(content, 'utf8'); } finally { await handle.close(); }
  return { saved: relativePath, bytes: Buffer.byteLength(content, 'utf8') };
}

export async function createApprovedFile(rootId: string, relativePath: string, content = '') {
  const root = rootById(rootId, true);
  if (typeof content !== 'string' || Buffer.byteLength(content, 'utf8') > 1024 * 1024) throw new Error('Text content must be no larger than 1 MB.');
  const target = relativeTarget(root, relativePath);
  await assertParentInside(root, target);
  const handle = await open(target, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | (constants.O_NOFOLLOW || 0), 0o600);
  try { await handle.writeFile(content, 'utf8'); } finally { await handle.close(); }
  return { created: relativePath, bytes: Buffer.byteLength(content, 'utf8') };
}

export async function createApprovedDirectory(rootId: string, relativePath: string) {
  const root = rootById(rootId, true);
  const target = relativeTarget(root, relativePath);
  await assertParentInside(root, target);
  await mkdir(target, { mode: 0o700 });
  return { created: relativePath };
}

export async function moveApprovedFile(rootId: string, fromPath: string, toPath: string) {
  const root = rootById(rootId, true);
  const source = relativeTarget(root, fromPath);
  const destination = relativeTarget(root, toPath);
  const { info } = await assertExistingInside(root, source);
  if (!info.isFile()) throw new Error('Only regular files can be moved.');
  await assertParentInside(root, destination);
  await lstat(destination).then(() => { throw new Error('Destination already exists; MycoMind will not overwrite it.'); }).catch(error => {
    if (error instanceof Error && error.message.startsWith('Destination already')) throw error;
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  });
  await rename(source, destination);
  return { moved: fromPath, to: toPath };
}
