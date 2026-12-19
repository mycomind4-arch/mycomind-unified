import { getPipeline } from "./pipeline-registry.js";
const STAGE_ORDER = [
    "security", "classification", "extraction", "understand", "facts", "provenance",
    "timeline", "deadline", "requirements", "contradiction", "findings", "discrepancy",
    "evidence", "research", "risk", "strategy", "draft", "draftProvenance", "validation",
    "blockingGate", "review", "approval", "mailing", "tracking", "proofAudit",
];
const CONSEQUENTIAL_STAGES = new Set(["review", "approval", "mailing", "tracking", "proofAudit"]);
const methodFor = {
    security: "security", classification: "classify", extraction: "extract", understand: "understand",
    facts: "facts", provenance: "provenance", timeline: "timeline", deadline: "deadlines",
    requirements: "requirements", contradiction: "contradictions", findings: "findings", discrepancy: "discrepancies",
    evidence: "evidence", research: "research", risk: "risk", strategy: "strategy", draft: "draft",
    draftProvenance: "draftProvenance", validation: "validation", blockingGate: "validation", review: "review",
    approval: "approval", mailing: "mailing", tracking: "tracking", proofAudit: "proofAudit",
};
function method(pack, stage) {
    return pack[methodFor[stage]];
}
export async function runConfiguredPipeline(workflowId, pipelineId, pack, input, enabledOptionalStages = []) {
    const pipeline = getPipeline(pipelineId);
    const active = new Set([
        ...pipeline.requiredStages,
        ...enabledOptionalStages,
    ]);
    const stages = [];
    const push = async (stage) => {
        try {
            const result = await method(pack, stage)(input, stages);
            if (result.stage !== stage) {
                stages.push({ stage, status: "failed", messages: [`Stage contract mismatch: expected ${stage}, received ${result.stage}.`] });
                return false;
            }
            stages.push(result);
            // Fail closed: warnings require resolution before consequential action.
            return result.status === "passed";
        }
        catch (error) {
            stages.push({ stage, status: "failed", messages: [error instanceof Error ? error.message : String(error)] });
            return false;
        }
    };
    // Intelligence/preparation stages must complete before the blocking gate.
    for (const stage of STAGE_ORDER) {
        if (stage === "blockingGate" || CONSEQUENTIAL_STAGES.has(stage) || !active.has(stage))
            continue;
        if (!(await push(stage))) {
            stages.push({
                stage: "blockingGate",
                status: "blocked",
                messages: [`Required stage ${stage} did not pass.`],
            });
            return { workflowId, status: "blocked", stages };
        }
    }
    stages.push({
        stage: "blockingGate",
        status: "passed",
        messages: ["Configured pipeline preparation passed; consequential stages may now proceed through explicit gates."],
    });
    // Consequential stages execute exactly once, and only after the gate.
    for (const stage of ["review", "approval", "mailing", "tracking", "proofAudit"]) {
        if (!active.has(stage))
            continue;
        if (!(await push(stage)))
            return { workflowId, status: "blocked", stages };
    }
    return {
        workflowId,
        status: active.has("review") ? "completed" : "ready_for_review",
        stages,
    };
}
export function configuredPipelineStages(pipelineId, enabledOptionalStages = []) {
    const pipeline = getPipeline(pipelineId);
    return [...new Set([...pipeline.requiredStages, ...enabledOptionalStages])]
        .sort((a, b) => STAGE_ORDER.indexOf(a) - STAGE_ORDER.indexOf(b));
}
