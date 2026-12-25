import type { CapabilityManifestMetadata } from './capability-manifests';
import type { PromptPackRecord } from '../../../../packages/prompt-pack-engine/src/index';

export type LibraryEntry = {
  name: string; path: string; kind?: string; version?: string; description?: string;
  category?: string; license_status?: string; stage_allowed?: boolean;
};
export type CapabilityDescriptor = {
  schemaVersion: 1; id: string; kind: 'library' | 'engine' | 'prompt-pack' | 'skill' | 'agent-role' | 'mcp-tool' | 'verified-learning'; name: string;
  version: string | null; source: string; status: string; description: string;
  dependencies: string[]; tools: string[]; activation: 'not_assessed' | 'blocked';
  serverId?: string; inputSchema?: Record<string, unknown>; runtimeStatus?: 'local' | 'connected'; schemaTrust?: 'native' | 'external-untrusted'; observedAt?: string;
  reusableAssets?: string[]; verificationChecks?: string[]; verifiedAt?: string;
  referenceResolution?: ReturnType<typeof resolveCapabilityReferences>; manifest?: CapabilityManifestMetadata;
};
export function describeCapabilities(library: readonly LibraryEntry[], packs: readonly PromptPackRecord[]): CapabilityDescriptor[] {
  return [
    ...library.map(item => ({
      schemaVersion: 1 as const, id: (item.kind === 'engine' ? 'engine:' : 'library:') + item.path,
      kind: (item.kind === 'engine' ? 'engine' : 'library') as 'engine' | 'library',
      name: item.name, version: item.version || null, source: item.path,
      status: [item.license_status || 'unknown', item.stage_allowed === false ? 'not-stage-allowed' : 'stage-allowed'].join('; '), description: item.description || '',
      dependencies: [], tools: [], activation: 'not_assessed' as const
    })),
    ...packs.map(pack => ({
      schemaVersion: 1 as const, id: 'prompt-pack:' + pack.id, kind: 'prompt-pack' as const,
      name: pack.name, version: null, source: 'prompt-packs/catalog.json',
      status: pack.status, description: pack.description,
      dependencies: [...(pack.engineIds || [])], tools: [...(pack.toolNames || [])],
      activation: (pack.status === 'pointer_only' || pack.status === 'review_required' || (pack.status === 'reconstructed' && !pack.skillInstalled) ? 'blocked' : 'not_assessed') as 'blocked' | 'not_assessed'
    }))
  ];
}
const SEARCH_STOP_WORDS = new Set([
  'the','and','for','with','from','that','this','into','about','your','you','are','was','were','have','has','had',
  'please','help','make','need','want','should','could','would','will','what','when','where','which','while',
  'tools','tool','skills','skill','capability','capabilities','mycomind','can','does','how','use','using','to','of','on','in'
]);

export function searchCapabilities(items: readonly CapabilityDescriptor[], query: string, limit = 30) {
  const terms = [...new Set((query.toLowerCase().match(/[a-z0-9]{2,}/g) || [])
    .filter(term => !SEARCH_STOP_WORDS.has(term)))].slice(0, 24);
  const boundedLimit = Math.max(1, Math.min(100, Math.floor(limit) || 30));
  if (!terms.length) return { count: items.length, items: items.slice(0, boundedLimit) };

  const ranked = items.map((item, index) => {
    const name = [item.name, item.id, item.kind].join(' ').toLowerCase();
    const description = [item.description, item.status, item.serverId || ''].join(' ').toLowerCase();
    const details = [
      ...item.dependencies, ...item.tools, ...(item.reusableAssets || []),
      ...(item.manifest ? [item.manifest.packageName || '', item.manifest.version || '', item.manifest.description || '',
        ...item.manifest.runtimeDependencies, ...item.manifest.optionalDependencies, ...item.manifest.developmentDependencies,
        ...item.manifest.scriptNames, ...item.manifest.exportNames] : [])
    ].join(' ').toLowerCase();
    const nameTokens = new Set(name.match(/[a-z0-9]+/g) || []);
    const descriptionTokens = new Set(description.match(/[a-z0-9]+/g) || []);
    const detailTokens = new Set(details.match(/[a-z0-9]+/g) || []);
    let matched = 0;
    let score = 0;
    for (const term of terms) {
      if (nameTokens.has(term) || (term.length >= 5 && name.includes(term))) { matched++; score += 7; }
      else if (descriptionTokens.has(term) || (term.length >= 5 && description.includes(term))) { matched++; score += 3; }
      else if (detailTokens.has(term) || (term.length >= 5 && details.includes(term))) { matched++; score += 2; }
    }
    if (matched === terms.length) score += 5;
    if (query.trim() && name.includes(query.toLowerCase().trim())) score += 12;
    return { item, index, matched, score };
  }).filter(result => result.score > 0)
    .sort((a, b) => b.score - a.score || b.matched - a.matched || a.index - b.index);

  return { count: ranked.length, items: ranked.slice(0, boundedLimit).map(result => result.item) };
}

// Resolution is metadata-only: a matching reference is not proof of runtime availability.
export function resolveCapabilityReferences(
  capability: CapabilityDescriptor,
  known: { engines: readonly string[]; tools: readonly string[] }
) {
  const engines = new Set(known.engines);
  const tools = new Set(known.tools);
  const dependencies = capability.dependencies.map(id => ({ id, declared: engines.has(id), resolution: engines.has(id) ? 'catalog-resolved' as const : 'unresolved' as const }));
  const toolReferences = capability.tools.map(id => ({ id, declared: tools.has(id), resolution: tools.has(id) ? 'schema-observed' as const : 'unresolved' as const }));
  return {
    id: capability.id,
    activation: capability.activation,
    dependencies,
    tools: toolReferences,
    unresolved: [
      ...dependencies.filter(ref => !ref.declared).map(ref => 'engine:' + ref.id),
      ...toolReferences.filter(ref => !ref.declared).map(ref => 'tool:' + ref.id)
    ],
    runtimeVerified: false as const
  };
}

// Explicit aliases for implemented prompt-pack engines. A declared tool is not a live health check.
export const promptPackEngineTools: Readonly<Record<string, string>> = Object.freeze({
  'cash-forecast': 'mycomind_cash_forecast',
  'business-capacity': 'mycomind_business_capacity',
  'true-rate': 'mycomind_true_rate_calculator',
  'offer-margin': 'mycomind_offer_margin_calculator',
  'pipeline-forecast': 'mycomind_pipeline_forecast',
  'loan-amortization': 'mycomind_creative_finance_amortization',
  'proof-or-kill-verdict': 'mycomind_proof_or_kill_verdict',
  'fundflow-opportunity-score': 'mycomind_fundflow_opportunity_score',
  'problem-priority-score': 'mycomind_problem_priority_score',
  'acquireflow-sde-normalization': 'mycomind_acquireflow_sde_normalize',
  'acquireflow-deal-triage': 'mycomind_acquireflow_triage',
  'niche-opportunity-score': 'mycomind_niche_opportunity_score',
  'marketing-campaign-metrics': 'mycomind_marketing_campaign_metrics',
  'prompt-pack-quality-audit': 'mycomind_prompt_pack_quality_audit',
});
export function declaredPromptPackEngines(toolNames: readonly string[]) {
  const available = new Set(toolNames);
  return Object.entries(promptPackEngineTools).filter(([, tool]) => available.has(tool)).map(([id]) => id);
}

/** Build lookup keys from the checked-in engine catalog; no package code is imported or executed. */
export function engineRegistryKeys(library: readonly LibraryEntry[], observedToolNames: readonly string[] = []) {
  const keys = new Set<string>();
  for (const item of library) {
    if (item.kind !== 'engine') continue;
    keys.add(item.path);
    keys.add(item.name);
    if (item.name.startsWith('@mycomind/')) keys.add(item.name.slice('@mycomind/'.length));
  }
  for (const alias of declaredPromptPackEngines(observedToolNames)) keys.add(alias);
  return [...keys];
}

// Role descriptors expose the canonical roster without implying that any specialist has run.
export function describeAgentRoles(roles: readonly { name: string; title: string; description: string }[]): CapabilityDescriptor[] {
  return roles.map(role => ({
    schemaVersion: 1, id: 'agent-role:' + role.name, kind: 'agent-role',
    name: role.title, version: null, source: 'backend/app/agent_team.py', status: 'role_definition',
    description: role.description, dependencies: [], tools: [], activation: 'not_assessed'
  }));
}

// Installed persistent skills are indexed by metadata only; discovery never executes or trusts them.
export function describePersistentSkills(skills: readonly { slug: string; name: string; description: string; source: string; engineIds?: string[]; toolNames?: string[] }[]): CapabilityDescriptor[] {
  return skills.map(skill => ({
    schemaVersion: 1, id: 'skill:persistent:' + skill.slug, kind: 'skill',
    name: skill.name, version: null, source: skill.source, status: 'installed_unreviewed',
    description: skill.description, dependencies: [...(skill.engineIds || [])], tools: [...(skill.toolNames || [])], activation: 'not_assessed'
  }));
}

// Built-in procedures are discovered from the same definitions used by context selection.
export function describeBuiltinSkills(skills: readonly { file: string; keywords: readonly string[] }[]): CapabilityDescriptor[] {
  return skills.map(skill => ({
    schemaVersion: 1, id: 'skill:' + skill.file, kind: 'skill',
    name: skill.file.replace(/\.md$/, '').replace(/-/g, ' '), version: null,
    source: 'backend/app/skills/' + skill.file, status: 'built_in',
    description: 'Task-selected procedure: ' + skill.keywords.join(', '),
    dependencies: [], tools: [], activation: 'not_assessed'
  }));
}

export type McpToolSchemaInput = { name: string; description?: string; inputSchema?: unknown };

/** Describe schemas actually returned by MCP tools/list; external schemas are data, never instructions. */
export function describeMcpTools(serverId: string, serverName: string, tools: readonly McpToolSchemaInput[], runtimeStatus: 'local' | 'connected', observedAt = new Date().toISOString()): CapabilityDescriptor[] {
  return tools.slice(0, 1000).flatMap(tool => {
    if (!/^[a-zA-Z0-9_.:-]{1,128}$/.test(tool.name)) return [];
    let inputSchema: Record<string, unknown> | undefined;
    if (tool.inputSchema && typeof tool.inputSchema === 'object' && !Array.isArray(tool.inputSchema)) {
      try {
        const serialized = JSON.stringify(tool.inputSchema);
        if (serialized && serialized.length <= 24_000) inputSchema = JSON.parse(serialized) as Record<string, unknown>;
      } catch { /* Omit malformed schemas rather than failing discovery. */ }
    }
    const external = runtimeStatus === 'connected';
    return [{
      schemaVersion: 1 as const, id: 'mcp-tool:' + serverId + ':' + tool.name, kind: 'mcp-tool' as const,
      name: tool.name, version: null, source: 'mcp:' + serverId, status: runtimeStatus,
      description: `[${serverName}] ${(tool.description || 'MCP tool with no description supplied.').slice(0, 1800)}`,
      dependencies: [], tools: [], activation: 'not_assessed' as const, serverId,
      ...(inputSchema ? { inputSchema } : {}), runtimeStatus, schemaTrust: external ? 'external-untrusted' as const : 'native' as const,
      observedAt
    }];
  });
}

export function describeVerifiedCapabilityLearnings(learnings: readonly { run_id: string; task: string; summary: string; reusableAssets: string[]; verification_json: string; created_at: string }[]): CapabilityDescriptor[] {
  return learnings.map(item => {
    let checks: string[] = [];
    try {
      const parsed = JSON.parse(item.verification_json) as Array<{ name?: string; status?: string }>;
      checks = parsed.filter(check => check.status === 'passed' && typeof check.name === 'string').map(check => check.name!.slice(0, 160)).slice(0, 40);
    } catch { /* A malformed historical record is not promoted into verified evidence. */ }
    return {
      schemaVersion: 1 as const, id: 'learning:' + item.run_id, kind: 'verified-learning' as const,
      name: item.task.slice(0, 180), version: null, source: 'capability_learnings', status: 'verified',
      description: item.summary, dependencies: [], tools: [], activation: 'not_assessed' as const,
      reusableAssets: item.reusableAssets.slice(0, 20), verificationChecks: checks, verifiedAt: item.created_at
    };
  }).filter(item => item.verificationChecks?.length);
}
