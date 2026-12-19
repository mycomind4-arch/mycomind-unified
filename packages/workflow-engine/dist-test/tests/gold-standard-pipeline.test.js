import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { GOLD_STANDARD_PIPELINE_STAGES, hasCompleteIntelligence, isGoldStandardPipeline, runGoldStandardPipeline, } from "../src/index.js";
const passed = (stage) => ({ stage: stage, status: "passed", messages: [] });
/** Map from pipeline stage name to DomainPack method name. */
const stageToMethod = {
    security: "security",
    classification: "classify",
    extraction: "extract",
    understand: "understand",
    facts: "facts",
    provenance: "provenance",
    timeline: "timeline",
    deadline: "deadlines",
    requirements: "requirements",
    contradiction: "contradictions",
    findings: "findings",
    discrepancy: "discrepancies",
    evidence: "evidence",
    research: "research",
    risk: "risk",
    strategy: "strategy",
    draft: "draft",
    draftProvenance: "draftProvenance",
    validation: "validation",
    review: "review",
    approval: "approval",
    mailing: "mailing",
    tracking: "tracking",
    proofAudit: "proofAudit",
};
function makePack() {
    const pack = {
        id: "fixture",
        security: async () => passed("security"),
        classify: async () => passed("classification"),
        extract: async () => passed("extraction"),
    };
    for (const stage of GOLD_STANDARD_PIPELINE_STAGES) {
        if (stage === "blockingGate")
            continue;
        const method = stageToMethod[stage];
        if (method && !pack[method]) {
            pack[method] = async () => passed(stage);
        }
    }
    return pack;
}
describe("gold-standard pipeline", () => {
    test("executes the complete lifecycle in canonical order", async () => {
        const result = await runGoldStandardPipeline("fixture", makePack(), { documents: [] });
        assert.equal(result.status, "completed");
        assert.deepEqual(result.stages.map((stage) => stage.stage), GOLD_STANDARD_PIPELINE_STAGES);
        assert.equal(hasCompleteIntelligence(result), true);
        assert.equal(isGoldStandardPipeline(result), true);
    });
    test("blocks before consequential actions when validation fails", async () => {
        const pack = makePack();
        pack.validation = async () => ({ stage: "validation", status: "blocked", messages: ["missing evidence"] });
        const result = await runGoldStandardPipeline("fixture", pack, { documents: [] });
        assert.equal(result.status, "blocked");
        assert.deepEqual(result.stages.map((stage) => stage.stage), [
            ...GOLD_STANDARD_PIPELINE_STAGES.slice(0, 19),
            "blockingGate",
        ]);
    });
    test("rejects adapter stage mismatches", async () => {
        const pack = makePack();
        pack.extract = async () => passed("classification");
        const result = await runGoldStandardPipeline("fixture", pack, { documents: [] });
        assert.equal(result.status, "blocked");
        // The extraction stage should be recorded as failed due to stage mismatch
        const extraction = result.stages.find((s) => s.stage === "extraction");
        assert.equal(extraction?.status, "failed");
        // The blockingGate should be present and blocked (validation never ran)
        const gate = result.stages.find((s) => s.stage === "blockingGate");
        assert.equal(gate?.status, "blocked");
    });
    test("blocks when approval fails", async () => {
        const pack = makePack();
        pack.approval = async () => ({ stage: "approval", status: "blocked", messages: ["human approval required"] });
        const result = await runGoldStandardPipeline("fixture", pack, { documents: [] });
        assert.equal(result.status, "blocked");
        assert.equal(result.stages.at(-1)?.stage, "approval");
        assert.equal(isGoldStandardPipeline(result), false);
    });
});
test("warning in preparation blocks Gold consequential stages", async () => {
    const pack = makePack();
    let mailed = false;
    pack.risk = async () => ({ stage: "risk", status: "warning", messages: ["uncertainty remains"] });
    pack.mailing = async () => { mailed = true; return passed("mailing"); };
    const result = await runGoldStandardPipeline("fixture", pack, { documents: [] });
    assert.equal(result.status, "blocked");
    assert.equal(mailed, false);
});
