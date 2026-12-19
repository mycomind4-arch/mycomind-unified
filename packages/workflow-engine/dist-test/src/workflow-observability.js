const SENSITIVE_KEY = /(content|document|body|text|prompt|secret|token|password|api.?key|ssn)/i;
export function sanitizeWorkflowTelemetryMetadata(metadata) {
    if (!metadata)
        return undefined;
    const safe = {};
    for (const [key, value] of Object.entries(metadata)) {
        if (SENSITIVE_KEY.test(key))
            continue;
        if (value === null || typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
            safe[key] = typeof value === "string" ? value.slice(0, 500) : value;
        }
    }
    return safe;
}
export async function emitWorkflowEvent(sink, input) {
    if (!input.workflowId.trim() || !input.stage.trim() || !input.event.trim()) {
        throw new Error("Workflow telemetry requires workflowId, stage, and event");
    }
    await sink.emit({
        ...input,
        occurredAt: input.occurredAt ?? new Date().toISOString(),
        metadata: sanitizeWorkflowTelemetryMetadata(input.metadata),
    });
}
