import { createWorkflowRuntimeRequestHandler, } from "./matter-runtime-server.js";
import { platformWorkflowRuntimePolicyFor } from "./platform-runtime-policies.js";
/**
 * Canonical framework-independent host composition for the new architecture.
 *
 * Deployment hosts supply infrastructure adapters only. Workflow identity and
 * domain-policy selection always come from the shared platform registry so a
 * host never enables execution merely by hard-coding a workflow id.
 */
export function createPlatformWorkflowRuntimeRequestHandler(deps, options = {}) {
    return createWorkflowRuntimeRequestHandler({
        ...deps,
        policyFor: platformWorkflowRuntimePolicyFor,
    }, options);
}
