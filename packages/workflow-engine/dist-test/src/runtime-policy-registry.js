export class WorkflowRuntimePolicyRegistry {
    providers = [];
    register(provider) {
        if (this.providers.includes(provider)) {
            throw new Error("Workflow runtime policy provider is already registered");
        }
        this.providers.push(provider);
        return this;
    }
    policyFor(workflowId) {
        const normalized = workflowId.trim();
        if (!normalized)
            return null;
        let match = null;
        for (const provider of this.providers) {
            const candidate = provider(normalized) ?? null;
            if (!candidate)
                continue;
            if (match) {
                throw new Error(`Multiple runtime policy providers matched workflow ${normalized}`);
            }
            match = candidate;
        }
        return match;
    }
    resolver() {
        return (workflowId) => this.policyFor(workflowId);
    }
}
export function createWorkflowRuntimePolicyResolver(...providers) {
    const registry = new WorkflowRuntimePolicyRegistry();
    for (const provider of providers)
        registry.register(provider);
    return registry.resolver();
}
