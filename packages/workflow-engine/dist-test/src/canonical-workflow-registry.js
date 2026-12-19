import seeds from "./canonical-workflows.json" with { type: "json" };
const policyFamilies = new Set([
    "insurance-appeal", "ssa-reconsideration", "immigration-cover-letter", "records-request", "notice-response", "private-office",
]);
/** Validate authored metadata, then derive every path and maturity label once. */
export function buildCanonicalWorkflowRegistry(input) {
    const ids = new Set();
    const runtimeIds = new Set();
    const authorityModules = new Set();
    return Object.freeze(input.map((seed) => {
        if (!/^[a-z0-9]+(?:-[a-z0-9]+)*\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(seed.id)) {
            throw new Error(`Invalid canonical workflow id '${seed.id}'.`);
        }
        if (ids.has(seed.id))
            throw new Error(`Duplicate canonical workflow id '${seed.id}'.`);
        ids.add(seed.id);
        if (!seed.label?.trim())
            throw new Error(`Workflow '${seed.id}' has no label.`);
        const [sectionId, slug] = seed.id.split("/");
        const publicHref = `/${sectionId}/workflows/${slug}`;
        const workspaceHref = `/dashboard/workflows/${sectionId}/${slug}`;
        const execution = seed.execution ? Object.freeze({ ...seed.execution }) : null;
        if (execution) {
            if (!["workspace-start", "public-start"].includes(execution.entry)) {
                throw new Error(`Invalid execution entry for '${seed.id}'.`);
            }
            if (execution.kind === "platform") {
                if (!policyFamilies.has(execution.policyFamily))
                    throw new Error(`Unknown policy family for '${seed.id}'.`);
                // Existing runtime APIs use unqualified slugs. Never pick the first of
                // two colliding runtime IDs or silently dispatch to another section.
                if (runtimeIds.has(slug))
                    throw new Error(`Ambiguous runtime workflow id '${slug}'.`);
                runtimeIds.add(slug);
            }
            else if (execution.kind !== "local") {
                throw new Error(`Invalid execution kind for '${seed.id}'.`);
            }
        }
        const authority = seed.authority ? Object.freeze({ ...seed.authority }) : null;
        if (authority) {
            if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(authority.module) ||
                !/^\d{4}-\d{2}-\d{2}$/.test(authority.reviewedAt) ||
                !Number.isFinite(Date.parse(authority.reviewedAt)) ||
                new Date(authority.reviewedAt).toISOString().slice(0, 10) !== authority.reviewedAt) {
                throw new Error(`Invalid authority review for '${seed.id}'.`);
            }
            if (authorityModules.has(authority.module))
                throw new Error(`Duplicate authority module '${authority.module}'.`);
            authorityModules.add(authority.module);
        }
        return Object.freeze({
            id: seed.id, sectionId, slug, label: seed.label,
            publicHref, workspaceHref, topLevelPath: `${sectionId}/workflows/${slug}`,
            // A local analytical intake is domain-ready; it is not a mailing runtime.
            // Editorial "gold" copy never certifies runtime or fulfillment quality.
            maturity: execution?.kind === "platform" ? "executable" : execution?.kind === "local" ? "domain-ready" : authority ? "source-verified" : "catalog",
            execution,
            executionHref: execution ? `${execution.entry === "workspace-start" ? workspaceHref : publicHref}/start` : null,
            authority, legacyGoldId: seed.legacyGoldId ?? null,
        });
    }));
}
export const WORKFLOW_REGISTRY = buildCanonicalWorkflowRegistry(seeds);
export const WORKFLOW_REGISTRY_COUNT = WORKFLOW_REGISTRY.length;
const byId = new Map(WORKFLOW_REGISTRY.map((workflow) => [workflow.id, workflow]));
const byRuntimeId = new Map(WORKFLOW_REGISTRY.filter((workflow) => workflow.execution?.kind === "platform").map((workflow) => [workflow.slug, workflow]));
const byPublicPath = new Map(WORKFLOW_REGISTRY.map((workflow) => [workflow.publicHref, workflow]));
const sections = new Map();
for (const workflow of WORKFLOW_REGISTRY) {
    if (!sections.has(workflow.sectionId)) {
        sections.set(workflow.sectionId, Object.freeze(WORKFLOW_REGISTRY.filter((item) => item.sectionId === workflow.sectionId)));
    }
}
const emptySection = Object.freeze([]);
const normalizePath = (path) => `/${path.trim().replace(/^\/+|\/+$/g, "")}`;
export function workflowById(id) {
    return id ? byId.get(id) ?? null : null;
}
export function workflowByRuntimeId(id) {
    return byRuntimeId.get(id.trim()) ?? null;
}
export function workflowByPublicPath(path) {
    return byPublicPath.get(normalizePath(path)) ?? null;
}
export function workflowByWorkspacePath(path) {
    const normalized = normalizePath(path);
    return WORKFLOW_REGISTRY.find((workflow) => normalized === workflow.workspaceHref || normalized.startsWith(workflow.workspaceHref + "/")) ?? null;
}
export function workflowsForSection(sectionId) {
    return sectionId ? sections.get(sectionId) ?? emptySection : emptySection;
}
export function canonicalWorkflowId(sectionId, slug) {
    return `${sectionId}/${slug}`;
}
/** Deterministic compatibility artifact. Test results require separate evidence. */
export function projectWorkflowInventory() {
    return {
        generatedFrom: "packages/workflows/src/canonical-workflows.json",
        total: WORKFLOW_REGISTRY_COUNT,
        workflows: WORKFLOW_REGISTRY.map((workflow) => ({
            id: workflow.id, vertical: workflow.sectionId, route: workflow.publicHref,
            maturity: workflow.maturity,
            hasGoldContent: workflow.legacyGoldId !== null,
            hasApiEndpoint: workflow.execution?.kind === "platform",
            sourceVerified: workflow.authority !== null,
            testStatus: "pending",
            lastReviewed: workflow.authority?.reviewedAt ?? null,
        })),
    };
}
