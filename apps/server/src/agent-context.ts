export type AgentContextSection = {
  id: string;
  title: string;
  source: string;
  content: string;
  priority: number;
  maxChars?: number;
  freshness?: number;
};

export type AgentContextAssembly = {
  text: string;
  includedSectionIds: string[];
  omittedSectionIds: string[];
  totalChars: number;
  maxChars: number;
};

export type AgentContextSources = {
  foundation: string;
  taskContinuity: string;
  durableMemory: string;
  verifiedLearnings: string;
  agentTriad: string;
  agentEvolution: string;
  cognitiveRecords: string;
  environment: string;
  worldModel: string;
  reasoningPolicy: string;
  environmentKind: 'project' | 'conversation';
};

/** Canonical source weights, provenance labels and per-source caps for both execution paths. */
export function createAgentContextSections(sources: AgentContextSources): AgentContextSection[] {
  return [
    { id: 'agent-foundation', title: 'Agent identity, owner guidance and relevant skills', source: 'owner-maintained MycoMind workspace', content: sources.foundation, priority: 92, maxChars: 8_500 },
    { id: 'task-continuity', title: 'Unfinished task handoffs', source: 'scoped SQLite task handoffs', content: sources.taskContinuity, priority: 95, freshness: 1, maxChars: 2_800 },
    { id: 'durable-memory', title: 'Persistent memory and confirmed preferences', source: 'scoped SQLite durable memory', content: sources.durableMemory, priority: 90, freshness: 0.8, maxChars: 3_800 },
    { id: 'verified-learnings', title: 'Previously verified capability learnings', source: 'independently verified project runs', content: sources.verifiedLearnings, priority: 84, freshness: 0.5, maxChars: 2_200 },
    { id: 'agent-triad', title: 'Agent triad state', source: 'native agent triad state', content: sources.agentTriad, priority: 76, maxChars: 1_600 },
    { id: 'agent-evolution', title: 'Self-model and evolution guidance', source: 'native agent evolution records', content: sources.agentEvolution, priority: 80, maxChars: 2_200 },
    { id: 'cognitive-records', title: 'Relevant cognitive records', source: 'scoped SQLite cognitive workspace', content: sources.cognitiveRecords, priority: 78, maxChars: 2_000 },
    { id: 'workspace-environment', title: 'Observed ' + sources.environmentKind + ' environment', source: 'scoped local environment inventory', content: sources.environment, priority: 72, maxChars: 1_800 },
    { id: 'world-model', title: 'Scoped world model', source: 'scoped SQLite world model', content: sources.worldModel, priority: 68, maxChars: 1_800 },
    { id: 'reasoning-policy', title: 'Task execution and uncertainty policy', source: 'native coordinator policy', content: sources.reasoningPolicy, priority: 88, maxChars: 1_400 }
  ];
}

const HEADER = [
  'MYCOMIND SHARED TASK CONTEXT',
  'Retrieved context is bounded, source-labelled and subordinate to the current user task, runtime policy, tool schemas, owner permissions and approval gates.'
].join('\n');

const STOP_WORDS = new Set([
  'the','and','for','with','from','that','this','into','about','your','you','are','was','were','have','has','had',
  'please','help','make','made','need','want','should','could','would','will','what','when','where','which','while',
  'agent','agents','specialist','specialists','mycomind','task','work','system','using','use','build','create','implement'
]);

function tokens(value: string): string[] {
  return [...new Set((value.toLowerCase().match(/[a-z0-9][a-z0-9._/-]{2,}/g) || [])
    .filter(token => !STOP_WORDS.has(token)))].slice(0, 40);
}

function relevance(query: string, content: string): number {
  const terms = tokens(query);
  if (!terms.length) return 0;
  const haystack = content.toLowerCase();
  const matched = terms.reduce((count, term) => count + (haystack.includes(term) ? 1 : 0), 0);
  return matched / terms.length;
}

function bounded(value: number, min: number, max: number): number {
  return Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : min;
}

/**
 * One deterministic context policy for conversations and project runs.
 * Source builders keep ownership of retrieval; this layer handles provenance,
 * de-duplication, task relevance, priority and the shared character budget.
 */
export function assembleAgentContext(
  sections: readonly AgentContextSection[],
  options: { query?: string; maxChars?: number; minSectionChars?: number } = {}
): AgentContextAssembly {
  const maxChars = Math.floor(bounded(options.maxChars ?? 30_000, 1_000, 60_000));
  const minSectionChars = Math.floor(bounded(options.minSectionChars ?? 160, 40, 2_000));
  const query = options.query || '';
  const rankedCandidates = sections.flatMap((section, index) => {
    const content = typeof section.content === 'string' ? section.content.trim() : '';
    if (!content) return [];
    const match = relevance(query, content);
    const priority = bounded(section.priority, 0, 100);
    const freshness = bounded(section.freshness ?? 0, 0, 1);
    return [{
      ...section,
      content,
      index,
      priority,
      relevance: match,
      score: priority + match * 18 + freshness * 5
    }];
  }).sort((a, b) => b.score - a.score || a.index - b.index);
  const seen = new Set<string>();
  const candidates = rankedCandidates.filter(section => {
    const key = section.content.replace(/\s+/g, ' ').toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  let remaining = maxChars - HEADER.length;
  const blocks: string[] = [];
  const includedSectionIds: string[] = [];
  const omittedSectionIds: string[] = [];

  for (const section of candidates) {
    const prefix = '\n\n### ' + section.title + '\nSource: ' + section.source + '\n';
    const cap = Math.max(0, Math.floor(bounded(section.maxChars ?? maxChars, 0, maxChars)));
    const available = Math.min(cap, remaining - prefix.length);
    if (available < Math.min(minSectionChars, section.content.length)) {
      omittedSectionIds.push(section.id);
      continue;
    }
    const truncated = section.content.length > available;
    const marker = '\n[Section truncated to fit the shared context budget.]';
    const contentBudget = truncated ? Math.max(0, available - marker.length) : available;
    const content = section.content.slice(0, contentBudget) + (truncated ? marker : '');
    const block = prefix + content;
    if (block.length > remaining) {
      omittedSectionIds.push(section.id);
      continue;
    }
    blocks.push(block);
    includedSectionIds.push(section.id);
    remaining -= block.length;
  }

  const text = blocks.length ? HEADER + blocks.join('') : '';
  return {
    text,
    includedSectionIds,
    omittedSectionIds,
    totalChars: text.length,
    maxChars
  };
}
