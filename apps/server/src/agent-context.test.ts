import { describe, expect, it } from 'vitest';
import { assembleAgentContext, createAgentContextSections, createWorkspaceTaskSection } from './agent-context';

describe('shared agent context assembly', () => {
  it('orders sections by priority and task relevance while retaining source provenance', () => {
    const result = assembleAgentContext([
      { id: 'generic', title: 'General notes', source: 'workspace', content: 'Unrelated baseline note.', priority: 50 },
      { id: 'relevant', title: 'Relevant memory', source: 'SQLite durable memory', content: 'Research market competitors and validate primary sources.', priority: 50 },
      { id: 'policy', title: 'Owner policy', source: 'architecture decisions', content: 'Preserve local-first architecture and owner approvals.', priority: 90 }
    ], { query: 'Research market competitors', maxChars: 4_000 });

    expect(result.includedSectionIds[0]).toBe('policy');
    expect(result.includedSectionIds.indexOf('relevant')).toBeLessThan(result.includedSectionIds.indexOf('generic'));
    expect(result.text).toContain('Source: SQLite durable memory');
    expect(result.text).toContain('Source: architecture decisions');
  });

  it('deduplicates identical sections and stays within the shared character budget', () => {
    const duplicate = 'Shared durable evidence '.repeat(80);
    const result = assembleAgentContext([
      { id: 'first', title: 'Memory', source: 'SQLite', content: duplicate, priority: 80, maxChars: 1_800 },
      { id: 'duplicate', title: 'Duplicate memory', source: 'SQLite', content: duplicate, priority: 100, maxChars: 1_800 },
      { id: 'skills', title: 'Skills', source: 'Persistent skills', content: 'Skill instructions '.repeat(800), priority: 70, maxChars: 5_000 }
    ], { query: 'evidence skills', maxChars: 2_100 });

    expect(result.totalChars).toBeLessThanOrEqual(2_600);
    expect(result.includedSectionIds).toContain('duplicate');
    expect(result.includedSectionIds).not.toContain('first');
    expect(result.omittedSectionIds).toContain('skills');
  });

  it('does not emit empty sections and marks a truncated section', () => {
    const result = assembleAgentContext([
      { id: 'empty', title: 'Empty', source: 'none', content: '   ', priority: 100 },
      { id: 'long', title: 'Long note', source: 'project history', content: 'Evidence '.repeat(2_000), priority: 80, maxChars: 5_000 }
    ], { maxChars: 1_400 });

    expect(result.includedSectionIds).toEqual(['long']);
    expect(result.text).toContain('[Section truncated to fit the shared context budget.]');
    expect(result.totalChars).toBeLessThanOrEqual(1_400);
  });

  it('uses one canonical source policy for conversation and project execution', () => {
    const sources = {
      foundation: 'Identity and relevant skills.',
      taskContinuity: 'Paused task checkpoint.',
      durableMemory: 'Confirmed owner preference.',
      verifiedLearnings: 'Previously verified run.',
      agentTriad: 'Agent triad state.',
      agentEvolution: 'Evolution profile.',
      cognitiveRecords: 'Evidence record.',
      environment: 'Observed files and dependencies.',
      worldModel: 'Scoped world model.',
      reasoningPolicy: 'Verify before reporting.',
      environmentKind: 'project' as const
    };
    const project = createAgentContextSections(sources);
    const conversation = createAgentContextSections({ ...sources, environmentKind: 'conversation' });
    expect(project.map(item => item.id)).toEqual(conversation.map(item => item.id));
    expect(project.map(item => item.priority)).toEqual(conversation.map(item => item.priority));
    expect(project.find(item => item.id === 'workspace-environment')?.title).toContain('project');
    expect(conversation.find(item => item.id === 'workspace-environment')?.title).toContain('conversation');
    const contract = project.find(item => item.id === 'capability-execution-contract');
    expect(contract?.priority).toBe(99);
    expect(contract?.content).toContain('mycomind_capability_search');
    expect(contract?.content).toContain('mycomind_capability_health');
    expect(contract?.content).toContain('independently');
    expect(contract?.content).toContain('Do not blindly repeat the same failing call.');
  });

  it('injects only task-relevant workspace contracts into the shared agent context', () => {
    const sources = {
      foundation: '', taskContinuity: '', durableMemory: '', verifiedLearnings: '',
      agentTriad: '', agentEvolution: '', cognitiveRecords: '', environment: '',
      worldModel: '', reasoningPolicy: '', environmentKind: 'project' as const
    };
    const sections = createAgentContextSections(sources);
    const result = assembleAgentContext(sections, { query: 'edit a book manuscript chapter', maxChars: 8_000 });
    expect(result.includedSectionIds).toContain('workspace-contract:book-studio');
    expect(result.includedSectionIds).not.toContain('workspace-contract:marketing');
    expect(result.text).toContain('Permissions:');
    expect(result.text).toContain('Verification:');
  });

  it('selects the matching workspace as an explicit runtime task contract', () => {
    const book = createWorkspaceTaskSection('Finish this book manuscript and prepare it for publishing');
    expect(book?.id).toBe('active-workspace-task-contract');
    expect(book?.title).toContain('Book Studio');
    expect(book?.content).toContain('Required inputs:');
    expect(book?.content).toContain('Verification requirements:');
    expect(book?.content).toContain('do not treat declared capabilities as proof of execution');

    const marketing = createWorkspaceTaskSection('Research competitors and SEO keywords');
    expect(marketing?.title).toContain('Marketing Studio');
    expect(createWorkspaceTaskSection('Hello, how are you?')).toBeNull();
  });

  it('returns an empty string when every source is empty', () => {
    const result = assembleAgentContext([
      { id: 'empty', title: 'Empty', source: 'none', content: '', priority: 100 }
    ]);
    expect(result.text).toBe('');
    expect(result.totalChars).toBe(0);
  });
});
