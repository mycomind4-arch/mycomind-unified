import test from "node:test";
import assert from "node:assert/strict";
import { LangfuseOtelExporter, spanToLangfuseOtel } from "../dist/index.js";

const sample = {
  name: "agent.run",
  traceId: "run-123",
  spanId: "span-123",
  startedAt: "2026-12-26T12:00:00.000Z",
  endedAt: "2026-12-26T12:00:01.250Z",
  durationMs: 1250,
  status: "ok",
  attributes: {
    provider: "codex",
    model: "gpt-6-luna",
    taskClass: "implementation",
    prompt: "must not leave the machine",
    apiToken: "must not leave the machine",
    runId: "run-123"
  },
  events: [{ name: "tool.started", timestamp: "2026-12-26T12:00:00.500Z", attributes: { content: "private" } }]
};

test("maps spans to Langfuse v4 OTLP with stable compliant IDs and metadata allowlist", () => {
  const mapped = spanToLangfuseOtel(sample);
  assert.match(mapped.traceId, /^[a-f0-9]{32}$/);
  assert.match(mapped.spanId, /^[a-f0-9]{16}$/);
  assert.equal(mapped.startTimeUnixNano, "1798286400000000000");
  assert.equal(mapped.endTimeUnixNano, "1798286401250000000");
  assert.deepEqual(mapped.attributes.map(item => item.key), [
    "langfuse.observation.type",
    "langfuse.observation.metadata.provider",
    "langfuse.observation.metadata.model",
    "langfuse.observation.metadata.taskClass",
    "langfuse.observation.metadata.runId"
  ]);
});

test("exports metadata-only OTLP/HTTP with Langfuse v4 headers", async () => {
  let request;
  const exporter = new LangfuseOtelExporter({
    baseUrl: "https://us.cloud.langfuse.com",
    publicKey: "pk-test",
    secretKey: "sk-test",
    fetcher: async (url, init) => {
      request = { url: String(url), init };
      return new Response(null, { status: 200 });
    }
  });
  await exporter.exportSpan(sample);
  assert.equal(request.url, "https://us.cloud.langfuse.com/api/public/otel/v1/traces");
  assert.equal(request.init.headers.Authorization, "Bearer sk-test");
  assert.equal(request.init.headers["langfuse-project-id"], "pk-test");
  assert.equal(request.init.headers["x-langfuse-ingestion-version"], "4");
  const body = JSON.parse(request.init.body);
  const attrs = body.resourceSpans[0].scopeSpans[0].spans[0].attributes;
  assert.equal(attrs.some(item => item.key.includes("prompt") || item.key.includes("apiToken")), false);
  assert.equal(JSON.stringify(body).includes("must not leave the machine"), false);
  assert.equal(JSON.stringify(body).includes("private"), false);
});

test("rejects non-TLS remote Langfuse endpoints", () => {
  assert.throws(() => new LangfuseOtelExporter({ baseUrl: "http://example.com", publicKey: "pk", secretKey: "sk" }), /HTTPS/);
  assert.throws(() => new LangfuseOtelExporter({ baseUrl: "https://example.com/tenant", publicKey: "pk", secretKey: "sk" }), /credentials, query parameters or fragments/);
  assert.doesNotThrow(() => new LangfuseOtelExporter({ baseUrl: "http://127.0.0.1:3000", publicKey: "pk", secretKey: "sk" }));
});
