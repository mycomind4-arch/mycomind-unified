import { OrchestrationPort } from "./orchestration.js";

/**
 * Temporal client adapter. Worker workflow code remains separate so this
 * control-plane process never executes unapproved work itself.
 * Source: https://docs.temporal.io/develop/typescript/client
 */
export class TemporalOrchestration extends OrchestrationPort {
  constructor({ client, taskQueue = "studio-agents", workflowType = "studioWorkItem" }) {
    super();
    this.client = client;
    this.taskQueue = taskQueue;
    this.workflowType = workflowType;
  }

  async startWorkItem(workItem) {
    const handle = await this.client.workflow.start(this.workflowType, {
      taskQueue: this.taskQueue,
      workflowId: `studio-work-${workItem.id}`,
      args: [workItem]
    });
    return { runId: handle.workflowId, executionRunId: handle.firstExecutionRunId, status: "queued" };
  }

  async signalApproval(runId, decision) {
    const handle = this.client.workflow.getHandle(runId);
    await handle.signal("approval", decision);
    return { runId, approval: decision, status: decision === "approved" ? "queued" : "cancelled" };
  }

  async queryStatus(runId) {
    return this.client.workflow.getHandle(runId).describe();
  }
}

export async function connectTemporal({ address = process.env.TEMPORAL_ADDRESS, namespace = process.env.TEMPORAL_NAMESPACE } = {}) {
  if (!address) throw new Error("TEMPORAL_ADDRESS is required to connect the Studio Temporal adapter");
  const { Client, Connection } = await import("@temporalio/client");
  const connection = await Connection.connect({ address });
  return new TemporalOrchestration({ client: new Client({ connection, ...(namespace ? { namespace } : {}) }) });
}
