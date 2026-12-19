# Studio Control Plane Kernel

This is the reusable, local-first control-plane kernel consolidated from the separate MycoMind Studio prototype.

## Included

- Project/work-item domain models and strict project IDs.
- Safe local/GitHub project registration (GitHub registration does not clone or modify the remote repository).
- Read-only project manifest registry and baseline inventory.
- Research, monitor, builder and maintainer agent catalog.
- Explicit autonomy levels: `observe`, `propose`, `execute-approved`, `execute-low-risk`.
- Approval-aware permission checks; proposal is the default and execution requires the appropriate approval/setting.
- In-memory orchestration port for local development.
- Optional Temporal client adapter and OpenTelemetry adapter, loaded only when explicitly enabled.
- Read-only local registry service for isolated integrations.

## Use in Unified

The package is available as `@mycomind/studio-control-plane`. The current Unified app retains its existing Hono project/run APIs and approval manager; this package is a reusable domain/policy layer, not a second server to launch. Wire its permission checks into a workflow only after matching them to the existing approval and audit model.

## Optional infrastructure

Temporal and OpenTelemetry are optional peer dependencies. No Temporal service, worker, exporter or telemetry endpoint is started by default. Do not create paid infrastructure without an explicit cost review and approval.

The original InsForge migration and MailMyPDF project manifests were deliberately not copied: that SQL is backend-specific and must not be applied to Unified's SQLite database.
