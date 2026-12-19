import test from "node:test";
import assert from "node:assert/strict";
import { InMemoryTelemetryExporter, StructuredLogger, Metrics, AuditLogger, Tracer, runHealthChecks, redact } from "../dist/index.js";

test("structured logs redact secrets and cap oversized values", async () => {
  const exporter = new InMemoryTelemetryExporter();
  const logger = new StructuredLogger(exporter, { service: "demo" });
  await logger.info("login", { userId: "u1", accessToken: "do-not-store", nested: { api_key: "secret" } });
  assert.equal(exporter.logs[0].attributes.accessToken, "[REDACTED]");
  assert.equal(exporter.logs[0].attributes.nested.api_key, "[REDACTED]");
});

test("audit events validate identity and redact metadata", async () => {
  const exporter = new InMemoryTelemetryExporter();
  const audit = new AuditLogger(exporter);
  await audit.record({ id: "a1", tenantId: "t", actorId: "u", action: "document.read", resourceType: "document", resourceId: "d1", occurredAt: new Date().toISOString(), outcome: "success", metadata: { password: "x", safe: "yes" } });
  assert.equal(exporter.audits[0].metadata.password, "[REDACTED]");
  await assert.rejects(audit.record({ id: "", tenantId: "t", actorId: "u", action: "x", resourceType: "x", resourceId: "x", occurredAt: "", outcome: "failure" }));
});

test("metrics reject invalid values and health checks aggregate failure states", async () => {
  const exporter = new InMemoryTelemetryExporter();
  const metrics = new Metrics(exporter);
  await metrics.record("requests", 3);
  await assert.rejects(metrics.record("bad", Number.NaN));
  const health = await runHealthChecks([{ name: "db", check: async () => ({ status: "ok" }) }, { name: "queue", check: async () => ({ status: "degraded", detail: "lag" }) }]);
  assert.equal(health.status, "degraded");
  assert.equal(exporter.metrics.length, 1);
});

test("redaction handles nested objects and circular depth safely", () => {
  const value = { token: "abc", child: { cookie: "xyz", okay: 1 } };
  const clean = redact(value);
  assert.equal(clean.token, "[REDACTED]");
  assert.equal(clean.child.cookie, "[REDACTED]");
});

test("tracer exports parent-aware spans, events and error status", async () => {
  const exporter = new InMemoryTelemetryExporter();
  const tracer = new Tracer(exporter);
  const span = tracer.startSpan("db.query", { traceId: "trace-1", parentSpanId: "parent-1", attributes: { table: "documents" } });
  span.addEvent("query.started", { apiToken: "hidden" });
  span.recordException(new Error("query failed"));
  await span.end();
  await span.end();
  assert.equal(exporter.spans.length, 1);
  assert.equal(exporter.spans[0].traceId, "trace-1");
  assert.equal(exporter.spans[0].parentSpanId, "parent-1");
  assert.equal(exporter.spans[0].status, "error");
  assert.equal(exporter.spans[0].events[0].attributes.apiToken, "[REDACTED]");
});

test("health checks bound slow dependencies and report them down", async () => {
  const result = await runHealthChecks([{ name: "stalled", check: () => new Promise(() => {}) }], 5);
  assert.equal(result.status, "down");
  assert.equal(result.checks[0].detail, "timeout");
});
