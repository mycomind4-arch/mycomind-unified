import { afterEach, describe, expect, it } from 'vitest';
import { mkdtemp, mkdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApprovedDirectory, createApprovedFile, grantApprovedFilesystemRoot, listApprovedDirectory, moveApprovedFile, readApprovedFile, revokeApprovedFilesystemRoot, writeApprovedFile } from './local-filesystem';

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
});
