export function evaluateFactoryRemoteChecks(requiredContexts, reported) {
    const latest = new Map();
    for (const check of reported) {
        if (!latest.has(check.context))
            latest.set(check.context, check);
    }
    const blockedContexts = [...new Set(requiredContexts)].filter((context) => latest.get(context)?.state !== "success");
    return Object.freeze({
        ready: requiredContexts.length > 0 && blockedContexts.length === 0,
        blockedContexts: Object.freeze(blockedContexts),
    });
}
