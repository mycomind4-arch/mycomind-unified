import { buildWorkflowMaterializationPlan, WORKFLOW_MATERIALIZATION_SPEC_VERSION, } from "./workflow-materialization.js";
const TOKEN = /^[a-z0-9]+(?:[._-][a-z0-9]+)*$/;
function reviewedText(value, label, maxLength) {
    if (typeof value !== "string") {
        throw new Error(`${label} must be text.`);
    }
    const normalized = value.trim();
    if (!normalized || normalized.length > maxLength) {
        throw new Error(`${label} is invalid.`);
    }
    return normalized;
}
function reviewedToken(value, label, maxLength = 160) {
    const normalized = reviewedText(value, label, maxLength);
    if (!TOKEN.test(normalized)) {
        throw new Error(`${label} must use lowercase token characters.`);
    }
    return normalized;
}
function reviewedOptions(value, label, options) {
    if (!Array.isArray(value) || value.length < options.min || value.length > options.max) {
        throw new Error(`${label} must contain ${options.min}-${options.max} options.`);
    }
    const seen = new Set();
    return Object.freeze(value.map((raw, index) => {
        if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
            throw new Error(`${label} option ${index + 1} is invalid.`);
        }
        const item = raw;
        const option = Object.freeze({
            value: reviewedToken(item.value, `${label} option value`, 100),
            label: reviewedText(item.label, `${label} option label`, 300),
        });
        if (seen.has(option.value)) {
            throw new Error(`${label} contains duplicate value ${option.value}.`);
        }
        seen.add(option.value);
        return option;
    }));
}
/**
 * Validate and deep-freeze a reviewer-authored Notice Respond profile.
 * No legal rules, deadlines, authorities, addresses, or remedies are inferred
 * here; the factory only persists the exact reviewed profile.
 */
export function normalizeReviewedSsaReconsiderationProfile(value, workflowId) {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        throw new Error("SSA reconsideration builds require a reviewed ssaProfile object.");
    }
    const source = value;
    if (source.program !== "SSDI" && source.program !== "SSI") {
        throw new Error("SSA reconsideration program must be SSDI or SSI.");
    }
    const program = source.program;
    const normalizedId = workflowId?.trim().toLowerCase() ?? "";
    if (normalizedId &&
        ((program === "SSDI" && normalizedId.includes("ssi") && !normalizedId.includes("ssdi")) ||
            (program === "SSI" && normalizedId.includes("ssdi")))) {
        throw new Error(`SSA reconsideration program ${program} conflicts with workflow id ${workflowId}.`);
    }
    return Object.freeze({
        program,
        primaryDocumentId: reviewedToken(source.primaryDocumentId, "SSA primary document id", 160),
        primaryDocumentLabel: reviewedText(source.primaryDocumentLabel, "SSA primary document label", 500),
        extractionSchema: reviewedToken(source.extractionSchema, "SSA extraction schema", 200),
    });
}
export function normalizeReviewedNoticeResponseProfile(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        throw new Error("Notice Respond builds require a reviewed noticeProfile object.");
    }
    const source = value;
    const responseModes = reviewedOptions(source.responseModes, "Response modes", {
        min: 1,
        max: 12,
    });
    const evidenceKinds = reviewedOptions(source.evidenceKinds, "Evidence kinds", {
        min: 1,
        max: 24,
    });
    if (!Array.isArray(source.explanationRequiredModes) ||
        source.explanationRequiredModes.some((entry) => typeof entry !== "string") ||
        source.explanationRequiredModes.length > responseModes.length) {
        throw new Error("Explanation-required modes are invalid.");
    }
    const responseModeValues = new Set(responseModes.map((mode) => mode.value));
    const explanationRequiredModes = Object.freeze(source.explanationRequiredModes.map((entry) => reviewedToken(entry, "Explanation-required mode", 100)));
    for (const mode of explanationRequiredModes) {
        if (!responseModeValues.has(mode)) {
            throw new Error(`Explanation-required mode ${mode} is not a reviewed response mode.`);
        }
    }
    if (source.domain !== "tax") {
        throw new Error("Generated Notice Respond profiles currently support tax notices only.");
    }
    return Object.freeze({
        domain: "tax",
        noticeLabel: reviewedText(source.noticeLabel, "Notice label", 300),
        primaryDocumentId: reviewedToken(source.primaryDocumentId, "Primary document id", 160),
        primaryDocumentLabel: reviewedText(source.primaryDocumentLabel, "Primary document label", 500),
        extractionSchema: reviewedToken(source.extractionSchema, "Extraction schema", 200),
        sourcePurpose: reviewedToken(source.sourcePurpose, "Source purpose", 200),
        responseModeLabel: reviewedText(source.responseModeLabel, "Response mode label", 500),
        responseModes,
        evidenceKinds,
        explanationRequiredModes,
        explanationLabel: reviewedText(source.explanationLabel, "Explanation label", 500),
        explanationHint: reviewedText(source.explanationHint, "Explanation hint", 4_000),
        requestedActionDefault: reviewedText(source.requestedActionDefault, "Requested action default", 4_000),
        analysisInstructions: reviewedText(source.analysisInstructions, "Analysis instructions", 12_000),
        draftInstructions: reviewedText(source.draftInstructions, "Draft instructions", 12_000),
    });
}
export function buildReviewedFactoryTemplatePlan(request) {
    if (request.adoptExisting !== undefined &&
        typeof request.adoptExisting !== "boolean") {
        throw new Error("Catalog adoption flag must be true or false.");
    }
    const noticeProfile = request.startTemplate === "notice-response" && request.noticeProfile
        ? normalizeReviewedNoticeResponseProfile(request.noticeProfile)
        : undefined;
    const ssaProfile = request.startTemplate === "ssa-reconsideration" && request.ssaProfile
        ? normalizeReviewedSsaReconsiderationProfile(request.ssaProfile, request.id)
        : undefined;
    const spec = Object.freeze({
        schemaVersion: WORKFLOW_MATERIALIZATION_SPEC_VERSION,
        id: request.id.trim(),
        label: request.label.trim(),
        execution: Object.freeze({
            kind: "platform",
            entry: "workspace-start",
            policyFamily: request.startTemplate,
        }),
        ...(request.authority ? { authority: Object.freeze({ ...request.authority }) } : {}),
        ...(request.legacyGoldId ? { legacyGoldId: request.legacyGoldId } : {}),
        startTemplate: request.startTemplate,
    });
    const materialization = buildWorkflowMaterializationPlan(spec);
    return Object.freeze({
        request: Object.freeze({
            id: spec.id,
            label: spec.label,
            startTemplate: request.startTemplate,
            ...(request.authority ? { authority: Object.freeze({ ...request.authority }) } : {}),
            ...(request.legacyGoldId ? { legacyGoldId: request.legacyGoldId } : {}),
            ...(request.adoptExisting ? { adoptExisting: true } : {}),
            ...(noticeProfile ? { noticeProfile } : {}),
            ...(ssaProfile ? { ssaProfile } : {}),
        }),
        spec,
        canonicalId: materialization.canonicalSeed.id,
        sectionId: materialization.sectionId,
        slug: materialization.slug,
        filePaths: Object.freeze(materialization.files.map((file) => file.path)),
    });
}
