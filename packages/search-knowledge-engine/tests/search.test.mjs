import test from "node:test";
import assert from "node:assert/strict";
import { InMemorySearchIndex, reciprocalRankFusion, hybridSearch } from "../dist/index.js";

test("lexical search ranks relevant results and never leaks across tenants", async () => {
  const index = new InMemorySearchIndex();
  await index.upsert({ id: "1", tenantId: "a", title: "California housing appeal", text: "How to prepare a housing appeal with supporting records.", source: { id: "s1", title: "Guide" }, updatedAt: "2026-01-01" });
  await index.upsert({ id: "2", tenantId: "a", title: "General gardening", text: "Soil and watering notes.", source: { id: "s2" }, updatedAt: "2026-01-01" });
  await index.upsert({ id: "1", tenantId: "b", title: "California housing appeal", text: "Private tenant record.", source: { id: "s3" }, updatedAt: "2026-01-01" });
  const hits = await index.search({ tenantId: "a", text: "housing appeal", limit: 5 });
  assert.equal(hits.length, 1);
  assert.equal(hits[0].document.id, "1");
  assert.equal(hits[0].document.source.id, "s1");
  assert.ok(hits[0].snippet.includes("housing"));
});

test("search filters metadata and supports reciprocal rank fusion", async () => {
  const index = new InMemorySearchIndex();
  await index.upsert({ id: "x", tenantId: "t", title: "Permit notice", text: "Permit application.", source: { id: "src" }, metadata: { state: "CA" }, updatedAt: "2026-01-01" });
  assert.equal((await index.search({ tenantId: "t", text: "permit", filters: { state: "NY" } })).length, 0);
  const fused = reciprocalRankFusion([[{ documentId: "x", score: 4 }, { documentId: "y", score: 2 }], [{ documentId: "y", score: 5 }, { documentId: "x", score: 1 }]]);
  assert.equal(fused[0].documentId, "x");
});

test("hybrid search merges semantic-only candidates and enforces tenant boundaries", async () => {
  const index = new InMemorySearchIndex();
  await index.upsert({ id: "lex", tenantId: "t", title: "Keyword match", text: "permit records", source: { id: "s1" }, updatedAt: "2026-01-01" });
  await index.upsert({ id: "semantic", tenantId: "t", title: "Meaning match", text: "application authorization", source: { id: "s2" }, updatedAt: "2026-01-01" });
  const vector = { search: async () => [
    { document: { id: "semantic", tenantId: "t", title: "Meaning match", text: "application authorization", source: { id: "s2" }, updatedAt: "2026-01-01" }, score: 0.99, matchedTerms: [], snippet: "application authorization" },
    { document: { id: "secret", tenantId: "other", title: "Secret", text: "permit", source: { id: "s3" }, updatedAt: "2026-01-01" }, score: 1, matchedTerms: [], snippet: "permit" }
  ] };
  const hits = await hybridSearch({ lexical: index, vector, query: { tenantId: "t", text: "permit" } });
  assert.deepEqual(hits.map(h => h.document.id), ["lex", "semantic"]);
});

test("hybrid search gracefully uses lexical results without vector provider", async () => {
  const index = new InMemorySearchIndex();
  await index.upsert({ id: "x", tenantId: "t", title: "Evidence index", text: "Evidence source records.", source: { id: "s" }, updatedAt: "2026-01-01" });
  assert.equal((await hybridSearch({ lexical: index, query: { tenantId: "t", text: "evidence" } })).length, 1);
});

test("search rejects invalid limits rather than returning surprising slices", async () => {
  const index = new InMemorySearchIndex();
  await assert.rejects(index.search({ tenantId: "t", text: "x", limit: 0 }), /positive integer/);
  assert.throws(() => reciprocalRankFusion([], -1), /non-negative/);
});
