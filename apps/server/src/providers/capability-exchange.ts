import type { PromptPackRecord } from '../../../../packages/prompt-pack-engine/src/index';

export type LibraryEntry = {
  name: string; path: string; kind?: string; version?: string; description?: string;
  category?: string; license_status?: string; stage_allowed?: boolean;
};
export type CapabilityDescriptor = {
  schemaVersion: 1; id: string; kind: 'library' | 'prompt-pack'; name: string;
  version: string | null; source: string; status: string; description: string;
  dependencies: string[]; tools: string[]; activation: 'not_assessed' | 'blocked';
};
export function describeCapabilities(library: readonly LibraryEntry[], packs: readonly PromptPackRecord[]): CapabilityDescriptor[] {
  return [
    ...library.map(item => ({
      schemaVersion: 1 as const, id: 'library:' + item.path, kind: 'library' as const,
      name: item.name, version: item.version || null, source: item.path,
      status: item.license_status || 'unknown', description: item.description || '',
      dependencies: [], tools: [], activation: 'not_assessed' as const
    })),
    ...packs.map(pack => ({
      schemaVersion: 1 as const, id: 'prompt-pack:' + pack.id, kind: 'prompt-pack' as const,
      name: pack.name, version: null, source: 'prompt-packs/catalog.json',
      status: pack.status, description: pack.description,
      dependencies: [...(pack.engineIds || [])], tools: [...(pack.toolNames || [])],
      activation: (pack.status === 'pointer_only' || pack.status === 'review_required' ? 'blocked' : 'not_assessed') as 'blocked' | 'not_assessed'
    }))
  ];
}
export function searchCapabilities(items: readonly CapabilityDescriptor[], query: string, limit = 30) {
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const matches = items.filter(item => {
    const haystack = [item.id, item.name, item.kind, item.description, item.status, ...item.dependencies, ...item.tools].join(' ').toLowerCase();
    return terms.every(term => haystack.includes(term));
  });
  return { count: matches.length, items: matches.slice(0, Math.max(1, Math.min(100, Math.floor(limit) || 30))) };
}

// Resolution is metadata-only: a matching reference is not proof of runtime availability.
export function resolveCapabilityReferences(
  capability: CapabilityDescriptor,
  known: { engines: readonly string[]; tools: readonly string[] }
) {
  const engines = new Set(known.engines);
  const tools = new Set(known.tools);
  const dependencies = capability.dependencies.map(id => ({ id, declared: engines.has(id) }));
  const toolReferences = capability.tools.map(id => ({ id, declared: tools.has(id) }));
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
