import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { evaluateTaskOutcome, verifyProject } from './verification-manager';
import { sqlite } from './db';

const root = mkdtempSync(join(tmpdir(), 'mycomind-task-verification-'));
const src = join(root, 'src');

beforeEach(() => {
  rmSync(src, { recursive: true, force: true });
  mkdirSync(src, { recursive: true });
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe('task-aware project verification', () => {
  it('rejects an unchanged starter scaffold even when generic checks could pass', async () => {
    writeFileSync(join(src, 'main.tsx'), 'function App(){return <main><h1>Your new app</h1><p>Built with MycoMind. Replace this starter with your idea.</p></main>}');
    const result = await evaluateTaskOutcome(root, 'Build a dashboard');
    expect(result.status).toBe('failed');
    expect(result.summary).toMatch(/starter scaffold placeholder remains/i);
  });

  it('keeps the full verifier from marking a no-op starter as verified', async () => {
    const projectPath = join(root, 'starter-project');
    mkdirSync(join(projectPath, 'src'), { recursive: true });
    writeFileSync(join(projectPath, 'package.json'), JSON.stringify({ name: 'starter-project', scripts: { build: 'vite build' } }));
    writeFileSync(join(projectPath, 'src', 'main.tsx'), 'function App(){return <main><h1>Your new app</h1><p>Replace this starter with your idea.</p></main>}');
    const verification = await verifyProject({ id: 'task-verifier-noop-regression', path: projectPath }, root, 'Build a dashboard');
    try {
      expect(verification.status).toBe('failed');
      expect(verification.checks.find(check => check.name === 'task outcome')?.status).toBe('failed');
      expect(verification.checks.some(check => check.name === 'build')).toBe(false);
    } finally {
      sqlite.prepare('DELETE FROM verification_runs WHERE id = ?').run(verification.id);
    }
  });

  it('accepts source that demonstrates the requested dashboard outcome', async () => {
    writeFileSync(join(src, 'Dashboard.tsx'), 'export function Dashboard(){return <main><h1>Evidence Dashboard</h1><section>Open evidence reviews and status filters</section></main>}');
    const result = await evaluateTaskOutcome(root, 'Build an evidence review dashboard');
    expect(result.status).toBe('passed');
    expect(result.summary).toMatch(/task-specific evidence/i);
  });

  it('rejects unrelated source that does not demonstrate the requested task', async () => {
    writeFileSync(join(src, 'main.tsx'), 'export function App(){return <main><h1>Recipe collection</h1></main>}');
    const result = await evaluateTaskOutcome(root, 'Create a dashboard for evidence review');
    expect(result.status).toBe('failed');
    expect(result.summary).toMatch(/does not yet demonstrate/i);
  });

  it('does not apply creation checks to maintenance-only prompts', async () => {
    writeFileSync(join(src, 'main.tsx'), 'export function App(){return <main><h1>Your new app</h1></main>}');
    const result = await evaluateTaskOutcome(root, 'Investigate why the API returns a 500 error');
    expect(result.status).toBe('skipped');
  });
});
