# Workflow Engine

Reusable workflow definitions and execution infrastructure extracted from MailMyPDF.

## Included capabilities

- Workflow manifests, fields, conditions and validation
- Capability registry, contracts, runtime execution and certification
- Pipeline and adapter registries
- Durable manifest runner and execution reliability primitives
- Workflow observability and protocol contracts
- Connector readiness, operation tracking, reconciliation and binding health
- Draft placeholders, validation, basis and versioning
- Approval and artifact-attestation primitives
- Domain-pack contracts and example domain packs (appeals, notices, records requests and immigration)

## Package boundary

The engine does not own application routes, authentication, billing, email/mailing delivery, product UI or external provider credentials. Consumers supply adapters, persistence and policy. The included domain packs are examples and should be selected explicitly by each application; they are not automatically applied to unrelated products.

The app-specific page-materialization module is intentionally excluded because it imports MailMyPDF's UI and SEO packages. It remains in the original application.

## Development

Requires Node.js 20+.

    npm install
    npm test
    npm run typecheck
    npm run build

This extracted copy is marked private pending explicit source ownership and licensing review. The original MailMyPDF package is unchanged.
