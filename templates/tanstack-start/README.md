# MyComind TanStack Starter

A provider-neutral React 19 + TanStack Start foundation for building MyComind applications. It brings the reusable UI, PDF, foundation, document, workflow, and legal evidence packages into one tested starter.

## Included

- TanStack Start and file-based TanStack Router
- TanStack Query with a fresh QueryClient per router/request
- React 19, strict TypeScript, Vite, generic app metadata, error and not-found routes
- MyComind UI Components and browser-first PDF Engine
- Five Platform Foundations packages: backend, forms, search/knowledge, notifications, observability
- Document Platform packages: core primitives, document lifecycle/security, document intelligence, identity/capacity, jurisdiction rule registry, packet builder, and intelligence graph
- Workflow Engine with notice-response and appeal domain-pack definitions
- Legal Evidence Components for exhibits, source citations, provenance, timelines, claim/evidence matrices, annotations, comparisons, and audit trails
- Foundation Lab at `/foundations`
- Legal Evidence Workbench at `/legal-workbench`
- PDF tools at `/pdf`
- Playwright end-to-end tests and GitHub Actions verification

## Quick start

Requirements: Node.js 22+, npm 10+.

```sh
npm ci
npm run dev
```

Open http://localhost:3000.

## Routes

- `/` — starter home and package navigation
- `/foundations` — integration smoke test across the five reusable foundation engines
- `/legal-workbench` — document validation, source provenance, evidence graph evaluation, CP2000 and SSDI/SSI reconsideration workflow manifests, legal evidence UI, identity normalization, jurisdiction registry, and packet-builder example
- `/pdf` — browser-local PDF tools

## Verification

```sh
npm run verify
```

The verification script builds client and SSR bundles, runs TypeScript, then runs Playwright against the production preview server.

## Package sources of truth

- UI Components: `packages/mycomind-ui-components`
- PDF Engine: `packages/pdf-engine`
- Platform Foundations: `packages/backend-foundation`, `packages/forms-engine`, `packages/search-knowledge-engine`, `packages/notification-engine`, `packages/observability-engine`
- Document Platform: `engines/document-platform/packages/*` (private; pending ownership/licensing review)
- Workflow Engine: `packages/workflow-engine`
- Legal Evidence Components: `packages/legal-evidence-components`
- Python Legal Intelligence Library: `engines/legal-intelligence-library`

The TypeScript packages are vendored as local npm tarballs under `vendor/`, with package manifests adjusted to remove pnpm-only `workspace:*` references and to point at compiled declaration/runtime files. Clean installs and CI do not depend on developer-specific filesystem paths or private external registries. Update the source package first, run its tests/typecheck/build, refresh its staged tarball and lockfile together. See `vendor/README.md`.

## Legal workbench boundaries

The workbench uses fictional data only. It exercises actual TypeScript package APIs, including document validation/sanitization, source provenance, deterministic evidence evaluation, identity normalization, workflow manifest validation, and legal evidence components.

The Python Legal Intelligence Library remains independently maintained. Its source registry, citation parser, authority resolver, treatment research, statutory resolver, deadline calculator, disability evaluation, and jurisdiction packs do not yet expose one unified HTTP API. The React starter therefore catalogs this companion layer but does not claim to invoke those Python engines. A separately tested local API/service boundary is the next integration step.

The jurisdiction registry in the demo is empty. No legal rule packs, filing deadlines, holiday calendars, or case-specific legal conclusions are loaded. The CP2000 manifest is a workflow definition, not a verified executable legal service. Evidence evaluation measures evidence direction/quality, not truth. Human review is required for consequential legal work.

## Deliberately excluded

The starter does not require Lovable, Cloudflare, Supabase, Stripe, Lob, or a paid AI provider. Authentication, production database/storage, OCR/AI providers, external legal APIs, deployment, and production telemetry remain optional adapters.

## Architecture rules

1. Keep the QueryClient request-scoped; never move it to a module-global singleton in SSR.
2. Keep deployment and backend integrations behind adapters.
3. Never expose secrets in client-visible environment variables.
4. Generated route tree files are owned by TanStack Router; never edit them manually.
5. Update vendored packages from source-of-truth folders; do not hand-edit compiled tarball files.
6. Keep business rules out of generic UI and app bootstrap code.
7. Keep extracted document content untrusted; sanitize/mark it before AI use.
8. Preserve source provenance, effective dates, and verification state for legal content.
9. Never infer a legal deadline from arithmetic alone; require an explicit, source-verified rule and calendar.
10. Replace in-memory adapters with durable, tenant-safe implementations before production use.

## Production gaps

This is a verified reusable starter, not a complete no-code builder or production legal platform. Production deployment still requires real identity/password/token adapters, durable database and idempotency stores, production search/vector infrastructure, durable notification queues and channel providers, access-controlled audit/telemetry exporters, secure document storage and malware scanning, real provider credentials, a unified API for the Python legal engines, source-verified jurisdiction rule packs, and acceptance testing against representative documents.
