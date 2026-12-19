# Fair Process — Public Engine Reuse Review

Date: 2026-12-05

## Existing capabilities confirmed in the actual project
- frontend/web/src/lib/policy/: a purpose-built, citation-anchored procedural
  policy evaluator with jurisdictional packs and neutral legal-safe statuses.
- frontend/web/src/lib/graph/: an existing evidence graph implementation.
- frontend/web/package.json: React Flow 11 (reactflow) and vis-timeline
  are already dependencies.
- The working tree already had user changes before this review. It was not
  modified during the assessment.

## Promotion decision

| Candidate | Decision | Reason |
|---|---|---|
| Veritio TypeScript SDK | Extracted to Veritio Evidence Engine/ | Adds hash-chained audit history and offline integrity verification beyond the existing graph primitive |
| GoRules ZEN | Keep upstream checkout only | Generic rules engine; do not replace Fair Process's citation-first legal policy evaluator |
| React Flow / xyflow | Reuse existing dependency | Fair Process already uses React Flow 11; evaluate migration to current @xyflow/react separately |
| React Chrono | Do not add | vis-timeline is already installed; adding a second timeline framework would duplicate UI capability |
| Turf.js | Defer | Existing God's Eye View GeoJSON Geometry Engine already covers baseline spatial operations; benchmark a concrete parcel-analysis gap before adding Turf |
| GeoLibre | Do not import whole application | Too broad and brings a separate geospatial stack; selectively evaluate algorithms only when a demonstrated gap exists |

## Veritio integration opportunity
Use Veritio for append-only case audit events and integrity proofs, while retaining
the existing Evidence Graph Engine for domain relationships and the current
policy engine for procedural evaluation.

Potential audit events include document received, source metadata captured,
record linked to event, human review completed, report generated, and export
created. Store hashes and stable identifiers, not raw sensitive document text.

## Required before production integration
1. Design a durable D1-backed AuditStore with atomic tenant-scoped appends.
2. Verify node:crypto and the complete bundle in the actual Cloudflare Workers
   runtime/configuration.
3. Add migration, retention, and recovery tests.
4. Define which actions are audited and how corrections/superseding records work.
5. Keep source authenticity distinct from chain integrity.
6. Add the adapter to Fair Process on a new branch after reviewing its current
   dirty working tree; do not overwrite uncommitted user changes.

## Source references
- https://github.com/getveritio/veritio
- https://github.com/gorules/zen
- https://github.com/xyflow/xyflow
- https://github.com/prabhuignoto/react-chrono
- https://github.com/Turfjs/turf
- https://github.com/opengeos/GeoLibre
