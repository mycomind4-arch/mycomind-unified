import { CapabilityRuntime, } from "./capability-runtime.js";
import { runtimeCapabilitiesForManifest } from "./workflow-quality-certification.js";
export function createPlatformCapabilityBundle(executors) {
    const runtime = new CapabilityRuntime();
    const capabilities = [];
    for (const [id, execute] of Object.entries(executors)) {
        if (!execute)
            continue;
        const handler = {
            id,
            async execute(context) {
                const result = await execute(context);
                if (result.capability !== id) {
                    throw new Error(`Capability handler ${id} returned result for ${result.capability}`);
                }
                return result;
            },
        };
        runtime.register(handler);
        capabilities.push(id);
    }
    const bound = Object.freeze([...capabilities]);
    const audit = (manifest) => {
        const required = runtimeCapabilitiesForManifest(manifest);
        const boundSet = new Set(bound);
        const missing = required.filter((id) => !boundSet.has(id));
        return {
            workflowId: manifest.id,
            required,
            bound,
            missing,
            ready: missing.length === 0,
        };
    };
    return {
        runtime,
        capabilities: bound,
        audit,
        assertReady(manifest) {
            const result = audit(manifest);
            if (result.missing.length) {
                throw new Error(`Workflow ${manifest.id} is missing platform capability handler(s): ${result.missing.join(", ")}`);
            }
            runtime.assertWorkflowReady(manifest);
        },
    };
}
