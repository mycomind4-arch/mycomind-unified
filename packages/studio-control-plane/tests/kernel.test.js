import test from "node:test";
import assert from "node:assert/strict";
import { authorize } from "../src/permissions.js";
import { InMemoryOrchestration } from "../src/orchestration.js";

test("proposal autonomy cannot execute unapproved work", () => {
  assert.equal(authorize({ autonomyLevel: "propose", action: "work.propose" }), true);
  assert.equal(authorize({ autonomyLevel: "propose", action: "work.execute-approved", approved: false }), false);
  assert.equal(authorize({ autonomyLevel: "execute-approved", action: "work.execute-approved", approved: true }), true);
});

test("orchestration boundary tracks approval without performing work", async () => {
  const orchestration = new InMemoryOrchestration();
  const run = await orchestration.startWorkItem({ id: "work_123" });
  const approved = await orchestration.signalApproval(run.runId, "approved");
  assert.equal(approved.status, "queued");
  assert.equal((await orchestration.queryStatus(run.runId)).workItemId, "work_123");
});
