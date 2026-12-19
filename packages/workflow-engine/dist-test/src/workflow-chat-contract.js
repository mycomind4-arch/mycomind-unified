export const WORKFLOW_RUNTIME_CHAT_CONTRACT_VERSION = "mailmypdf.workflow-runtime-contract/v1";
export function defineWorkflowRuntimeChatContract(input) {
    return Object.freeze({
        schemaVersion: WORKFLOW_RUNTIME_CHAT_CONTRACT_VERSION,
        sourceDocument: input.sourceDocument,
        inputFields: Object.freeze(input.inputFields.map((field) => Object.freeze({ ...field }))),
        connectorFields: Object.freeze((input.connectorFields ?? []).map((field) => Object.freeze({ ...field }))),
        enforcedGateIds: Object.freeze([...input.enforcedGateIds]),
    });
}
