import test from "node:test";
import assert from "node:assert/strict";
import { MemoryAuditStore, createAuditRecorder, verifyAuditRecords } from "../dist/index.js";

const scope = { tenantId: "case-001", environment: "test" };
const event = (id, action) => ({
  id,
  actor: { type: "user", id: "reviewer-1" },
  action,
  target: { type: "document", id: "notice-001" },
  scope,
  metadata: { sourceHash: "sha256:abc123" },
});

test("appends tenant-scoped records and verifies an intact chain", async () => {
  const store = new MemoryAuditStore();
  const recorder = createAuditRecorder({ store });
  await recorder.record(event("evt-1", "case.document.uploaded"));
  await recorder.record(event("evt-2", "case.document.reviewed"));
  const records = await store.list(scope);
  assert.equal(records.length, 2);
  assert.equal(records[0].sequence, 1);
  assert.equal(records[1].sequence, 2);
  assert.deepEqual(verifyAuditRecords(records), { ok: true });
});

test("detects modified event metadata", async () => {
  const store = new MemoryAuditStore();
  const recorder = createAuditRecorder({ store });
  await recorder.record(event("evt-1", "case.document.uploaded"));
  const records = await store.list(scope);
  const tampered = records.map((record) => ({
    ...record,
    event: { ...record.event, metadata: { sourceHash: "sha256:changed" } },
  }));
  assert.deepEqual(verifyAuditRecords(tampered), { ok: false, index: 0, reason: "hash_mismatch" });
});

test("isolates records by tenant", async () => {
  const store = new MemoryAuditStore();
  const recorder = createAuditRecorder({ store });
  await recorder.record(event("evt-1", "case.document.uploaded"));
  assert.equal((await store.list({ tenantId: "another-case" })).length, 0);
});
