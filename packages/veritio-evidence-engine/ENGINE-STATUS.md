# Veritio Evidence Engine — Status

**Status:** Extracted; Node.js build and focused smoke tests pass  
**Version:** 0.1.0 local package  
**Upstream:** https://github.com/getveritio/veritio  
**License:** Apache-2.0; see LICENSE and UPSTREAM-SOURCE.md

## Included
- Canonical JSON serialization and SHA-256 audit-event hashing
- Tenant-scoped append-only audit record model
- Hash-chain verification for audit records and evidence edges
- Evidence graph edge records and evidence commits
- Provenance recorder with host-injected event/edge sinks
- Retention checkpoint and disposition primitives
- Portable export-bundle creation and verification helpers
- Risk metadata and audit templates

## Verification performed
- TypeScript compilation: pass
- Local Node.js smoke tests: 3/3 pass
- npm dependency audit at install: 0 vulnerabilities reported for the package's two development dependencies

## Not yet verified
- Upstream full cross-language conformance suite (uses Bun, Python and Go)
- Cloudflare Workers deployment compatibility
- Durable D1 adapter, transaction/concurrency behavior, or migrations
- Detached signature workflows against production trust material
- Large-volume performance and retention compaction under real storage

## Integration boundary
The library's MemoryAuditStore is for tests and examples only. Fair Process must
supply durable storage and atomic append semantics. The upstream SDK imports
node:crypto; test it with the project's actual Cloudflare compatibility settings
before deployment. The engine supplements the existing Evidence Graph Engine;
it does not replace it and does not establish that source documents are genuine.
