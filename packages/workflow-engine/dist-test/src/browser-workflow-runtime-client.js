import { createHttpWorkflowMatterClient, } from "./matter-runtime-client.js";
const client = createHttpWorkflowMatterClient({
    basePath: "/api/workflow-runtime",
});
function toCaseDocument(document) {
    return {
        id: document.id,
        document_id: document.documentId,
        role: document.role,
        evidence_kind: document.evidenceKind,
        page_count: document.pageCount,
        included: document.included,
        position: document.position,
        filename: document.filename,
        mime_type: document.mimeType,
        size_bytes: document.sizeBytes,
        security_status: document.securityStatus,
        usable: document.usable,
    };
}
function toCaseDocuments(documents) {
    return documents.map(toCaseDocument);
}
export async function createWorkflowCase(workflowId, verticalId) {
    const matter = await client.createMatter({ workflowId, verticalId });
    return {
        id: matter.id,
        workflow_id: matter.workflowId,
        vertical_id: matter.verticalId,
        status: matter.status,
        created_at: matter.createdAt,
        updated_at: matter.updatedAt,
    };
}
export async function loadWorkflowCase(matterId) {
    const snapshot = await client.loadMatter(matterId);
    return {
        case: snapshot.matter,
        documents: toCaseDocuments(snapshot.documents),
    };
}
export async function uploadSecureWorkflowDocument(input) {
    return client.uploadDocument(input);
}
export async function attachWorkflowDocument(input) {
    const documents = await client.attachDocument({
        matterId: input.caseId,
        documentId: input.documentId,
        role: input.role,
        evidenceKind: input.evidenceKind,
        position: input.position,
    });
    return toCaseDocuments(documents);
}
export async function updateWorkflowDocument(input) {
    const documents = await client.updateDocument({
        matterId: input.caseId,
        documentId: input.documentId,
        included: input.included,
        position: input.position,
    });
    return toCaseDocuments(documents);
}
export async function detachWorkflowDocument(caseId, documentId) {
    return toCaseDocuments(await client.detachDocument(caseId, documentId));
}
export function analyzeWorkflowCase(caseId) {
    return client.analyze(caseId);
}
export function loadWorkflowAnalysis(caseId) {
    return client.loadAnalysis(caseId);
}
export function saveWorkflowInput(caseId, input) {
    return client.saveInput(caseId, input);
}
export function loadWorkflowInput(caseId) {
    return client.loadInput(caseId);
}
export function generateWorkflowDraft(caseId) {
    return client.generateDraft(caseId);
}
export function saveWorkflowDraft(caseId, bodyText) {
    return client.saveDraft(caseId, bodyText);
}
export function loadWorkflowDraft(caseId) {
    return client.loadDraft(caseId);
}
export function previewWorkflowPacket(caseId, mailClass) {
    return client.previewPacket(caseId, mailClass);
}
export function approveWorkflowPacket(input) {
    return client.approvePacket({
        matterId: input.caseId,
        preview: input.preview,
        recipient: input.recipient,
        mailClass: input.mailClass,
    });
}
export function loadWorkflowApproval(caseId) {
    return client.loadApproval(caseId);
}
export function checkoutWorkflowCase(input) {
    return client.checkout({
        matterId: input.caseId,
        approvalId: input.approvalId,
        sender: input.sender,
    });
}
