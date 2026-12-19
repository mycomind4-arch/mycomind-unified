import type {
  WorkflowMatterAnalysis,
  WorkflowMatterDocument,
} from "../../matter-runtime-client.js";
import type { WorkflowRuntimePolicy } from "../../matter-runtime-server.js";
import { WorkflowRuntimeError } from "../../matter-runtime.js";
import { assertStoredAnalysisReadyForDraft } from "../../runtime-safety.js";
import { defineWorkflowRuntimeChatContract } from "../../workflow-chat-contract.js";

/**
 * Runtime policy for an immigration filing cover letter.
 *
 * The cover letter accompanies a filing; it is not the filing. Drafting is
 * constrained to user-confirmed filing details, and a packet cannot be built
 * unless the filing itself travels in it.
 */

export const IMMIGRATION_COVER_LETTER_WORKFLOW_ID = "immigration-filing-cover-letter";
export const USCIS_RFE_RESPONSE_WORKFLOW_ID = "uscis-rfe-response";
export const I485_RFE_RESPONSE_WORKFLOW_ID = "i-485-rfe-response";
export const H1B_RFE_RESPONSE_WORKFLOW_ID = "h-1b-rfe-response";
export const EB1_RFE_RESPONSE_WORKFLOW_ID = "eb-1-rfe-response";
export const IMMIGRATION_MAIL_VERTICAL_ID = "immigration-mail";

function text(
  value: unknown,
  label: string,
  max: number,
  required = false,
): string {
  if (value === undefined || value === null) {
    if (required) throw new WorkflowRuntimeError(`${label} is required.`, "IMMIGRATION_INPUT_REQUIRED");
    return "";
  }
  if (typeof value !== "string") {
    throw new WorkflowRuntimeError(`${label} must be text.`, "IMMIGRATION_INPUT_INVALID");
  }
  const normalized = value.trim();
  if (required && !normalized) {
    throw new WorkflowRuntimeError(`${label} is required.`, "IMMIGRATION_INPUT_REQUIRED");
  }
  if (normalized.length > max) {
    throw new WorkflowRuntimeError(`${label} is too long.`, "IMMIGRATION_INPUT_TOO_LONG");
  }
  return normalized;
}

function validateCoverLetterAnalysis(analysis: WorkflowMatterAnalysis): void {
  if (!analysis.documentId.trim()) {
    throw new WorkflowRuntimeError("Analysis is not tied to the filing document.", "ANALYSIS_SOURCE_MISSING");
  }
  if (!analysis.result.summary.trim() || analysis.result.summary.length > 20_000) {
    throw new WorkflowRuntimeError("Analysis summary is missing or invalid.", "ANALYSIS_SUMMARY_INVALID");
  }
}

function isCleanIncluded(document: WorkflowMatterDocument): boolean {
  return document.included && document.usable && document.securityStatus === "clean";
}

function assertFilingEnclosed(documents: readonly WorkflowMatterDocument[]): void {
  const enclosed = documents.some(
    (document) =>
      isCleanIncluded(document) &&
      (document.role === "subject_notice" ||
        (document.role === "evidence" && document.evidenceKind === "filing_form")),
  );
  if (!enclosed) {
    throw new WorkflowRuntimeError(
      "Include the filing form or application in the packet: a cover letter must be mailed with the filing it accompanies.",
      "IMMIGRATION_FILING_NOT_ENCLOSED",
    );
  }
}

function validateRfeAnalysis(analysis: WorkflowMatterAnalysis): void {
  if (!analysis.documentId.trim()) {
    throw new WorkflowRuntimeError("Analysis is not tied to the RFE notice.", "ANALYSIS_SOURCE_MISSING");
  }
  if (!analysis.result.summary.trim() || analysis.result.summary.length > 20_000) {
    throw new WorkflowRuntimeError("RFE analysis summary is missing or invalid.", "ANALYSIS_SUMMARY_INVALID");
  }
}

function assertRfeDocumentsReady(documents: readonly WorkflowMatterDocument[]): void {
  const notice = documents.find((document) => document.role === "subject_notice");
  if (!notice || !isCleanIncluded(notice)) {
    throw new WorkflowRuntimeError(
      "Include the clean RFE notice before drafting or assembling the response packet.",
      "IMMIGRATION_RFE_NOTICE_REQUIRED",
    );
  }
  const blocked = documents.some(
    (document) => document.role === "evidence" && document.included && !isCleanIncluded(document),
  );
  if (blocked) {
    throw new WorkflowRuntimeError(
      "Every included RFE exhibit must pass security checks before it can be used.",
      "IMMIGRATION_EVIDENCE_NOT_READY",
    );
  }
}

export const immigrationFilingCoverLetterRuntimePolicy: WorkflowRuntimePolicy = Object.freeze({
  validateMatter(input) {
    if (
      input.workflowId !== IMMIGRATION_COVER_LETTER_WORKFLOW_ID ||
      input.verticalId !== IMMIGRATION_MAIL_VERTICAL_ID
    ) {
      throw new WorkflowRuntimeError(
        "Matter identity does not match the immigration filing cover letter workflow.",
        "WORKFLOW_IDENTITY_MISMATCH",
      );
    }
  },

  validateAnalysis: validateCoverLetterAnalysis,

  validateInput(input, analysis) {
    if (!analysis) {
      throw new WorkflowRuntimeError(
        "Analyze the filing document before confirming filing details.",
        "ANALYSIS_REQUIRED",
      );
    }
    return {
      applicantName: text(input.applicantName, "Applicant or beneficiary name", 200, true),
      petitionerName: text(input.petitionerName, "Petitioner name", 200),
      filingType: text(input.filingType, "Filing type", 300, true),
      formNumbers: text(input.formNumbers, "Form number(s)", 300, true),
      receiptOrANumber: text(input.receiptOrANumber, "Receipt or A-number", 100),
      filingPurpose: text(input.filingPurpose, "Purpose of this filing", 4_000, true),
      specialInstructions: text(input.specialInstructions, "Special instructions", 4_000),
    };
  },

  validateDocumentsBeforeDraft(documents, analysis) {
    assertStoredAnalysisReadyForDraft(analysis, documents);
  },

  validateDocumentsBeforePacket(documents, analysis) {
    assertStoredAnalysisReadyForDraft(analysis, documents);
    assertFilingEnclosed(documents);
  },
} satisfies WorkflowRuntimePolicy);

export const uscisRfeResponseRuntimePolicy: WorkflowRuntimePolicy = Object.freeze({
  chatContract: defineWorkflowRuntimeChatContract({
    sourceDocument: "required",
    inputFields: [
      { id: "applicant-name", required: true },
      { id: "petitioner-name", required: false },
      { id: "form-number", required: true },
      { id: "receipt-number", required: false },
      { id: "response-position", required: true },
      { id: "confirmed-facts", required: true },
      { id: "facts-confirmed", required: true },
      { id: "authority-reviewed", required: true },
    ],
    connectorFields: [{ id: "recipient-address", required: true, toolName: "preview_packet", argumentName: "recipient" }],
    enforcedGateIds: ["source-notice-ready", "facts-confirmed", "authority-grounding", "exact-packet-review", "mailing-authorization"],
  }),
  validateMatter(input) {
    if (![USCIS_RFE_RESPONSE_WORKFLOW_ID, I485_RFE_RESPONSE_WORKFLOW_ID, H1B_RFE_RESPONSE_WORKFLOW_ID, EB1_RFE_RESPONSE_WORKFLOW_ID].includes(input.workflowId) || input.verticalId !== IMMIGRATION_MAIL_VERTICAL_ID) {
      throw new WorkflowRuntimeError("Matter identity does not match the USCIS RFE response workflow.", "WORKFLOW_IDENTITY_MISMATCH");
    }
  },
  validateAnalysis: validateRfeAnalysis,
  validateInput(input, analysis) {
    if (!analysis) throw new WorkflowRuntimeError("Analyze the RFE notice before confirming response details.", "ANALYSIS_REQUIRED");
    return {
      applicantName: text(input.applicantName, "Applicant or beneficiary name", 200, true),
      petitionerName: text(input.petitionerName, "Petitioner name", 200),
      formNumber: text(input.formNumber, "Form number", 100, true),
      receiptNumber: text(input.receiptNumber, "Receipt number", 100),
      responsePosition: text(input.responsePosition, "Response position", 1_000, true),
      confirmedFacts: text(input.confirmedFacts, "Confirmed facts", 16_000, true),
      factsConfirmed: input.factsConfirmed === true,
      authorityReviewed: input.authorityReviewed === true,
    };
  },
  validateDocumentsBeforeDraft(documents, analysis) {
    assertStoredAnalysisReadyForDraft(analysis, documents);
    assertRfeDocumentsReady(documents);
  },
  validateDocumentsBeforePacket(documents, analysis) {
    assertStoredAnalysisReadyForDraft(analysis, documents);
    assertRfeDocumentsReady(documents);
  },
  validateBeforeDraft({ caseInput }) {
    if (caseInput.input.factsConfirmed !== true || caseInput.input.authorityReviewed !== true) {
      throw new WorkflowRuntimeError("Confirm the facts and review the current USCIS instructions before drafting.", "IMMIGRATION_CONFIRMATIONS_REQUIRED");
    }
  },
  validateBeforePacket({ caseInput }) {
    if (caseInput.input.factsConfirmed !== true || caseInput.input.authorityReviewed !== true) {
      throw new WorkflowRuntimeError("Confirm the facts and review the current USCIS instructions before packet assembly.", "IMMIGRATION_CONFIRMATIONS_REQUIRED");
    }
  },
} satisfies WorkflowRuntimePolicy);

export function getImmigrationRuntimePolicy(workflowId: string): WorkflowRuntimePolicy | null {
  if (workflowId === IMMIGRATION_COVER_LETTER_WORKFLOW_ID) return immigrationFilingCoverLetterRuntimePolicy;
  if ([USCIS_RFE_RESPONSE_WORKFLOW_ID, I485_RFE_RESPONSE_WORKFLOW_ID, H1B_RFE_RESPONSE_WORKFLOW_ID, EB1_RFE_RESPONSE_WORKFLOW_ID].includes(workflowId)) return uscisRfeResponseRuntimePolicy;
  return null;
}
