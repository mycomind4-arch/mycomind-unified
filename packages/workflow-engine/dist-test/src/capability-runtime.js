import { capabilityRegistry, } from "./capability-registry.js";
import { validateCapabilityValue } from "./capability-contract-validation.js";
export class CapabilityRuntime {
    registry;
    validateContracts;
    handlers = new Map();
    constructor(registry = capabilityRegistry, validateContracts = true) {
        this.registry = registry;
        this.validateContracts = validateContracts;
    }
    register(handler) {
        if (!this.registry.has(handler.id))
            throw new Error(`Unknown capability handler: ${handler.id}`);
        if (this.handlers.has(handler.id))
            throw new Error(`Capability handler already registered: ${handler.id}`);
        this.handlers.set(handler.id, handler);
        return this;
    }
    has(id) {
        return this.handlers.has(id);
    }
    get(id) {
        const handler = this.handlers.get(id);
        if (!handler)
            throw new Error(`Capability handler not registered: ${id}`);
        return handler;
    }
    assertWorkflowReady(manifest) {
        const declared = [
            ...manifest.requiredCapabilities,
            ...manifest.optionalCapabilities,
        ];
        const dependencyErrors = this.registry.validateSelection(declared);
        // V2 manifests execute only capabilities explicitly attached to steps.
        // Operational/build-time capabilities such as observability, resilience,
        // retention jobs, and acceptance testing can still be required by
        // certification without pretending they are per-step handlers.
        const requiredSet = new Set(manifest.requiredCapabilities);
        const stepCapabilities = (manifest.steps ?? []).flatMap((step) => step.uses);
        const runtimeRequired = stepCapabilities.length > 0
            ? [...new Set(stepCapabilities)].filter((id) => requiredSet.has(id))
            : [...manifest.requiredCapabilities];
        const missingHandlers = runtimeRequired.filter((id) => !this.handlers.has(id));
        const errors = [
            ...missingHandlers.map((id) => `missing handler for ${id} (${this.registry.getOrThrow(id).implementation})`),
            ...dependencyErrors,
        ];
        if (errors.length)
            throw new Error(errors.join("\n"));
    }
    async executeCapability(manifest, id, input) {
        if (!manifest.requiredCapabilities.includes(id) && !manifest.optionalCapabilities.includes(id)) {
            throw new Error(`Workflow ${manifest.id} did not declare capability ${id}`);
        }
        const definition = this.registry.getOrThrow(id);
        if (this.validateContracts) {
            const contractIssues = validateCapabilityValue(definition.inputSchema, input.input);
            if (contractIssues.length > 0) {
                return {
                    capability: id,
                    status: "blocked",
                    messages: contractIssues.map((issue) => `Input contract ${issue.path}: ${issue.message}`),
                };
            }
        }
        if (definition.consequential === true) {
            const requiredGateIds = (manifest.gates ?? [])
                .filter((gate) => gate.required && gate.beforeCapability === id)
                .map((gate) => gate.id);
            const approved = new Set(input.approvals);
            const missing = requiredGateIds.filter((gateId) => !approved.has(gateId));
            if (missing.length) {
                return {
                    capability: id,
                    status: "blocked",
                    messages: [`Missing required approval gate(s): ${missing.join(", ")}`],
                };
            }
            if (manifest.requiresHumanReview && !hasHumanReviewApproval(manifest, approved)) {
                return {
                    capability: id,
                    status: "blocked",
                    messages: ["Human review is required before consequential capability execution."],
                };
            }
        }
        const result = await this.get(id).execute({ ...input, workflowId: manifest.id });
        if (result.capability !== id)
            throw new Error(`Capability handler mismatch: expected ${id}, received ${result.capability}`);
        if (this.validateContracts && result.output !== undefined) {
            const contractIssues = validateCapabilityValue(definition.outputSchema, result.output);
            if (contractIssues.length > 0) {
                return {
                    capability: id,
                    status: "failed",
                    messages: [
                        ...result.messages,
                        ...contractIssues.map((issue) => `Output contract ${issue.path}: ${issue.message}`),
                    ],
                };
            }
        }
        return result;
    }
}
function hasHumanReviewApproval(manifest, approvals) {
    const reviewGates = (manifest.gates ?? []).filter((gate) => gate.required && (gate.kind === "human_review" || gate.kind === "approval"));
    // Legacy manifests have no explicit gate list; the pipeline's review stage
    // remains authoritative until they are upgraded to the v2 manifest.
    if (reviewGates.length === 0)
        return manifest.gates === undefined;
    return reviewGates.every((gate) => approvals.has(gate.id));
}
export function compileWorkflowExecutionPlan(manifest) {
    const dependencyErrors = capabilityRegistry.validateSelection([
        ...manifest.requiredCapabilities,
        ...manifest.optionalCapabilities,
    ]);
    if (dependencyErrors.length)
        throw new Error(dependencyErrors.join("\n"));
    const steps = (manifest.steps ?? []).map((step) => ({
        step,
        capabilities: [...step.uses],
    }));
    return {
        workflowId: manifest.id,
        version: manifest.version ?? 1,
        steps,
        requiredCapabilities: [...manifest.requiredCapabilities],
    };
}
