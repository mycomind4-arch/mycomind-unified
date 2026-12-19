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
