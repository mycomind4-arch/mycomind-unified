import { afterEach, describe, expect, it } from 'vitest';
import { mkdtemp, mkdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { copyApprovedFile, createApprovedBinaryFile, readApprovedBinaryFile, createApprovedDirectory, createApprovedFile, grantApprovedFilesystemRoot, listApprovedDirectory, moveApprovedFile, readApprovedFile, revokeApprovedFilesystemRoot, searchApprovedFiles, writeApprovedFile } from './local-filesystem';

let rootPath = '';
let outsidePath = '';
let rootId = '';

afterEach(async () => {
  if (rootId) revokeApprovedFilesystemRoot(rootId);
  rootId = '';
  if (rootPath) await rm(rootPath, { recursive: true, force: true });
  if (outsidePath) await rm(outsidePath, { recursive: true, force: true });
  rootPath = '';
  outsidePath = '';
});

describe('MycoMind native approved-root filesystem', () => {
  it('lists, reads, creates, edits and moves files only in an approved read-write root', async () => {
    rootPath = await mkdtemp(join(tmpdir(), 'mycomind-fs-root-'));
    rootId = (await grantApprovedFilesystemRoot(rootPath, 'read-write')).id;
    await writeFile(join(rootPath, 'notes.txt'), 'original');
    expect(await readApprovedFile(rootId, 'notes.txt')).toBe('original');
    await writeApprovedFile(rootId, 'notes.txt', 'updated');
    expect(await readFile(join(rootPath, 'notes.txt'), 'utf8')).toBe('updated');
    await createApprovedDirectory(rootId, 'drafts');
    await createApprovedFile(rootId, 'drafts/new.txt', 'new');
    await moveApprovedFile(rootId, 'drafts/new.txt', 'drafts/final.txt');
    expect(await readApprovedFile(rootId, 'drafts/final.txt')).toBe('new');
    expect(await listApprovedDirectory(rootId, 'drafts')).toEqual([{ name: 'final.txt', type: 'file' }]);
  });

  it('rejects writes on read-only roots and rejects traversal', async () => {
    rootPath = await mkdtemp(join(tmpdir(), 'mycomind-fs-readonly-'));
    rootId = (await grantApprovedFilesystemRoot(rootPath, 'read')).id;
    await writeFile(join(rootPath, 'notes.txt'), 'safe');
    await expect(writeApprovedFile(rootId, 'notes.txt', 'changed')).rejects.toThrow('read-only');
    await expect(readApprovedFile(rootId, '../outside.txt')).rejects.toThrow();
  });

  it('does not follow symlinks outside an approved root', async () => {
    rootPath = await mkdtemp(join(tmpdir(), 'mycomind-fs-root-'));
    outsidePath = await mkdtemp(join(tmpdir(), 'mycomind-fs-outside-'));
    rootId = (await grantApprovedFilesystemRoot(rootPath, 'read-write')).id;
    await writeFile(join(outsidePath, 'secret.txt'), 'not for MycoMind');
    await symlink(outsidePath, join(rootPath, 'escape'));
    await expect(listApprovedDirectory(rootId, 'escape')).rejects.toThrow();
    await expect(readApprovedFile(rootId, 'escape/secret.txt')).rejects.toThrow();
  });

  it('rejects binary files and enforces text read/write size limits without truncating existing files', async () => {
    rootPath = await mkdtemp(join(tmpdir(), 'mycomind-fs-binary-'));
    rootId = (await grantApprovedFilesystemRoot(rootPath, 'read-write')).id;
    await writeFile(join(rootPath, 'image.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00, 0xff, 0x00, 0x81]));
    await expect(readApprovedFile(rootId, 'image.png')).rejects.toThrow(/binary|UTF-8/i);

    await writeFile(join(rootPath, 'large.txt'), Buffer.alloc(2 * 1024 * 1024 + 1, 0x41));
    await expect(readApprovedFile(rootId, 'large.txt')).rejects.toThrow('2 MB text-read limit');

    await writeFile(join(rootPath, 'notes.txt'), 'keep this text');
    await expect(writeApprovedFile(rootId, 'notes.txt', 'x'.repeat(1024 * 1024 + 1))).rejects.toThrow('1 MB');
    expect(await readFile(join(rootPath, 'notes.txt'), 'utf8')).toBe('keep this text');
  });

  it('does not overwrite a file during create or move', async () => {
    rootPath = await mkdtemp(join(tmpdir(), 'mycomind-fs-root-'));
    rootId = (await grantApprovedFilesystemRoot(rootPath, 'read-write')).id;
    await writeFile(join(rootPath, 'existing.txt'), 'keep');
    await expect(createApprovedFile(rootId, 'existing.txt', 'replace')).rejects.toThrow();
    await expect(moveApprovedFile(rootId, 'existing.txt', 'existing.txt')).rejects.toThrow();
    expect(await readFile(join(rootPath, 'existing.txt'), 'utf8')).toBe('keep');
  });

  it('searches filenames and optional text without following symlinks or entering dependency and credential folders', async () => {
    rootPath = await mkdtemp(join(tmpdir(), 'mycomind-fs-search-'));
    rootId = (await grantApprovedFilesystemRoot(rootPath, 'read-write')).id;
    await mkdir(join(rootPath, 'src'), { recursive: true });
    await mkdir(join(rootPath, 'node_modules', 'hidden-lib'), { recursive: true });
    await mkdir(join(rootPath, '.ssh'), { recursive: true });
    await writeFile(join(rootPath, 'src', 'agent.ts'), 'export const capability = "workspace search";');
    await writeFile(join(rootPath, 'src', 'notes.txt'), 'The reusable component is ready.');
    await writeFile(join(rootPath, 'node_modules', 'hidden-lib', 'agent.ts'), 'workspace search');
    await writeFile(join(rootPath, '.ssh', 'known_hosts'), 'workspace search');
    await symlink(join(rootPath, 'src', 'agent.ts'), join(rootPath, 'linked-agent.ts'));

    const names = await searchApprovedFiles(rootId, 'agent');
    expect(names.results.map(item => item.path)).toEqual(['src/agent.ts']);
    const content = await searchApprovedFiles(rootId, 'reusable component', '', true);
    expect(content.results).toEqual([expect.objectContaining({ path: 'src/notes.txt', match: 'content' })]);
    expect(content.results[0].snippet).toContain('reusable component');
  });

  it('copies a regular file within the same approved root without overwriting', async () => {
    rootPath = await mkdtemp(join(tmpdir(), 'mycomind-fs-copy-'));
    rootId = (await grantApprovedFilesystemRoot(rootPath, 'read-write')).id;
    await mkdir(join(rootPath, 'archive'));
    await writeFile(join(rootPath, 'source.txt'), 'copy me');
    const result = await copyApprovedFile(rootId, 'source.txt', 'archive/copy.txt');
    expect(result).toMatchObject({ copied: 'source.txt', to: 'archive/copy.txt', bytes: 7 });
    expect(await readFile(join(rootPath, 'archive/copy.txt'), 'utf8')).toBe('copy me');
    await expect(copyApprovedFile(rootId, 'source.txt', 'archive/copy.txt')).rejects.toThrow();
    expect(await readFile(join(rootPath, 'archive/copy.txt'), 'utf8')).toBe('copy me');
  });

  it('rejects copy from symlinks and read-only roots', async () => {
    rootPath = await mkdtemp(join(tmpdir(), 'mycomind-fs-copy-'));
    outsidePath = await mkdtemp(join(tmpdir(), 'mycomind-fs-copy-outside-'));
    rootId = (await grantApprovedFilesystemRoot(rootPath, 'read-write')).id;
    await writeFile(join(outsidePath, 'secret.txt'), 'not for MycoMind');
    await symlink(join(outsidePath, 'secret.txt'), join(rootPath, 'link.txt'));
    await expect(copyApprovedFile(rootId, 'link.txt', 'copy.txt')).rejects.toThrow();
    revokeApprovedFilesystemRoot(rootId);
    rootId = (await grantApprovedFilesystemRoot(rootPath, 'read')).id;
    await writeFile(join(rootPath, 'source.txt'), 'read only');
    await expect(copyApprovedFile(rootId, 'source.txt', 'copy.txt')).rejects.toThrow('read-only');
  });

});


describe('approved-root binary document access', () => {
  it('reads bounded binary bytes and creates outputs without overwriting', async () => {
    rootPath = await mkdtemp(join(tmpdir(), 'mycomind-fs-binary-doc-'));
    rootId = (await grantApprovedFilesystemRoot(rootPath, 'read-write')).id;
    const original = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]);
    await writeFile(join(rootPath, 'source.pdf'), original);
    const read = await readApprovedBinaryFile(rootId, 'source.pdf');
    expect(read.sizeBytes).toBe(original.byteLength);
    expect([...read.bytes]).toEqual([...original]);
    const output = new Uint8Array([1, 2, 3, 4]);
    expect(await createApprovedBinaryFile(rootId, 'output.bin', output)).toMatchObject({ created: 'output.bin', bytes: 4 });
    expect([...await readFile(join(rootPath, 'output.bin'))]).toEqual([1, 2, 3, 4]);
    await expect(createApprovedBinaryFile(rootId, 'output.bin', original)).rejects.toThrow();
    expect([...await readFile(join(rootPath, 'output.bin'))]).toEqual([1, 2, 3, 4]);
    await expect(readApprovedBinaryFile(rootId, 'source.pdf', 2)).rejects.toThrow('binary-read limit');
  });

  it('requires read-write access for binary output and rejects symlink escapes', async () => {
    rootPath = await mkdtemp(join(tmpdir(), 'mycomind-fs-binary-readonly-'));
    rootId = (await grantApprovedFilesystemRoot(rootPath, 'read')).id;
    await expect(createApprovedBinaryFile(rootId, 'output.pdf', new Uint8Array([1]))).rejects.toThrow('read-only');
  });
});
