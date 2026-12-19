class BindingProbeTimeoutError extends Error {
}
async function withTimeout(promise, timeoutMs) {
    let timeout;
    try {
        return await Promise.race([
            promise,
            new Promise((_, reject) => {
                timeout = setTimeout(() => reject(new BindingProbeTimeoutError("Binding health check timed out.")), timeoutMs);
            }),
        ]);
    }
    finally {
        if (timeout)
            clearTimeout(timeout);
    }
}
/** Runs each provider-family probe once and strips provider errors from output. */
export async function probeConnectorBindings(capabilities, probes, options = {}) {
    const timeoutMs = options.timeoutMs ?? 5_000;
    if (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 30_000) {
        throw new Error("Binding probe timeout must be between 1 and 30000 milliseconds.");
    }
    const now = options.now ?? (() => new Date().toISOString());
    const checkedAt = now();
    const requested = [...new Set(capabilities)];
    const probeByCapability = new Map();
    const probeIds = new Set();
    for (const probe of probes) {
        const probeId = probe.id.trim();
        if (!probeId)
            throw new Error("Binding probe id is required.");
        if (probeIds.has(probeId)) {
            throw new Error(`Duplicate binding probe id: ${probeId}.`);
        }
        probeIds.add(probeId);
        for (const capability of probe.capabilities) {
            if (probeByCapability.has(capability)) {
                throw new Error(`Multiple binding probes registered for ${capability}.`);
            }
            probeByCapability.set(capability, probe);
        }
    }
    const selected = [...new Map(requested
            .map((capability) => probeByCapability.get(capability))
            .filter((probe) => Boolean(probe))
            .map((probe) => [probe.id.trim(), probe])).values()];
    const outcomes = new Map();
    await Promise.all(selected.map(async (probe) => {
        try {
            const outcome = await withTimeout(probe.check(), timeoutMs);
            outcomes.set(probe.id.trim(), outcome);
        }
        catch (error) {
            outcomes.set(probe.id.trim(), {
                health: "unavailable",
                message: error instanceof BindingProbeTimeoutError
                    ? "Binding health check timed out."
                    : "Binding health check failed.",
            });
        }
    }));
    const results = requested.map((capability) => {
        const probe = probeByCapability.get(capability);
        if (!probe) {
            return {
                capability,
                health: "unknown",
                source: "unregistered",
                checkedAt,
                message: "No live binding probe is registered.",
            };
        }
        const source = probe.id.trim();
        const outcome = outcomes.get(source) ?? {
            health: "unavailable",
            message: "Binding health check failed.",
        };
        return {
            capability,
            health: outcome.health,
            source,
            checkedAt,
            ...(outcome.message ? { message: outcome.message } : {}),
        };
    });
    return {
        checkedAt,
        probes: results,
        bindingHealth: Object.fromEntries(results.map((result) => [result.capability, result.health])),
    };
}
