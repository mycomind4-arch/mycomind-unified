import { simpleGit, type SimpleGit } from 'simple-git';
import { resolve, sep } from 'node:path';
import { readFile, writeFile, mkdir, realpath } from 'node:fs/promises';

export type CheckpointChange = { path: string; status: string };
export type CheckpointSummary = {
  runId: string; preRef: string; postRef: string | null; changes: CheckpointChange[];
  rollbackAvailable: boolean; message: string;
};
const gitFor = (path: string): SimpleGit => simpleGit(path);
const sensitive = /(^|\/)(\.env($|\.)|.*\.(pem|key|p12|pfx)|id_rsa|id_ed25519|credentials(\.|$)|secrets?(\.|$))/i;
const ignored = ['node_modules/', '**/node_modules/', 'dist/', '**/dist/', 'coverage/', '.vite/', '.env', '.env.*', '**/.env', '**/.env.*', '*.pem', '*.key', '*.p12', '*.pfx', '**/*.p12', '**/*.pfx', 'id_rsa', 'id_ed25519', 'credentials*', 'secret*'];
async function ensureSafeExcludes(projectPath: string): Promise<void> {
  const file = resolve(projectPath, '.git/info/exclude');
  await mkdir(resolve(projectPath, '.git/info'), { recursive: true });
  const current = await readFile(file, 'utf8').catch(() => '');
  const missing = ignored.filter(rule => !current.split('\n').includes(rule));
  if (missing.length) await writeFile(file, current + (current.endsWith('\n') || !current ? '' : '\n') + '# MycoMind local safety exclusions\n' + missing.join('\n') + '\n');
}

export async function createRunCheckpoint(projectPath: string, runId: string): Promise<string> {
  const root = resolve(projectPath);
  const git = gitFor(root);
  const isRepo = await git.checkIsRepo();
  if (!isRepo) throw new Error('This project is not a Git repository. Run stopped before changing files.');
  await ensureSafeExcludes(root);
  const status = await git.status();
  const changed = [...status.modified, ...status.created, ...status.deleted, ...status.not_added, ...status.renamed.map(x => x.to)];
  const unsafe = changed.filter(file => sensitive.test(file));
  if (unsafe.length) throw new Error('Run blocked: sensitive-looking files have uncommitted changes (' + unsafe.join(', ') + '). Commit or secure those files before running an agent.');
  if (status.files.length) {
    await git.add('-A');
    const staged = await git.diff(['--cached', '--name-only']);
    if (staged.trim()) await git.commit('mycomind: pre-run checkpoint ' + runId.slice(0, 8));
  }
  const ref = (await git.revparse(['HEAD'])).trim();
  return ref;
}

export async function finalizeRunCheckpoint(projectPath: string, runId: string, preRef: string): Promise<CheckpointSummary> {
  const root = resolve(projectPath);
  const git = gitFor(root);
  await ensureSafeExcludes(root);
  const status = await git.status();
  const unsafe = status.files.map(f => f.path).filter(file => sensitive.test(file));
  if (unsafe.length) {
    await git.reset(['--', ...unsafe]);
  }
  await git.add('-A');
  const staged = await git.diff(['--cached', '--name-only']);
  let postRef = (await git.revparse(['HEAD'])).trim();
  if (staged.trim()) {
    await git.commit('mycomind: agent run ' + runId.slice(0, 8));
    postRef = (await git.revparse(['HEAD'])).trim();
  }
  const raw = await git.raw(['diff', '--name-status', preRef, postRef]);
  const changes = raw.split('\n').filter(Boolean).map(line => {
    const [statusCode, ...parts] = line.split('\t');
    return { status: statusCode, path: parts.join(' → ') };
  });
  return {
    runId, preRef, postRef, changes,
    rollbackAvailable: postRef !== preRef,
    message: postRef === preRef ? 'No agent file changes were committed.' : 'Agent changes saved in a Git commit.'
  };
}

export async function rollbackRun(projectPath: string, preRef: string, postRef: string): Promise<void> {
  const git = gitFor(resolve(projectPath));
  const root = resolve(projectPath);
  const top = resolve((await git.revparse(['--show-toplevel'])).trim());
  const [realRoot, realTop] = await Promise.all([realpath(root), realpath(top)]);
  if (realTop !== realRoot && !realTop.startsWith(realRoot + sep)) throw new Error('Git repository root is outside this project.');
  const current = (await git.revparse(['HEAD'])).trim();
  if (current !== postRef) throw new Error('Rollback paused: this project has newer commits. Nothing was changed.');
  const status = await git.status();
  if (!status.isClean()) throw new Error('Rollback paused: there are uncommitted changes. Commit or save them before rolling back.');
  if (preRef === postRef) throw new Error('There are no agent changes to roll back.');
  await git.reset(['--hard', preRef]);
}
