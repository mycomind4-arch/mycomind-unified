import { afterEach, describe, expect, it } from 'vitest';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { simpleGit } from 'simple-git';
import { createRunCheckpoint, finalizeRunCheckpoint, rollbackRun } from './checkpoint-manager';

const roots: string[] = [];
async function fixture() {
  const root = await mkdtemp(join(tmpdir(), 'mycomind-checkpoint-'));
  roots.push(root);
  const git = simpleGit(root);
  await git.init();
  await git.addConfig('user.name', 'Test');
  await git.addConfig('user.email', 'test@localhost');
  await writeFile(join(root, 'app.txt'), 'original');
  await git.add('app.txt');
  await git.commit('initial');
  return { root, git };
}
afterEach(async () => { await Promise.all(roots.splice(0).map(root => rm(root, { recursive: true, force: true }))); });

describe('Git run checkpoints', () => {
  it('captures agent changes and safely restores the pre-run commit', async () => {
    const { root } = await fixture();
    const pre = await createRunCheckpoint(root, 'run-12345678');
    await writeFile(join(root, 'app.txt'), 'agent change');
    await writeFile(join(root, 'new.txt'), 'new file');
    const summary = await finalizeRunCheckpoint(root, 'run-12345678', pre);
    expect(summary.changes.map(change => change.path)).toEqual(expect.arrayContaining(['app.txt', 'new.txt']));
    expect(summary.rollbackAvailable).toBe(true);
    await rollbackRun(root, pre, summary.postRef!);
    expect(await readFile(join(root, 'app.txt'), 'utf8')).toBe('original');
    await expect(readFile(join(root, 'new.txt'), 'utf8')).rejects.toThrow();
  });

  it('does not commit local secrets or dependency/build folders', async () => {
    const { root, git } = await fixture();
    await writeFile(join(root, '.env'), 'TOKEN=do-not-commit');
    await mkdir(join(root, 'node_modules'), { recursive: true });
    await writeFile(join(root, 'node_modules', 'junk.txt'), 'dependency');
    const pre = await createRunCheckpoint(root, 'run-secret');
    const summary = await finalizeRunCheckpoint(root, 'run-secret', pre);
    expect(summary.changes).toEqual([]);
    expect((await git.status()).isClean()).toBe(true);
  });

  it('blocks a rollback if the project has newer uncommitted work', async () => {
    const { root } = await fixture();
    const pre = await createRunCheckpoint(root, 'run-rollback');
    await writeFile(join(root, 'app.txt'), 'agent change');
    const summary = await finalizeRunCheckpoint(root, 'run-rollback', pre);
    await writeFile(join(root, 'app.txt'), 'new user work');
    await expect(rollbackRun(root, pre, summary.postRef!)).rejects.toThrow(/uncommitted changes/);
    expect(await readFile(join(root, 'app.txt'), 'utf8')).toBe('new user work');
  });
});
