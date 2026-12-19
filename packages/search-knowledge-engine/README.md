# Search & Knowledge Engine

Tenant-isolated lexical search, source provenance, metadata filtering, snippets, a vector-provider contract and reciprocal-rank hybrid retrieval.

## Example

```ts
import { InMemorySearchIndex, hybridSearch } from "@mycomind/search-knowledge-engine";

const index = new InMemorySearchIndex();
await index.upsert(document);
const hits = await hybridSearch({ lexical: index, vector, query: { tenantId, text, limit: 10 } });
```

Every document must include a source ID. The hybrid vector adapter returns complete `SearchHit` records so vector-only results retain their source metadata. The engine filters results to the requested tenant and applies metadata filters to both result sets.

The included index is a deterministic development/test adapter, not a persistent or scalable search service. Inject a database/full-text index and vector store for production. Retrieval is not fact verification; consumers must preserve source citations and review source authority.
