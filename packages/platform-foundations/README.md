# MyComind Platform Foundations

Five individually installable, provider-neutral engines for building future MyComind applications. This workspace is private and local-first. It has no runtime dependencies and does not require paid services.

## Packages

| Package | Import name | Responsibility |
|---|---|---|
| Backend Foundation | `@mycomind/backend-foundation` | Request context, authentication/authorization ports, tenant-scoped repositories, transaction and idempotency contracts |
| Universal Forms | `@mycomind/forms-engine` | Schema-driven validation, conditional visibility, normalized values, draft persistence and optimistic concurrency |
| Search & Knowledge | `@mycomind/search-knowledge-engine` | Tenant-scoped lexical search, provenance, metadata filters, vector adapter contract and reciprocal-rank hybrid retrieval |
| Notifications | `@mycomind/notification-engine` | Channel adapters, preferences, idempotent delivery, scheduled delivery contracts and retry-aware outcomes |
| Observability | `@mycomind/observability-engine` | Structured logging, redaction, metrics, audit events and bounded health checks |

## Verify everything

Requires Node.js 20+ and TypeScript 5.8+ for development.

```sh
npm run typecheck
npm test
npm run verify
```

Each package can also be checked independently:

```sh
npm --workspace @mycomind/backend-foundation test
npm --workspace @mycomind/forms-engine test
npm --workspace @mycomind/search-knowledge-engine test
npm --workspace @mycomind/notification-engine test
npm --workspace @mycomind/observability-engine test
```

## Integration rules

1. Applications own their routes, UI, product-specific rules and user experience.
2. Engines expose provider ports; applications inject their database, authentication, email, scheduler, vector database and telemetry providers.
3. Every tenant-owned read and write must be scoped by an authenticated tenant identity on the server.
4. Keep credentials out of engine packages and source control.
5. Persistent production adapters must provide atomic concurrency semantics where the contract requires idempotency or optimistic locking.
6. Never treat an in-memory adapter as durable storage or a production multi-instance lock.
7. Search results retain source identity; downstream applications must display and preserve provenance.
8. Audit storage should be append-only and access-controlled in production.
9. Notifications require consent/preference checks and provider delivery receipts where applicable.
10. Forms validation is server-side authoritative; browser validation is only a convenience.

## Existing library reuse

These packages complement rather than replace existing assets:

- `Document Platform/packages/core` already contains shared identifiers, result/error primitives, configuration and logging helpers.
- `Document Platform/packages/identity-capacity` provides domain identity and authority resolution.
- `Document Platform/packages/agent-runtime` provides durable agent execution, scheduling, memory, telemetry and action controls.
- `Workflow Engine` provides workflow manifests, field contracts, validation, execution and certification.
- `Document Platform/packages/documents` and `packages/document-intelligence` remain the document/provenance and extraction foundations.

Do not fork or duplicate those packages when an existing contract already fits. A later integration pass should align types and adapters without creating circular dependencies.

## Maturity and limitations

All five packages have compiling TypeScript implementations and focused tests. Current in-memory stores are development/test adapters only. This workspace does **not** ship a production database, identity provider, email/SMS vendor, vector database, scheduler, log collector or deployment runtime. Those remain injected integrations.

The packages are private pending repository ownership and licensing review. No credentials or provider secrets belong here.
