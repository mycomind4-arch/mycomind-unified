import { afterEach, describe, expect, it } from 'vitest';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ensureAgentWorkspace, loadAgentWorkspaceContext } from './agent-workspace';

const roots: string[] = [];
async function tempRoot() {
  const root = await mkdtemp(join(tmpdir(), 'mycomind-agent-workspace-'));
  roots.push(root);
  return root;
}
afterEach(async () => {
  await Promise.all(roots.splice(0).map(root => rm(root, { recursive: true, force: true })));
});

describe('persistent agent workspace', () => {
  it('seeds identity, personality, memory, tools, and skills foundations', async () => {
    const root = await tempRoot();
    await ensureAgentWorkspace(root);
    const soul = await readFile(join(root, 'SOUL.md'), 'utf8');
    const identity = await readFile(join(root, 'IDENTITY.md'), 'utf8');
    expect(soul).toContain('Non-negotiable integrity');
    expect(await readFile(join(root, 'HEART.md'), 'utf8')).toContain('motivational and relational regulation');
    expect(await readFile(join(root, 'BRAIN.md'), 'utf8')).toContain('Emergence protocol');
    expect(identity).toContain('MycoMind');
    expect(await readFile(join(root, 'MEMORY.md'), 'utf8')).toContain('Learning standard');
  });

  it('never overwrites owner-edited foundation files', async () => {
    const root = await tempRoot();
    await ensureAgentWorkspace(root);
    await writeFile(join(root, 'SOUL.md'), '# Owner custom soul\nKeep this exact text.');
    await ensureAgentWorkspace(root);
    expect(await readFile(join(root, 'SOUL.md'), 'utf8')).toBe('# Owner custom soul\nKeep this exact text.');
  });

  it('loads bounded context and tolerates optional files being absent', async () => {
    const root = await tempRoot();
    await ensureAgentWorkspace(root);
    await writeFile(join(root, 'MEMORY.md'), 'M'.repeat(30000));
    const context = await loadAgentWorkspaceContext(root);
    expect(context).toContain('MYCOMIND PERSISTENT AGENT FOUNDATION');
    expect(context).toContain('SOUL.md');
    expect(context.length).toBeLessThanOrEqual(25000);
  });
});
