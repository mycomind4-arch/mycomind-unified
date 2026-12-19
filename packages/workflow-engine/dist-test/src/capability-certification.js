import { CAPABILITIES, assertCapabilityDependencies, } from "./capability-registry.js";
export function productionBaselineFor(manifest) {
    const required = new Set([
        "identity",
        "matterState",
        "security",
        "resilience",
        "observability",
        "acceptanceTesting",
    ]);
    if (manifest.primaryInput === "document") {
        for (const id of [
            "secureUpload",
            "documentStorage",
            "documentScanning",
            "retention",
            "provenance",
        ])
            required.add(id);
    }
    const declared = new Set([
        ...manifest.requiredCapabilities,
        ...manifest.optionalCapabilities,
    ]);
    if (declared.has("classification") ||
        declared.has("extraction") ||
        declared.has("draft") ||
        declared.has("research") ||
        declared.has("strategy") ||
        declared.has("visionAnalysis"))
        required.add("aiExecution");
    if (declared.has("deadlines"))
        required.add("notifications");
    if (declared.has("mailing")) {
        for (const id of [
            "humanReview",
            "approval",
            "pdfGeneration",
            "packetAssembly",
            "addressVerification",
            "tracking",
            "proofAudit",
            "archive",
        ])
            required.add(id);
    }
    if (declared.has("payment")) {
        required.add("pricing");
        required.add("approval");
    }
    return [...required];
}
export function certifyWorkflowCapabilities(manifest) {
    const declared = [
        ...new Set([
            ...manifest.requiredCapabilities,
            ...manifest.optionalCapabilities,
        ]),
    ];
    const dependencyErrors = assertCapabilityDependencies(declared);
    const nonProductionRequired = manifest.requiredCapabilities.filter((id) => CAPABILITIES[id].status !== "production" ||
        CAPABILITIES[id].certification.state !== "certified" ||
        !CAPABILITIES[id].runtimeBindings.some((binding) => binding.status === "implemented"));
    const productionBaseline = productionBaselineFor(manifest);
    const declaredSet = new Set(declared);
    const productionBaselineMissing = productionBaseline.filter((id) => !declaredSet.has(id));
    const issues = [
        ...dependencyErrors.map((message) => ({
            code: "missing_dependency",
            message,
        })),
        ...nonProductionRequired.map((capability) => ({
            code: "capability_not_production",
            capability,
            message: `Required capability ${capability} is not production-ready (status=${CAPABILITIES[capability].status}, certification=${CAPABILITIES[capability].certification.state}).`,
        })),
    ];
    if (manifest.maturity === "production-verified") {
        for (const capability of productionBaselineMissing) {
            issues.push({
                code: "production_baseline_missing",
                capability,
                message: `Production workflow is missing baseline capability ${capability} (${CAPABILITIES[capability].implementation}).`,
            });
        }
    }
    return {
        workflowId: manifest.id,
        declared,
        required: [...manifest.requiredCapabilities],
        productionBaseline,
        productionBaselineMissing,
        nonProductionRequired,
        dependencyErrors,
        issues,
        productionReady: dependencyErrors.length === 0 &&
            nonProductionRequired.length === 0 &&
            productionBaselineMissing.length === 0,
    };
}
export function platformCapabilityHealth() {
    const ids = Object.keys(CAPABILITIES);
    const byStatus = (status) => ids.filter((id) => CAPABILITIES[id].status === status);
    const implemented = byStatus("implemented");
    const partial = byStatus("partial");
    const foundation = byStatus("foundation");
    return {
        total: ids.length,
        production: byStatus("production").length,
        implemented: implemented.length,
        partial: partial.length,
        foundation: foundation.length,
        nonProduction: [...implemented, ...partial, ...foundation],
    };
}
