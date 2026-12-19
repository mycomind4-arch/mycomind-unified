import test from "node:test";
import assert from "node:assert/strict";
import { TemporalOrchestration } from "../src/temporal-orchestration.js";
import { createTelemetry } from "../src/telemetry.js";

test("Temporal adapter starts a named workflow and returns its durable id", async () => {
  let started;
  const client = { workflow: { start: async (...args) => {
    started = args;
    return { workflowId: "studio-work-work-123", firstExecutionRunId: "temporal-run-1" };
  } } };
  const adapter = new TemporalOrchestration({ client, taskQueue: "studio-agents", workflowType: "studioWorkItem" });

  const run = await adapter.startWorkItem({ id: "work-123", projectId: "example", kind: "research" });

  assert.equal(run.runId, "studio-work-work-123");
  assert.equal(run.executionRunId, "temporal-run-1");
  assert.equal(started[0], "studioWorkItem");
  assert.deepEqual(started[1], { taskQueue: "studio-agents", workflowId: "studio-work-work-123", args: [{ id: "work-123", projectId: "example", kind: "research" }] });
});

test("telemetry records a completed Studio operation without requiring an exporter", async () => {
  const events = [];
  const telemetry = createTelemetry({ tracer: { startActiveSpan: async (name, callback) => callback({ setAttribute: (key, value) => events.push([key, value]), setStatus: () => {}, end: () => events.push(["end", name]) }) } });

  const result = await telemetry.trace("studio.project.import", { "studio.project.id": "example" }, async () => "ok");

  assert.equal(result, "ok");
  assert.deepEqual(events, [["studio.project.id", "example"], ["end", "studio.project.import"]]);
});
