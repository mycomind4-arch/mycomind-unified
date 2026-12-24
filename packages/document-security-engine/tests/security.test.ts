import assert from "node:assert/strict";
import test from "node:test";
import { computeDocumentSha256, normalizeDocumentSource, RegexPiiDetector, createPrivacyReleaseReview, privacyReleaseStatus, assertPrivacyReleaseApproved } from "../src/index.js";
test("document provenance rejects credential-bearing metadata and normalizes local sources", () => {
  const source = normalizeDocumentSource({ kind: "local_upload", role: "primary", sourceId: "upload-1", fileName: "notice.pdf", mimeType: "application/pdf", importedAt: "2026-12-23T00:00:00Z", metadata: { folder: "records" } });
  assert.equal(source.sourceId, "upload-1");
  const librarySource = normalizeDocumentSource({ kind: "mycomind_library", role: "supporting", sourceId: "library-1", provider: "mycomind", fileName: "book.pdf" });
  assert.equal(librarySource.provider, "mycomind");
  assert.throws(() => normalizeDocumentSource({ kind: "local_upload", role: "primary", sourceId: "upload-2", fileName: "x.pdf", metadata: { access_token: "never" } }), /credentials/);
});
test("hashing is deterministic and PII candidates are surfaced with text offsets", async () => {
  const bytes = new TextEncoder().encode("document");
  assert.equal(computeDocumentSha256(bytes), computeDocumentSha256(bytes));
  const findings = await new RegexPiiDetector().detect({ documentId: "doc-1", text: "Contact me at test@example.com or 415-555-0134." });
  assert.ok(findings.some((finding) => finding.kind === "email" && finding.location?.type === "text_range"));
  assert.ok(findings.some((finding) => finding.kind === "phone"));
});
test("privacy release fails closed until every finding has a human decision", () => {
  const sha256 = computeDocumentSha256(new TextEncoder().encode("redacted source"));
  const review = createPrivacyReleaseReview({ documentId: "doc-1", documentSha256: sha256,
    findings: [{ id: "f1", kind: "email", confidence: 0.95, location: { type: "text_range", start: 0, end: 4 } }],
    decisions: [], reviewerId: "owner", reviewedAt: "2026-12-23T00:00:00Z" });
  assert.equal(privacyReleaseStatus(review), "blocked");
  assert.throws(() => assertPrivacyReleaseApproved(review), /blocked/);
  const approved = createPrivacyReleaseReview({ ...review, decisions: [{ findingId: "f1", action: "retain" }] });
  assert.equal(privacyReleaseStatus(approved), "approved");
  assert.doesNotThrow(() => assertPrivacyReleaseApproved(approved));
});
