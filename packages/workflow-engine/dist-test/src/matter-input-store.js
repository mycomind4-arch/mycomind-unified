import { WorkflowRuntimeError } from "./matter-runtime.js";
/**
 * Stores user/workflow-confirmed facts in their own immutable version chain.
 * Extracted document data must not be written through this interface.
 */
export async function saveConfirmedMatterInput(input) {
    if (!input.ownerId || !input.matterId || !input.actorId) {
        throw new WorkflowRuntimeError("Matter input identity is incomplete", "MATTER_INPUT_IDENTITY_INVALID");
    }
    if (input.ownerId !== input.actorId) {
        throw new WorkflowRuntimeError("Matter input owner mismatch", "MATTER_INPUT_OWNER_MISMATCH");
    }
    const value = input.validate(input.value);
    const latest = await input.persistence.loadLatest(input.ownerId, input.matterId);
    const version = (latest?.version ?? 0) + 1;
    return input.persistence.append({
        ownerId: input.ownerId,
        matterId: input.matterId,
        version,
        value,
        confirmedBy: input.actorId,
        createdAt: (input.now ?? (() => new Date().toISOString()))(),
    });
}
