import { evaluateWorkflowStepCondition } from "./workflow-conditions.js";
function executionKey(stepId, capability) {
    return `${stepId}:${capability}`;
}
function passedResumeExecutions(workflow, resume) {
    const validStepCapabilities = new Set(workflow.plan.steps.flatMap(({ step, capabilities }) => capabilities.map((capability) => executionKey(step.id, capability))));
    const reusable = new Map();
    for (const execution of resume ?? []) {
        const key = executionKey(execution.stepId, execution.capability);
        if (!validStepCapabilities.has(key)) {
            throw new Error(`Resume state contains capability outside workflow plan: ${key}`);
        }
        if (execution.result.capability === execution.capability &&
            execution.result.status === "passed") {
            reusable.set(key, { ...execution, reused: true });
        }
    }
    return reusable;
}
function requiredStepCapabilities(workflow) {
    return new Set(workflow.plan.steps.flatMap(({ capabilities }) => [...capabilities]));
}
function assertExecutableHandlers(workflow, runtime) {
    const required = new Set(workflow.manifest.requiredCapabilities);
    const missingRequired = [];
    for (const capability of requiredStepCapabilities(workflow)) {
        if (runtime.has(capability))
            continue;
        if (required.has(capability))
            missingRequired.push(capability);
    }
    if (missingRequired.length) {
        throw new Error(`Workflow runtime is missing required handler(s): ${missingRequired.join(", ")}`);
    }
}
/**
 * Executes a compiled WorkflowManifest step-by-step through the shared
 * CapabilityRuntime.
 *
 * Static correctness belongs to defineWorkflow(); provider implementations live
 * in CapabilityRuntime; this runner only owns sequencing, prior-result flow,
 * resume semantics, and fail-closed stop behavior.
 */
export async function runManifestWorkflow(input) {
    const { workflow, runtime } = input;
    if (!input.matterId.trim())
        throw new Error("matterId is required");
    if (!input.actorId.trim())
        throw new Error("actorId is required");
    if (workflow.plan.steps.length === 0) {
        throw new Error(`Workflow ${workflow.manifest.id} has no executable steps`);
    }
    assertExecutableHandlers(workflow, runtime);
    const reusable = passedResumeExecutions(workflow, input.resume);
    const executions = [];
    const completedStepIds = [];
    const skippedStepIds = [];
    const prior = new Map();
    // Reusable results are inserted into prior only when execution reaches their
    // original step. Earlier capabilities must never observe future-step state.
    const optional = new Set(workflow.manifest.optionalCapabilities);
    const emitCheckpoint = async (status, currentStepId, stoppedAt, message) => {
        if (!input.onCheckpoint)
            return;
        await input.onCheckpoint({
            workflowId: workflow.manifest.id,
            version: workflow.plan.version,
            matterId: input.matterId,
            status,
            completedStepIds: [...completedStepIds],
            executions: [...executions],
            skippedStepIds: [...skippedStepIds],
            currentStepId,
            stoppedAt,
            message,
        });
    };
    for (const { step, capabilities } of workflow.plan.steps) {
        if (!evaluateWorkflowStepCondition(step.when, {
            rootInput: input.rootInput,
            prior,
        })) {
            skippedStepIds.push(step.id);
            await emitCheckpoint("running", step.id);
            continue;
        }
        for (const capability of capabilities) {
            const key = executionKey(step.id, capability);
            const existing = reusable.get(key);
            if (existing) {
                executions.push(existing);
                prior.set(capability, existing.result);
                continue;
            }
            if (!runtime.has(capability)) {
                if (optional.has(capability))
                    continue;
                const stoppedAt = { stepId: step.id, capability };
                const message = `Required capability handler is unavailable: ${capability}`;
                await emitCheckpoint("failed", step.id, stoppedAt, message);
                return {
                    workflowId: workflow.manifest.id,
                    version: workflow.plan.version,
                    status: "failed",
                    completedStepIds,
                    executions,
                    skippedStepIds,
                    stoppedAt,
                    message,
                };
            }
            const capabilityInput = input.resolveInput
                ? await input.resolveInput({
                    workflow,
                    stepId: step.id,
                    capability,
                    prior,
                    rootInput: input.rootInput,
                })
                : input.rootInput;
            let result;
            try {
                result = await runtime.executeCapability(workflow.manifest, capability, {
                    matterId: input.matterId,
                    actorId: input.actorId,
                    scopes: input.scopes,
                    approvals: input.approvals,
                    input: capabilityInput,
                    prior,
                });
            }
            catch (error) {
                const stoppedAt = { stepId: step.id, capability };
                const message = error instanceof Error ? error.message : String(error);
                await emitCheckpoint("failed", step.id, stoppedAt, message);
                return {
                    workflowId: workflow.manifest.id,
                    version: workflow.plan.version,
                    status: "failed",
                    completedStepIds,
                    executions,
                    skippedStepIds,
                    stoppedAt,
                    message,
                };
            }
            executions.push({
                stepId: step.id,
                capability,
                result,
                reused: false,
            });
            prior.set(capability, result);
            await emitCheckpoint("running", step.id);
            if (result.status === "failed") {
                const stoppedAt = { stepId: step.id, capability };
                const message = result.messages.join(" ") || `${capability} failed`;
                await emitCheckpoint("failed", step.id, stoppedAt, message);
                return {
                    workflowId: workflow.manifest.id,
                    version: workflow.plan.version,
                    status: "failed",
                    completedStepIds,
                    executions,
                    skippedStepIds,
                    stoppedAt,
                    message,
                };
            }
            if (result.status === "blocked" ||
                (result.status === "warning" && !input.continueOnWarning)) {
                const stoppedAt = { stepId: step.id, capability };
                const message = result.messages.join(" ") ||
                    `${capability} requires resolution before continuing`;
                await emitCheckpoint("blocked", step.id, stoppedAt, message);
                return {
                    workflowId: workflow.manifest.id,
                    version: workflow.plan.version,
                    status: "blocked",
                    completedStepIds,
                    executions,
                    skippedStepIds,
                    stoppedAt,
                    message,
                };
            }
        }
        completedStepIds.push(step.id);
        await emitCheckpoint("running", step.id);
    }
    await emitCheckpoint("completed");
    return {
        workflowId: workflow.manifest.id,
        version: workflow.plan.version,
        status: "completed",
        completedStepIds,
        executions,
        skippedStepIds,
    };
}
