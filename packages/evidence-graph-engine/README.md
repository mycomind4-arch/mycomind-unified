# Evidence Graph Engine

A small, dependency-free TypeScript library for modeling and traversing evidence provenance. It represents relationships such as `Source → Finding → Strategy → Draft` and is domain-neutral for appeals, quote analysis, compliance reviews, research, records requests, and other workflows.

## Capabilities

- Typed evidence nodes and relationship edges
- Add nodes and edges with metadata, confidence, and source labels
- Trace immediate sources and downstream targets
- Traverse back to root sources or forward to leaf outcomes
- Find paths between nodes with a depth limit
- Graph statistics and low-confidence node reporting
- Integrity validation, JSON export, and human-readable summary

## Install and verify

Requires Node.js 20+.

```bash
npm install
npm run check
```

## Example

```ts
import { createGraph, addNode, addEdge, traceToSource } from '@mycomind4/evidence-graph';
const graph = createGraph('appeal-review');
const source = addNode(graph, 'source', 'Agency decision', 'Uploaded decision notice', { factCategory: 'VERIFIED_FACT', confidence: 0.99, source: 'decision.pdf' });
const finding = addNode(graph, 'finding', 'Deadline identified', 'The notice states an appeal deadline', { factCategory: 'EXTRACTED_DATA', confidence: 0.95 });
addEdge(graph, source.id, finding.id, 'supports');
const provenance = traceToSource(graph, finding.id);
```

## Limitations

This is a provenance graph primitive, not an evidence-verification or legal-reasoning system. Confidence values are supplied by the calling application; the engine does not establish truth. Persistence, access control, schema migrations, graph visualization, contradiction resolution, and immutable audit history belong in separate adapters/services.

This extraction preserves the MailMyPDF `packages/evidence-graph` implementation. Its algorithms and edge cases still need deeper review before production use.
