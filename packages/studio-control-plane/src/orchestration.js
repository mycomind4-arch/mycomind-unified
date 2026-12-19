/**
 * A durable-workflow boundary. The adapter is intentionally small so Temporal
 * can be connected later without changing Studio domain models.
 */
export class OrchestrationPort {
  async startWorkItem(_workItem) { throw new Error("Not implemented"); }
  async signalApproval(_runId, _decision) { throw new Error("Not implemented"); }
  async queryStatus(_runId) { throw new Error("Not implemented"); }
}

export class InMemoryOrchestration extends OrchestrationPort {
  constructor() { super(); this.runs = new Map(); }
  async startWorkItem(workItem) {
    const runId = `run_${crypto.randomUUID()}`;
    const run = { runId, workItemId: workItem.id, status: "queued", createdAt: new Date().toISOString() };
    this.runs.set(runId, run);
    return run;
  }
  async signalApproval(runId, decision) {
    const run = this.runs.get(runId);
    if (!run) throw new Error("run not found");
    run.approval = decision;
    run.status = decision === "approved" ? "queued" : "cancelled";
    return run;
  }
  async queryStatus(runId) { return this.runs.get(runId) ?? null; }
}
