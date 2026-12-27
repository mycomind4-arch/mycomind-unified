# Observability Engine

Structured logs, nested secret redaction, metrics, parent-aware tracing spans, audit events, and bounded health checks behind provider-neutral exporter/sink interfaces.

## Example

```ts
import { StructuredLogger, Tracer, Metrics, AuditLogger, runHealthChecks } from "@mycomind/observability-engine";

const logger = new StructuredLogger(exporter, { service: "my-app" });
await logger.info("request.completed", { requestId });
const span = new Tracer(exporter).startSpan("document.parse", { attributes: { requestId } });
await span.end();
```

Redaction is defense-in-depth, not a guarantee that arbitrary personal data is safe to log. Applications must minimize payloads before calling the logger. Production audit sinks should be append-only, access-controlled and durable; the included in-memory exporter is for tests and local development.

## Optional Langfuse v4 export

`LangfuseOtelExporter` implements OTLP/HTTP trace export for Langfuse v4. It sends completed spans to `/api/public/otel/v1/traces` with the required v4 ingestion header. It deliberately exports only an allowlist of scalar operational metadata (provider, model, task class, run ID, duration and counts). Logs, prompts, user messages, document contents, screenshots, arbitrary span events and unapproved attributes remain local.

Remote endpoints must use HTTPS. HTTP is accepted only for loopback self-hosted instances. The exporter does not retry or queue failed exports; the local SQLite run record remains authoritative.
