import { validateWorkflowFields } from "./workflow-fields.js";
const CONDITION_PATH = /^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*$/;
const FORBIDDEN_CONDITION_PATH_SEGMENTS = new Set(["__proto__", "prototype", "constructor"]);
function validateStepCondition(condition, declared, priorCapabilities, label) {
    const errors = [];
    if ("conditions" in condition) {
        if (condition.conditions.length === 0) {
            errors.push(`${label} condition group cannot be empty`);
        }
        for (const nested of condition.conditions) {
            errors.push(...validateStepCondition(nested, declared, priorCapabilities, label));
        }
        return errors;
    }
    if ("capability" in condition) {
        if (!declared.has(condition.capability)) {
            errors.push(`${label} condition references undeclared capability ${condition.capability}`);
        }
        else if (!priorCapabilities.has(condition.capability)) {
            errors.push(`${label} condition must reference a capability from an earlier step: ${condition.capability}`);
        }
        return errors;
    }
    if (!("path" in condition)) {
        errors.push(`${label} condition is invalid`);
        return errors;
    }
    const path = condition.path;
    if (!CONDITION_PATH.test(path) ||
        path
            .split(".")
            .some((segment) => FORBIDDEN_CONDITION_PATH_SEGMENTS.has(segment))) {
        errors.push(`${label} condition has invalid input path ${path}`);
    }
    return errors;
}
function duplicates(values) {
    const seen = new Set();
    const duplicate = new Set();
    for (const value of values) {
        if (seen.has(value))
            duplicate.add(value);
        seen.add(value);
    }
    return [...duplicate];
}
export function validateManifestShape(manifest) {
    const errors = [];
    if (!manifest.id.trim())
        errors.push("id is required");
    if (!manifest.vertical.trim())
        errors.push("vertical is required");
    if (!manifest.title.trim())
        errors.push("title is required");
    if (!manifest.route.startsWith("/"))
        errors.push("route must start with /");
    if (manifest.adapters.length === 0 && manifest.pipeline !== "P01_CORE_MAIL")
        errors.push("domain workflows require at least one adapter");
    if (!manifest.requiresHumanReview && manifest.allowsConsequentialAction)
        errors.push("consequential workflows must require human review");
    if (duplicates(manifest.requiredCapabilities).length)
        errors.push("requiredCapabilities contains duplicates");
    if (duplicates(manifest.optionalCapabilities).length)
        errors.push("optionalCapabilities contains duplicates");
    if (duplicates(manifest.notApplicableCapabilities).length)
        errors.push("notApplicableCapabilities contains duplicates");
    const required = new Set(manifest.requiredCapabilities);
    const optional = new Set(manifest.optionalCapabilities);
    for (const capability of manifest.notApplicableCapabilities) {
        if (required.has(capability))
            errors.push(`capability ${capability} cannot be both required and not applicable`);
        if (optional.has(capability))
            errors.push(`capability ${capability} cannot be both optional and not applicable`);
    }
    if (manifest.version !== undefined && (!Number.isInteger(manifest.version) || manifest.version < 1)) {
        errors.push("version must be a positive integer");
    }
    const stepIds = new Set();
    const priorCapabilities = new Set();
    const declaredCapabilities = new Set([
        ...manifest.requiredCapabilities,
        ...manifest.optionalCapabilities,
    ]);
    for (const step of manifest.steps ?? []) {
        if (!step.id.trim() || !step.title.trim())
            errors.push("workflow steps require id and title");
        if (stepIds.has(step.id))
            errors.push(`duplicate workflow step: ${step.id}`);
        stepIds.add(step.id);
        if (step.uses.length === 0)
            errors.push(`workflow step ${step.id} must use at least one capability`);
        for (const fieldError of validateWorkflowFields(step.fields ?? [])) {
            errors.push(`workflow step ${step.id}: ${fieldError}`);
        }
        if (step.when) {
            errors.push(...validateStepCondition(step.when, declaredCapabilities, priorCapabilities, `workflow step ${step.id}`));
        }
        for (const used of step.uses) {
            if (!required.has(used) && !optional.has(used)) {
                errors.push(`workflow step ${step.id} uses undeclared capability ${used}`);
            }
            priorCapabilities.add(used);
        }
    }
    const gateIds = new Set();
    for (const gate of manifest.gates ?? []) {
        if (!gate.id.trim() || !gate.label.trim())
            errors.push("workflow gates require id and label");
        if (gateIds.has(gate.id))
            errors.push(`duplicate workflow gate: ${gate.id}`);
        gateIds.add(gate.id);
        if (gate.beforeCapability && !required.has(gate.beforeCapability) && !optional.has(gate.beforeCapability)) {
            errors.push(`workflow gate ${gate.id} targets undeclared capability ${gate.beforeCapability}`);
        }
    }
    if (manifest.allowsConsequentialAction && manifest.gates) {
        const hasReviewGate = manifest.gates.some((gate) => gate.required && (gate.kind === "human_review" || gate.kind === "approval"));
        if (!hasReviewGate)
            errors.push("v2 consequential workflow must declare a required human-review or approval gate");
    }
    return errors;
}
export function isProductionMaturity(maturity) {
    return maturity === "production-verified";
}
