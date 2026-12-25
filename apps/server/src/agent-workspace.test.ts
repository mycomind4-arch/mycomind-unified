import { afterEach, describe, expect, it } from 'vitest';
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ensureAgentWorkspace, listPersistentSkillMetadata, loadAgentWorkspaceContext } from './agent-workspace';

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

  it('loads only task-relevant built-in skills into the agent context', async () => {
    const root = await tempRoot();
    const context = await loadAgentWorkspaceContext(root, 'Extract this PDF and check it for PII before disclosure.');
    expect(context).toContain('Document Processing Skill');
    expect(context).toContain('Document Intelligence Skill');
    expect(context).toContain('Document Privacy Review Skill');
    expect(context).not.toContain('Document Packet Assembly Skill');
  });

  it('reserves a bounded share for task-relevant skills under a caller-supplied context budget', async () => {
    const root = await tempRoot();
    const skillDir = join(root, 'skills', 'budgeted-research');
    await mkdir(skillDir, { recursive: true });
    await writeFile(join(skillDir, 'SKILL.md'), [
      '---',
      'name: Budgeted Research',
      'description: Research primary sources and legal authorities.',
      '---',
      '## Purpose',
      'Retrieve and assess primary source evidence.',
      '## Source status',
      '**RECOVERED**',
      '## Operating workflow',
      'Compare official sources and record provenance.',
      '## Safety and quality boundaries',
      'Do not invent sources.'
    ].join('\n'));
    const context = await loadAgentWorkspaceContext(root, 'Research primary sources and legal authorities', 6_000);
    expect(context.length).toBeLessThanOrEqual(6_000);
    expect(context).toContain('MYCOMIND PERSISTENT AGENT FOUNDATION');
    expect(context).toContain('Budgeted Research');
  });

  it('discovers task-relevant skills from the persistent MycoMind skill directory', async () => {
    const root = await tempRoot();
    const skillDir = join(root, 'skills', 'fundflow-grant-writing-os');
    await mkdir(skillDir, { recursive: true });
    await writeFile(join(skillDir, 'SKILL.md'), [
      '---',
      'name: mycomind-fundflow-grant-writing-os',
      'description: "FundFlow grant funding eligibility, application strategy and financial forecasting."',
      '---',
      '',
      '# FundFlow Grant Writing OS',
      'Use verified eligibility evidence and transparent financial forecasts.'
    ].join('\n'));
    const context = await loadAgentWorkspaceContext(root, 'Prepare a grant funding application and cash forecast.');
    expect(context).toContain('FundFlow Grant Writing OS');
    expect(context).not.toContain('Deal Closer OS');
  });
});


describe('persistent skill metadata discovery', () => {
  it('indexes frontmatter only and keeps installed skills untrusted', async () => {
    const root = await tempRoot();
    const skillDir = join(root, 'skills', 'fundflow-grant-writing-os');
    await mkdir(skillDir, { recursive: true });
    await writeFile(join(skillDir, 'SKILL.md'), [
      '---',
      'name: "FundFlow Grant Writing OS"',
      'description: "Grant eligibility, application strategy and funding forecasts."',
      'engineIds:',
      '  - packages/document-intelligence-engine',
      'toolNames: [mycomind_document_extract]',
      '---',
      '',
      '# Private procedure body must not be indexed.'
    ].join('\n'));
    const skills = await listPersistentSkillMetadata(root);
    expect(skills).toEqual([{
      slug: 'fundflow-grant-writing-os', name: 'FundFlow Grant Writing OS',
      description: 'Grant eligibility, application strategy and funding forecasts.',
      source: 'agent-workspace/skills/fundflow-grant-writing-os/SKILL.md',
      engineIds: ['packages/document-intelligence-engine'], toolNames: ['mycomind_document_extract']
    }]);
  });

  it('skips symlinked skill directories and skill files', async () => {
    const root = await tempRoot();
    const external = await tempRoot();
    await mkdir(join(root, 'skills', 'linked-directory'), { recursive: true });
    await writeFile(join(external, 'SKILL.md'), '---\nname: escaped\ndescription: escaped\n---\n');
    await rm(join(root, 'skills', 'linked-directory'), { recursive: true });
    await symlink(external, join(root, 'skills', 'linked-directory'));
    const regular = join(root, 'skills', 'linked-file');
    await mkdir(regular, { recursive: true });
    await symlink(join(external, 'SKILL.md'), join(regular, 'SKILL.md'));
    expect(await listPersistentSkillMetadata(root)).toEqual([]);
  });
});
