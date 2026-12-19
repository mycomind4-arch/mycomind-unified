import { defineWorkflowRuntimeChatContract } from "../../workflow-chat-contract.js";
export const PRIVATE_OFFICE_VERTICAL_ID = "private-office";
export const PRIVATE_OFFICE_RUNTIME_WORKFLOW_IDS = Object.freeze([
    "beneficiary-information-request",
    "estate-property-dispute",
    "fiduciary-duty-concern",
    "probate-records-investigation",
    "property-estate-reconstruction",
    "probate-estate-administration",
    "probate-executor-document-request",
    "probate-creditor-notice",
    "probate-beneficiary-update",
    "family-trust-asset-inventory",
    "family-trust-distribution-request",
    "family-trust-beneficiary-communication",
    "family-trust-successor-trustee-transition",
    "trust-accounting-demand",
    "trust-beneficiary-notice",
]);
const workflowIds = new Set(PRIVATE_OFFICE_RUNTIME_WORKFLOW_IDS);
function text(value, label, max, required = false) {
    if (value === undefined || value === null) {
        if (required)
            throw new Error(`${label} is required`);
        return "";
    }
    if (typeof value !== "string")
        throw new Error(`${label} must be text`);
    const normalized = value.trim();
    if (required && !normalized)
        throw new Error(`${label} is required`);
    if (normalized.length > max)
        throw new Error(`${label} is too long`);
    return normalized;
}
function booleanValue(value, label) {
    if (typeof value !== "boolean")
        throw new Error(`${label} must be confirmed`);
    return value;
}
function inputValue(input, id, legacy) {
    return Object.prototype.hasOwnProperty.call(input, id) ? input[id] : input[legacy];
}
function assertIncludedDocumentsClean(documents) {
    const blocked = documents.filter((document) => document.included && (!document.usable || document.securityStatus !== "clean"));
    if (blocked.length) {
        throw new Error("Every included probate or trust document must clear security scanning before drafting or packet assembly.");
    }
}
function createPrivateOfficeRuntimePolicy(workflowId) {
    return {
        chatContract: defineWorkflowRuntimeChatContract({
            sourceDocument: "optional",
            inputFields: [
                { id: "matter-title", required: true },
                { id: "jurisdiction", required: false },
                { id: "decedent-or-trust-name", required: true },
                { id: "user-role", required: true },
                { id: "recipient-name", required: true },
                { id: "recipient-address", required: true },
                { id: "known-dates", required: false },
                { id: "facts", required: true },
                { id: "requested-action", required: true },
                { id: "facts-confirmed", required: true },
                { id: "authority-reviewed", required: true },
            ],
            connectorFields: [{ id: "recipient-address", required: true, toolName: "preview_packet", argumentName: "recipient" }],
            enforcedGateIds: ["facts-confirmed", "authority-grounding", "exact-packet-review", "mailing-authorization"],
        }),
        requiresSourceDocument: false,
        validateMatter(input) {
            if (input.workflowId !== workflowId || input.verticalId !== PRIVATE_OFFICE_VERTICAL_ID) {
                throw new Error("Private Office runtime identity does not match this workflow.");
            }
        },
        createAnalysisFromInput({ caseInput }) {
            const input = caseInput.input;
            const subject = text(inputValue(input, "decedent-or-trust-name", "decedentOrTrustName"), "Decedent or trust name", 300, true);
            const title = text(inputValue(input, "matter-title", "matterTitle"), "Matter title", 300, true);
            const facts = text(input.facts, "Matter facts", 16000, true);
            return {
                decision: null,
                issuer: subject,
                referenceNumber: null,
                decisionDate: null,
                deadline: null,
                confidence: "high",
                summary: `${title} concerning ${subject}. The summary is based only on the user's confirmed matter facts.`,
                reasons: [facts],
                missingInformation: [],
                suggestedEvidence: ["Trust instrument, probate filing, accounting, notice, correspondence, or account record, if applicable."],
                promptInjectionObserved: false,
                workflowDetails: {
                    matterTitle: title,
                    subjectName: subject,
                    jurisdiction: text(input.jurisdiction, "Jurisdiction", 300),
                    role: text(inputValue(input, "user-role", "userRole"), "Role", 300, true),
                    requestedAction: text(inputValue(input, "requested-action", "requestedAction"), "Requested action", 6000, true),
                    knownDates: text(inputValue(input, "known-dates", "knownDates"), "Known dates", 4000),
                },
            };
        },
        validateAnalysis(analysis) {
            if (!analysis.result.summary.trim())
                throw new Error("Private Office analysis must contain a summary.");
        },
        validateInput(input) {
            const normalized = {
                matterTitle: text(inputValue(input, "matter-title", "matterTitle"), "Matter title", 300, true),
                jurisdiction: text(input.jurisdiction, "Jurisdiction", 300),
                decedentOrTrustName: text(inputValue(input, "decedent-or-trust-name", "decedentOrTrustName"), "Decedent or trust name", 300, true),
                userRole: text(inputValue(input, "user-role", "userRole"), "Your role", 300, true),
                recipientName: text(inputValue(input, "recipient-name", "recipientName"), "Recipient name", 300, true),
                recipientAddress: text(inputValue(input, "recipient-address", "recipientAddress"), "Recipient address", 1500, true),
                knownDates: text(inputValue(input, "known-dates", "knownDates"), "Known dates", 4000),
                facts: text(input.facts, "Matter facts", 16000, true),
                requestedAction: text(inputValue(input, "requested-action", "requestedAction"), "Requested action", 6000, true),
                factsConfirmed: booleanValue(inputValue(input, "facts-confirmed", "factsConfirmed"), "Facts confirmation"),
                authorityReviewed: booleanValue(inputValue(input, "authority-reviewed", "authorityReviewed"), "Authority review"),
            };
            if (!normalized.factsConfirmed)
                throw new Error("Confirm that the matter facts and dates are accurate before continuing.");
            if (!normalized.authorityReviewed)
                throw new Error("Review the applicable court, trust, or jurisdiction instructions before drafting.");
            return normalized;
        },
        validateDocumentsBeforeDraft: assertIncludedDocumentsClean,
        validateDocumentsBeforePacket: assertIncludedDocumentsClean,
        validateBeforeDraft({ caseInput }) {
            if (caseInput.input.factsConfirmed !== true || caseInput.input.authorityReviewed !== true) {
                throw new Error("Complete the facts confirmation and authority review before drafting.");
            }
        },
        validateBeforePacket({ caseInput }) {
            if (caseInput.input.factsConfirmed !== true || caseInput.input.authorityReviewed !== true) {
                throw new Error("Complete the facts confirmation and authority review before packet assembly.");
            }
        },
    };
}
const policies = new Map(PRIVATE_OFFICE_RUNTIME_WORKFLOW_IDS.map((workflowId) => [workflowId, createPrivateOfficeRuntimePolicy(workflowId)]));
export function getPrivateOfficeRuntimePolicy(workflowId) {
    return workflowIds.has(workflowId) ? policies.get(workflowId) ?? null : null;
}
