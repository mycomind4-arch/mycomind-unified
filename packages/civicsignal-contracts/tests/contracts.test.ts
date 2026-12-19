import { describe, expect, it } from "vitest";
import {
  createContradictionCandidate,
  toCanonicalClaim,
  toCanonicalEvidence,
  toCanonicalHypothesis,
  toCanonicalSource,
  toDiscoveryRecord
} from "../src/index.js";

describe("CivicSignal canonical adapters", () => {
  it("preserves Advanced Search observation provenance without promoting it to evidence", () => {
    const result = toDiscoveryRecord({
      id: "obs-1",
      provider: "federal-register-search",
      sourceUrl: "https://example.gov/document/1",
      title: "Proposed rule",
      discoveredAt: "2026-12-17T10:00:00.000Z",
      queryJobId: "job-1",
      sourceType: "government",
      provenance: [{ relation: "derived-from", targetObservationId: "obs-0" }]
    });
    expect(result.sourceUrl).toContain("example.gov");
    expect(result.sourceTypeOriginal).toBe("government");
    expect(result.provenance?.[0].targetObservationId).toBe("obs-0");
  });

  it("preserves source quality dimensions and source lineage", () => {
    const source = toCanonicalSource({
      id: "src-1",
      title: "Agency report",
      sourceType: "GOVERNMENT_RECORD",
      quality: { authority: 0.8, proximity: 0.9, specificity: 0.7, independence: 0.6, transparency: 0.8, recency: 0.9, trackRecord: 0.5 },
      citedBy: ["src-2"],
      cites: ["src-0"],
      isPrimary: true,
      addedBy: "agent-1",
      addedAt: 1_797_500_000
    });
    expect(source.category).toBe("unclassified");
    expect(source.sourceTypeOriginal).toBe("GOVERNMENT_RECORD");
    expect(source.quality?.authority).toBe(0.8);
    expect(source.citesSourceIds).toEqual(["src-0"]);
    expect(source.addedBy).toBe("agent-1");
  });

  it("maps atomic evidence without treating independent confirmation as proof", () => {
    const evidence = toCanonicalEvidence({
      id: "ev-1",
      text: "The filing reports a payment.",
      type: "FINANCIAL_RECORD",
      sourceId: "src-1",
      extractedBy: "analyst-1",
      extractedAt: 1_797_500_000,
      supportsClaimId: "claim-1",
      contradictsClaimId: "claim-2",
      independentConfirmation: true,
      rootSourceIds: ["src-1"]
    });
    expect(evidence.kind).toBe("FINANCIAL_RECORD");
    expect(evidence.lineage.independenceClaim).toBe(true);
    expect(evidence.lineage.rootSourceIds).toEqual(["src-1"]);
    expect(evidence.supportsClaimId).toBe("claim-1");
    expect(evidence.contradictsClaimId).toBe("claim-2");
  });

  it("maps claim support and contradiction links distinctly", () => {
    const claim = toCanonicalClaim({
      id: "claim-1",
      text: "The agency awarded a contract.",
      type: "FACTUAL",
      supportingEvidence: ["ev-1"],
      contradictingEvidence: ["ev-2"],
      status: "UNVERIFIED",
      createdBy: "agent-1",
      createdAt: 1_797_500_000,
      hypothesisId: "hyp-1"
    });
    expect(claim.claimTypeOriginal).toBe("FACTUAL");
    expect(claim.hypothesisId).toBe("hyp-1");
    expect(claim.status).toBe("UNREVIEWED");
    expect(claim.evidence).toEqual([
      { evidenceId: "ev-1", relation: "SUPPORTS" },
      { evidenceId: "ev-2", relation: "CONTRADICTS" }
    ]);
  });

  it("preserves hypothesis unknowns and assumptions", () => {
    const hypothesis = toCanonicalHypothesis({
      id: "hyp-1",
      statement: "The contract was amended.",
      type: "TEMPORAL",
      supportLevel: "INSUFFICIENT_EVIDENCE",
      supportingEvidence: ["ev-1"],
      contradictingEvidence: [],
      claims: ["claim-1"],
      assumptions: ["The amendment record is complete."],
      unknowns: ["Whether a later amendment exists."],
      createdAt: 1_797_500_000,
      expectedEvidence: [{ id: "expected-1", description: "Find the amendment notice.", status: "MISSING" }],
      agentAssessments: [{ agentId: "agent-1", modelId: "model-1", assessment: "UNCERTAIN", reasoning: "The record is incomplete.", timestamp: 1_797_500_050 }],
      iterations: [{ iteration: 1, timestamp: 1_797_500_075, previousSupport: "NONE", newSupport: "INSUFFICIENT_EVIDENCE", reason: "No primary amendment found." }],
      updatedAt: 1_797_500_100
    });
    expect(hypothesis.support).toBe("INSUFFICIENT_EVIDENCE");
    expect(hypothesis.unknowns).toHaveLength(1);
    expect(hypothesis.assumptions).toHaveLength(1);
    expect(hypothesis.hypothesisTypeOriginal).toBe("TEMPORAL");
    expect(hypothesis.expectedEvidence?.[0].status).toBe("MISSING");
    expect(hypothesis.agentAssessments?.[0].assessment).toBe("UNCERTAIN");
    expect(hypothesis.iterations?.[0].reason).toContain("primary amendment");
  });

  it("never auto-confirms an automated contradiction candidate", () => {
    const contradiction = createContradictionCandidate({
      id: "contradiction-1",
      leftId: "claim-1",
      rightId: "ev-2",
      description: "Dates appear inconsistent.",
      detectedAt: "2026-12-17T10:00:00.000Z"
    });
    expect(contradiction.status).toBe("POTENTIAL");
    expect(contradiction.reviewedAt).toBeUndefined();
  });
});
