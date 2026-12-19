import assert from "node:assert/strict";
import test from "node:test";
import { configuredPipelineStages } from "../src/configured-pipeline.js";
const noopPack = (stages) => {
    const pack = {};
    for (const stage of stages) {
        const method = stage === "security" ? "security" : stage === "classification" ? "classify" : stage === "extraction" ? "extract" : stage;
        pack[method] = async (_input, _prior) => ({ stage, status: "passed", messages: [] });
    }
    return pack;
};
test("P02 includes its required stages in canonical order", () => {
    const stages = configuredPipelineStages("P02_OFFICIAL_RESPONSE");
    assert.ok(stages.includes("requirements"));
    assert.ok(stages.includes("draftProvenance"));
    assert.ok(stages.indexOf("draft") < stages.indexOf("validation"));
});
test("optional specialist stages can be enabled without changing route identity", () => {
    const stages = configuredPipelineStages("P02_OFFICIAL_RESPONSE", ["contradiction", "discrepancy", "risk"]);
    assert.ok(stages.includes("contradiction"));
    assert.ok(stages.includes("discrepancy"));
    assert.ok(stages.includes("risk"));
});
test("P01 stays lean and does not silently inherit every Gold stage", () => {
    const stages = configuredPipelineStages("P01_CORE_MAIL");
    assert.ok(stages.includes("draft"));
    assert.ok(stages.includes("mailing"));
    assert.equal(stages.includes("research"), false);
    assert.equal(stages.includes("requirements"), false);
});
test("P11 defaults to requirements and findings before validation, gate and review", () => {
    const stages = configuredPipelineStages("P11_SECURED_TRANSACTION");
    assert.deepEqual(stages, ["requirements", "findings", "validation", "blockingGate", "review"]);
    for (const optional of ["research", "approval", "mailing", "tracking", "proofAudit"]) {
        assert.ok(!stages.includes(optional), `${optional} must not be silently enabled`);
    }
});
test("P11 cannot proceed to human review after a failed required basis check", async () => {
    const pack = noopPack(configuredPipelineStages("P11_SECURED_TRANSACTION"));
    pack.requirements = async () => ({
        stage: "requirements", status: "warning", messages: ["Required basis not established"],
    });
    let reviewed = false;
    pack.review = async () => {
        reviewed = true;
        return { stage: "review", status: "passed", messages: [] };
    };
    const { runConfiguredPipeline } = await import("../src/configured-pipeline.js");
    const result = await runConfiguredPipeline("eligibility-test", "P11_SECURED_TRANSACTION", pack, {
        documents: [],
    });
    assert.equal(result.status, "blocked");
    assert.equal(reviewed, false);
    assert.equal(result.stages.at(-1)?.stage, "blockingGate");
});
test("consequential stages run only after blockingGate and exactly once", async () => {
    const calls = [];
    const stages = configuredPipelineStages("P01_CORE_MAIL");
    const pack = noopPack(stages);
    for (const [methodName, stage] of [
        ["security", "security"], ["extract", "extraction"], ["provenance", "provenance"],
        ["draft", "draft"], ["validation", "validation"], ["review", "review"],
        ["mailing", "mailing"], ["tracking", "tracking"], ["proofAudit", "proofAudit"],
    ]) {
        pack[methodName] = async () => {
            calls.push(stage);
            return { stage, status: "passed", messages: [] };
        };
    }
    const { runConfiguredPipeline } = await import("../src/configured-pipeline.js");
    const result = await runConfiguredPipeline("fixture", "P01_CORE_MAIL", pack, { documents: [] });
    assert.equal(result.status, "completed");
    assert.deepEqual(result.stages.map((item) => item.stage), ["security", "extraction", "provenance", "draft", "validation", "blockingGate", "review", "mailing", "tracking", "proofAudit"]);
    for (const stage of ["review", "mailing", "tracking", "proofAudit"]) {
        assert.equal(calls.filter((value) => value === stage).length, 1);
    }
});
test("warning before the gate blocks consequential stages", async () => {
    const stages = configuredPipelineStages("P01_CORE_MAIL");
    const pack = noopPack(stages);
    pack.validation = async () => ({ stage: "validation", status: "warning", messages: ["needs review"] });
    let mailed = false;
    pack.mailing = async () => { mailed = true; return { stage: "mailing", status: "passed", messages: [] }; };
    const { runConfiguredPipeline } = await import("../src/configured-pipeline.js");
    const result = await runConfiguredPipeline("fixture", "P01_CORE_MAIL", pack, { documents: [] });
    assert.equal(result.status, "blocked");
    assert.equal(mailed, false);
    assert.equal(result.stages.at(-1)?.stage, "blockingGate");
});
