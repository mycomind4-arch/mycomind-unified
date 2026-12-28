/** Provider-independent policy for bounded, task-specific specialist work. */
export type AgentTaskClass = 'simple' | 'research' | 'implementation' | 'review' | 'publishing' | 'deep-research';
export type AgentModelProfile = { model: string; modelSelection: 'owner-profile' | 'economical-config' | 'quality-config' | 'default'; reasoningEffort: 'low' | 'medium' | 'high'; maxConcurrentAgents: number; timeoutMs: number; maxSpecialists: number };

const MODEL_DEFAULT = 'gpt-6-luna';
const MAX_TIMEOUT_MS = 30 * 60_000;

export function classifyAgentTask(prompt: string, researchMode = false): AgentTaskClass {
  if (researchMode) return 'deep-research';
  const value = prompt.toLowerCase();
  // Negated action lists are constraints, not requested implementation work.
  const intentValue = value.replace(/\b(?:do not|don't|never|avoid)(?:\s+want\s+to)?\s+(?:modify|create|delete|write|build|implement|refactor|fix|change|edit|update|generate|produce|develop|integrate|repair|design|make|code|debug|patch)\b(?:\s*,?\s*(?:or|and)?\s*(?:modify|create|delete|write|build|implement|refactor|fix|change|edit|update|generate|produce|develop|integrate|repair|design|make|code|debug|patch)\b)*/g, ' ');
  // Detect the requested outcome before generic review vocabulary. A build
  // request that also says "test it" is still implementation work.
  if (/\b(build|implement|code|refactor|fix|debug|integrate|develop|create|make|design|generate|write|produce|update|revise|repair)\b/.test(intentValue)
    && /\b(website|web site|webpage|web page|landing page|homepage|home page|site|app|application|software|component|interface|frontend|front end|ui|dashboard|feature|workflow|api|endpoint|script|program|tool|project|page|prototype|design system|bug|issue|error|security)\b/.test(intentValue)) return 'implementation';
  const hasBookOrPortfolioTarget = /\b(book|books|manuscript|manuscripts|publishing|publish|kdp|epub|portfolio)\b/.test(intentValue);
  const hasPublishingAction = /\b(prepare|make|finish|polish|edit|proofread|format|publish|produce|revise|update|complete|audit|validate|review|rebuild)\b/.test(intentValue);
  if (hasBookOrPortfolioTarget && hasPublishingAction) return 'publishing';
  const hasResearchIntent = /\b(research|compare|investigate|sources|market analysis|competitors)\b/.test(intentValue);
  const hasReviewIntent = /\b(review|audit|inspect|qa|security|critique)\b/.test(intentValue);
  if (hasResearchIntent && !hasReviewIntent) return 'research';
  if (hasReviewIntent || /\b(verify|test)\b/.test(intentValue)) return 'review';
  if (/\b(build|implement|code|refactor|fix|debug|integrate|develop)\b/.test(intentValue)) return 'implementation';
  return 'simple';
}

export function resolveAgentModelProfile(args: {
  taskClass: AgentTaskClass;
  configuredModel?: string;
  requestedConcurrency?: number;
  requestedSpecialists?: number;
  configuredTimeoutMs?: number;
  configuredReasoningEffort?: AgentModelProfile['reasoningEffort'];
}): AgentModelProfile {
  const limits: Record<AgentTaskClass, { concurrency: number; specialists: number; timeout: number; reasoning: AgentModelProfile['reasoningEffort'] }> = {
    simple: { concurrency: 1, specialists: 0, timeout: 5 * 60_000, reasoning: 'low' },
    research: { concurrency: 3, specialists: 3, timeout: 15 * 60_000, reasoning: 'medium' },
    implementation: { concurrency: 2, specialists: 2, timeout: 15 * 60_000, reasoning: 'medium' },
    review: { concurrency: 2, specialists: 2, timeout: 10 * 60_000, reasoning: 'medium' },
    publishing: { concurrency: 5, specialists: 5, timeout: MAX_TIMEOUT_MS, reasoning: 'high' },
    'deep-research': { concurrency: 6, specialists: 6, timeout: MAX_TIMEOUT_MS, reasoning: 'high' }
  };
  const limit = limits[args.taskClass];
  const requested = Number.isFinite(args.requestedConcurrency) ? Math.floor(args.requestedConcurrency!) : limit.concurrency;
  const timeout = Number.isFinite(args.configuredTimeoutMs) && args.configuredTimeoutMs! > 0
    ? Math.min(MAX_TIMEOUT_MS, Math.max(60_000, Math.floor(args.configuredTimeoutMs!)))
    : limit.timeout;
  const economicalModel = process.env.MYCOMIND_ECONOMICAL_MODEL?.trim();
  const qualityModel = process.env.MYCOMIND_QUALITY_MODEL?.trim();
  const configuredModel = args.configuredModel?.trim();
  const model = configuredModel || (args.taskClass === 'simple' && economicalModel) || (args.taskClass === 'deep-research' && qualityModel) || process.env.MYCOMIND_AGENT_MODEL?.trim() || MODEL_DEFAULT;
  const modelSelection: AgentModelProfile['modelSelection'] = configuredModel || process.env.MYCOMIND_AGENT_MODEL?.trim()
    ? 'owner-profile'
    : args.taskClass === 'simple' && economicalModel ? 'economical-config'
      : args.taskClass === 'deep-research' && qualityModel ? 'quality-config' : 'default';
  return {
    model, modelSelection,
    reasoningEffort: args.configuredReasoningEffort || limit.reasoning,
    maxConcurrentAgents: Math.max(1, Math.min(limit.concurrency, requested, 6)),
    timeoutMs: timeout,
    maxSpecialists: Math.max(0, Math.min(limit.specialists, Number.isFinite(args.requestedSpecialists) ? Math.floor(args.requestedSpecialists!) : requested, 6))
  };
}

/** Register each native child once; returns false when the run's total specialist budget is exceeded. */
export function registerAgentSpawn(agentIds: Set<string>, agentId: string, maxSpecialists: number): boolean {
  const id = agentId.trim();
  if (!id || agentIds.has(id)) return true;
  if (agentIds.size >= Math.max(0, Math.floor(maxSpecialists))) return false;
  agentIds.add(id);
  return true;
}
