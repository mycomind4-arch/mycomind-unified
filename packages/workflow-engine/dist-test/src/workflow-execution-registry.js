import { WORKFLOW_REGISTRY } from "./canonical-workflow-registry.js";
export const WORKFLOW_EXECUTION_REGISTRY = Object.freeze(WORKFLOW_REGISTRY.map((workflow) => Object.freeze({
    sectionId: workflow.sectionId,
    workflowId: workflow.slug,
    topLevelPath: workflow.topLevelPath,
    publicHref: workflow.publicHref,
    workspaceHref: workflow.workspaceHref,
    executionStatus: workflow.execution ? "executable" : "not-connected",
    executionHref: workflow.executionHref,
})));
export const WORKFLOW_EXECUTION_REGISTRY_COUNT = WORKFLOW_EXECUTION_REGISTRY.length;
export function workflowExecutionRecord(sectionId, workflowId) {
    return WORKFLOW_EXECUTION_REGISTRY.find((record) => record.sectionId === sectionId && record.workflowId === workflowId);
}
export function workflowExecutionRecordForPath(workspaceHref) {
    return WORKFLOW_EXECUTION_REGISTRY.find((record) => record.workspaceHref === workspaceHref);
}
export function isWorkflowExecutable(sectionId, workflowId) {
    return workflowExecutionRecord(sectionId, workflowId)?.executionStatus === "executable";
}
