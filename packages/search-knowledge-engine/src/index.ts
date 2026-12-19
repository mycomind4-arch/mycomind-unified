/** Tenant-isolated lexical search with source provenance and pluggable vector retrieval. */
export interface SearchSource { readonly id: string; readonly uri?: string; readonly title?: string; readonly authority?: string }
export interface SearchDocument {
  readonly id: string; readonly tenantId: string; readonly title: string; readonly text: string;
  readonly source: SearchSource; readonly metadata?: Readonly<Record<string, string | number | boolean>>;
  readonly updatedAt: string;
}
export interface SearchQuery { readonly tenantId: string; readonly text: string; readonly limit?: number; readonly filters?: Readonly<Record<string, string | number | boolean>> }
export interface SearchHit { readonly document: SearchDocument; readonly score: number; readonly matchedTerms: readonly string[]; readonly snippet: string }
export interface SearchIndex { upsert(document: SearchDocument): Promise<void>; get(tenantId: string, id: string): Promise<SearchDocument | null>; remove(tenantId: string, id: string): Promise<void>; search(query: SearchQuery): Promise<readonly SearchHit[]> }
export interface VectorSearchProvider { search(input: { tenantId: string; query: string; limit: number }): Promise<readonly SearchHit[]> }
function tokenize(text: string): string[] { return Array.from(text.toLocaleLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []); }
function snippet(text: string, terms: readonly string[]): string {
  const lower = text.toLocaleLowerCase();
  let at = -1;
  for (const term of terms) { at = lower.indexOf(term); if (at >= 0) break; }
  if (at < 0) return text.slice(0, 220);
  return text.slice(Math.max(0, at - 90), Math.min(text.length, at + 150)).trim();
}
export class InMemorySearchIndex implements SearchIndex {
  private readonly documents = new Map<string, SearchDocument>();
  async upsert(document: SearchDocument): Promise<void> {
    if (!document.id || !document.tenantId || !document.source.id) throw new Error("Search documents require id, tenantId and source.id");
    this.documents.set(document.tenantId + ":" + document.id, document);
  }
  async get(tenantId: string, id: string): Promise<SearchDocument | null> { return this.documents.get(tenantId + ":" + id) ?? null; }
  async remove(tenantId: string, id: string): Promise<void> { this.documents.delete(tenantId + ":" + id); }
  async search(query: SearchQuery): Promise<readonly SearchHit[]> {
    if (query.limit !== undefined && (!Number.isInteger(query.limit) || query.limit < 1)) throw new Error("Search limit must be a positive integer");
    if (!query.tenantId.trim() || !query.text.trim()) return [];
    const terms = [...new Set(tokenize(query.text))];
    const hits: SearchHit[] = [];
    for (const document of this.documents.values()) {
      if (document.tenantId !== query.tenantId) continue;
      if (query.filters && Object.entries(query.filters).some(([k, v]) => document.metadata?.[k] !== v)) continue;
      const titleTokens = tokenize(document.title), bodyTokens = tokenize(document.text);
      const matched = terms.filter(term => titleTokens.includes(term) || bodyTokens.includes(term));
      if (!matched.length) continue;
      const titleScore = matched.filter(term => titleTokens.includes(term)).length * 3;
      const bodyScore = matched.reduce((sum, term) => sum + bodyTokens.filter(t => t === term).length, 0);
      const coverage = matched.length / Math.max(terms.length, 1);
      const score = titleScore + bodyScore + coverage;
      hits.push({ document, score, matchedTerms: matched, snippet: snippet(document.text, matched) });
    }
    return hits.sort((a, b) => b.score - a.score || a.document.id.localeCompare(b.document.id)).slice(0, Math.max(1, query.limit ?? 10));
  }
}
export function reciprocalRankFusion(rankings: readonly (readonly { documentId: string; score: number }[])[], k = 60): readonly { documentId: string; score: number }[] {
  if (!Number.isFinite(k) || k < 0) throw new Error("RRF k must be a non-negative finite number");
  const scores = new Map<string, number>();
  for (const ranking of rankings) ranking.forEach((item, index) => scores.set(item.documentId, (scores.get(item.documentId) ?? 0) + 1 / (k + index + 1)));
  return [...scores].map(([documentId, score]) => ({ documentId, score })).sort((a, b) => b.score - a.score || a.documentId.localeCompare(b.documentId));
}
export async function hybridSearch(input: { lexical: SearchIndex; vector?: VectorSearchProvider; query: SearchQuery }): Promise<readonly SearchHit[]> {
  if (input.query.limit !== undefined && (!Number.isInteger(input.query.limit) || input.query.limit < 1)) throw new Error("Search limit must be a positive integer");
  const lexicalHits = await input.lexical.search(input.query);
  if (!input.vector) return lexicalHits;
  const vectorHits = await input.vector.search({ tenantId: input.query.tenantId, query: input.query.text, limit: input.query.limit ?? 10 });
  const candidates = new Map<string, SearchHit>();
  for (const hit of [...lexicalHits, ...vectorHits]) {
    if (hit.document.tenantId !== input.query.tenantId) continue;
    if (input.query.filters && Object.entries(input.query.filters).some(([key, value]) => hit.document.metadata?.[key] !== value)) continue;
    candidates.set(hit.document.id, hit);
  }
  const fused = reciprocalRankFusion([
    lexicalHits.map(hit => ({ documentId: hit.document.id, score: hit.score })),
    vectorHits.map(hit => ({ documentId: hit.document.id, score: hit.score }))
  ]);
  return fused.map(item => { const hit = candidates.get(item.documentId); return hit ? { ...hit, score: item.score } : undefined; }).filter((hit): hit is SearchHit => Boolean(hit)).slice(0, input.query.limit ?? 10);
}
