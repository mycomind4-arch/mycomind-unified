import assert from "node:assert/strict";
import test from "node:test";
import { createWorkflowRuntimeRequestHandler, } from "../src/index.js";
class MemoryStore {
    matters = new Map();
    analyses = new Map();
    inputs = new Map();
    drafts = new Map();
    approvals = new Map();
    events = new Map();
    async createMatter(input) {
        const matter = {
            id: `matter-${this.matters.size + 1}`,
            workflowId: input.workflowId,
            verticalId: input.verticalId,
            status: "active",
            createdAt: input.createdAt,
            updatedAt: input.createdAt,
        };
        this.matters.set(matter.id, { ownerId: input.ownerId, snapshot: { matter, documents: [] } });
        return matter;
    }
    async loadMatter(ownerId, matterId) {
        const row = this.matters.get(matterId);
        return row?.ownerId === ownerId ? row.snapshot : null;
    }
    async replaceDocuments(ownerId, matterId, documents) {
        const row = this.matters.get(matterId);
        if (!row || row.ownerId !== ownerId)
            throw new Error("Matter not found");
        row.snapshot = { ...row.snapshot, documents: [...documents] };
        return row.snapshot.documents;
    }
    async saveAnalysis(ownerId, matterId, analysis) {
        if (!(await this.loadMatter(ownerId, matterId)))
            throw new Error("Matter not found");
        this.analyses.set(matterId, analysis);
    }
    async loadAnalysis(ownerId, matterId) {
        return (await this.loadMatter(ownerId, matterId)) ? this.analyses.get(matterId) ?? null : null;
    }
    async saveInput(ownerId, matterId, input) {
        if (!(await this.loadMatter(ownerId, matterId)))
            throw new Error("Matter not found");
        const previous = this.inputs.get(matterId);
        const stored = { version: (previous?.version ?? 0) + 1, input, createdAt: "2026-09-17T00:00:00.000Z" };
        this.inputs.set(matterId, stored);
        return stored;
    }
    async loadInput(ownerId, matterId) {
        return (await this.loadMatter(ownerId, matterId)) ? this.inputs.get(matterId) ?? null : null;
    }
    async saveDraft(ownerId, matterId, input) {
        if (!(await this.loadMatter(ownerId, matterId)))
            throw new Error("Matter not found");
        const previous = this.drafts.get(matterId);
        const stored = {
            version: (previous?.version ?? 0) + 1,
            bodyText: input.bodyText,
            basis: input.basis,
            createdAt: "2026-09-17T00:00:00.000Z",
        };
        this.drafts.set(matterId, stored);
        return stored;
    }
    async loadDraft(ownerId, matterId) {
        return (await this.loadMatter(ownerId, matterId)) ? this.drafts.get(matterId) ?? null : null;
    }
    async saveApproval(ownerId, matterId, approval) {
        if (!(await this.loadMatter(ownerId, matterId)))
            throw new Error("Matter not found");
        this.approvals.set(matterId, approval);
    }
    async loadApproval(ownerId, matterId) {
        return (await this.loadMatter(ownerId, matterId)) ? this.approvals.get(matterId) ?? null : null;
    }
    async appendEvent(ownerId, matterId, event) {
        if (!(await this.loadMatter(ownerId, matterId)))
            throw new Error("Matter not found");
        this.events.set(matterId, [...(this.events.get(matterId) ?? []), event]);
    }
    async loadEvents(ownerId, matterId) {
        return (await this.loadMatter(ownerId, matterId)) ? this.events.get(matterId) ?? [] : [];
    }
}
const policy = {
    validateMatter(input) {
        if (input.workflowId !== "test-workflow" || input.verticalId !== "test-vertical")
            throw new Error("wrong workflow");
    },
    validateAnalysis(analysis) {
        if (analysis.result.workflowDetails?.appealStage !== "reconsideration")
            throw new Error("wrong appeal stage");
    },
    validateInput(input) {
        if (typeof input.reason !== "string" || !input.reason.trim())
            throw new Error("reason required");
        return { reason: input.reason.trim() };
    },
    validateDocumentsBeforePacket(documents) {
        if (!documents.some((document) => document.evidenceKind === "required-form" && document.included && document.usable)) {
            throw new Error("required form missing");
        }
    },
    validateUserEvent({ event }) {
        if (event.type !== "user_note")
            throw new Error("event type is not user-recordable");
        if (typeof event.occurredOn !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(event.occurredOn)) {
            throw new Error("event date is invalid");
        }
        return {
            type: "user_note",
            occurredOn: event.occurredOn,
            data: { note: typeof event.note === "string" ? event.note : "" },
        };
    },
};
function dependencies() {
    const store = new MemoryStore();
    const docs = new Map();
    const checkoutCalls = { count: 0 };
    let idCounter = 0;
    return {
        checkoutCalls,
        store,
        now: () => "2026-09-17T00:00:00.000Z",
        id: () => `id-${++idCounter}`,
        authenticate: async (request) => {
            const authorization = request.headers.get("authorization");
            if (authorization === "Bearer test")
                return { id: "user-1", scopes: ["ai:execute"] };
            if (authorization === "Bearer other")
                return { id: "user-2", scopes: ["ai:execute"] };
            return null;
        },
        policyFor: (workflowId) => workflowId === "test-workflow" ? policy : null,
        documents: {
            async upload({ actor, file, consent }) {
                if (!consent)
                    throw new Error("consent required");
                const id = `doc-${docs.size + 1}`;
                docs.set(id, { ownerId: actor.id, filename: file.name, securityStatus: "clean", usable: true });
                return { id, filename: file.name, sizeBytes: file.size, securityStatus: "clean" };
            },
            async describe({ actor, documentId }) {
                const document = docs.get(documentId);
                if (!document || document.ownerId !== actor.id)
                    throw new Error("document not found");
                return {
                    filename: document.filename,
                    mimeType: "application/pdf",
                    sizeBytes: 10,
                    pageCount: 1,
                    securityStatus: document.securityStatus,
                    usable: document.usable,
                };
            },
        },
        intelligence: {
            async analyze({ source }) {
                return {
                    documentId: source.documentId,
                    model: "mock-claude",
                    result: {
                        decision: "Denied",
                        issuer: "Agency",
                        referenceNumber: "REF-1",
                        decisionDate: "2026-09-01",
                        deadline: "60 days",
                        confidence: "high",
                        summary: "The claim was denied.",
                        reasons: ["Reason one"],
                        missingInformation: [],
                        suggestedEvidence: [],
                        promptInjectionObserved: false,
                        workflowDetails: { appealStage: "reconsideration" },
                    },
                };
            },
            async generateDraft() {
                return {
                    bodyText: "Re: Appeal\n\nDear Sir or Madam:\n\nThis is the generated test response.\n\nSincerely,\nTest User",
                    model: "mock-claude",
                    validation: {
                        findings: [],
                        passed: true,
                        errors: 0,
                        warnings: 0,
                        blocks: 0,
                    },
                    strategy: {
                        position: "disagree_some",
                        issues: [],
                        evidenceToInclude: [],
                        explanations: [],
                        requestedActions: ["Keep copies of all documents submitted."],
                        supportingSourceIds: ["irs.cp2000-series"],
                        riskFlags: [],
                        unresolvedIssues: [],
                        confidence: "medium",
                    },
                };
            },
        },
        packet: {
            async preview({ documents }) {
                return {
                    packetSha256: "a".repeat(64),
                    responsePages: 1,
                    supportingPages: documents.length,
                    manifest: documents.map((document) => ({
                        documentId: document.documentId,
                        role: document.role,
                        evidenceKind: document.evidenceKind,
                        filename: document.filename,
                        sha256: "b".repeat(64),
                        pageCount: document.pageCount ?? 1,
                    })),
                    quote: { totalCents: 1499 },
                };
            },
        },
        checkout: {
            async checkout({ approval }) {
                checkoutCalls.count += 1;
                return {
                    checkoutUrl: "https://checkout.example/session",
                    orderId: "order-1",
                    packetSha256: approval.packetSha256,
                    totalCents: approval.totalCents,
                };
            },
        },
    };
}
function requestAs(token, path, init = {}) {
    const headers = new Headers(init.headers);
    headers.set("authorization", `Bearer ${token}`);
    return new Request(`https://example.test/api/workflow-runtime${path}`, { ...init, headers });
}
function request(path, init = {}) {
    return requestAs("test", path, init);
}
async function body(response) {
    return response.json();
}
test("shared runtime requires authentication", async () => {
    const deps = dependencies();
    const handle = createWorkflowRuntimeRequestHandler(deps);
    const response = await handle(new Request("https://example.test/api/workflow-runtime/matters"));
    assert.equal(response.status, 401);
});
test("runtime responses disable caching and MIME sniffing", async () => {
    const deps = dependencies();
    const handle = createWorkflowRuntimeRequestHandler(deps);
    const response = await handle(new Request("https://example.test/api/workflow-runtime/matters"));
    assert.equal(response.headers.get("cache-control"), "no-store, max-age=0");
    assert.equal(response.headers.get("x-content-type-options"), "nosniff");
    assert.equal(response.headers.get("referrer-policy"), "no-referrer");
});
test("runtime rejects oversized JSON before invoking workflow policy or persistence", async () => {
    const deps = dependencies();
    const handle = createWorkflowRuntimeRequestHandler(deps, { maxJsonBytes: 64 });
    const response = await handle(request("/matters", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
            workflowId: "test-workflow",
            verticalId: "test-vertical",
            padding: "x".repeat(256),
        }),
    }));
    assert.equal(response.status, 413);
    assert.equal(deps.store.matters.size, 0);
});
test("runtime rejects oversized multipart uploads before the document gateway", async () => {
    const deps = dependencies();
    const handle = createWorkflowRuntimeRequestHandler(deps, { maxMultipartBytes: 256 });
    const form = new FormData();
    form.append("file", new File(["x".repeat(1024)], "large.pdf", { type: "application/pdf" }));
    form.append("workflowId", "test-workflow");
    form.append("purpose", "source_notice");
    form.append("consent", "true");
    // Exercise wire bytes, as the server receives them. Cancelling Node's lazy
    // FormData encoder mid-yield causes an unrelated Undici unhandled rejection.
    const encoded = new Response(form);
    const response = await handle(request("/documents", {
        method: "POST", headers: encoded.headers, body: await encoded.arrayBuffer(),
    }));
    assert.equal(response.status, 413);
});
test("another authenticated user cannot load a matter they do not own", async () => {
    const deps = dependencies();
    const handle = createWorkflowRuntimeRequestHandler(deps);
    const created = await handle(request("/matters", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ workflowId: "test-workflow", verticalId: "test-vertical" }),
    }));
    const matterId = (await body(created)).matter.id;
    const response = await handle(requestAs("other", `/matters/${matterId}`));
    assert.equal(response.status, 404);
    assert.match((await body(response)).error, /not found/i);
});
test("another authenticated user cannot attach a document they do not own", async () => {
    const deps = dependencies();
    const handle = createWorkflowRuntimeRequestHandler(deps);
    const upload = new FormData();
    upload.append("file", new File(["%PDF-test"], "private.pdf", { type: "application/pdf" }));
    upload.append("workflowId", "test-workflow");
    upload.append("purpose", "source_notice");
    upload.append("consent", "true");
    const uploaded = await handle(request("/documents", { method: "POST", body: upload }));
    const documentId = (await body(uploaded)).document.id;
    const created = await handle(requestAs("other", "/matters", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ workflowId: "test-workflow", verticalId: "test-vertical" }),
    }));
    const matterId = (await body(created)).matter.id;
    const response = await handle(requestAs("other", `/matters/${matterId}/documents`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ documentId, role: "subject_notice" }),
    }));
    assert.equal(response.status, 404);
    assert.deepEqual(await body(response), { error: "Document not found" });
});
test("shared runtime exposes workflow state gates as conflicts instead of server failures", async () => {
    const deps = dependencies();
    const handle = createWorkflowRuntimeRequestHandler(deps);
    const created = await handle(request("/matters", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ workflowId: "test-workflow", verticalId: "test-vertical" }),
    }));
    const matterId = (await body(created)).matter.id;
    await deps.store.saveInput("user-1", matterId, { reason: "I disagree." });
    const response = await handle(request(`/matters/${matterId}/draft/generate`, { method: "POST" }));
    assert.equal(response.status, 409);
    const payload = await body(response);
    assert.equal(payload.code, "SOURCE_DOCUMENT_MISSING");
    assert.match(payload.error, /source decision notice/i);
});
test("shared runtime drives matter -> source -> analysis -> facts -> draft -> forms -> approval -> checkout", async () => {
    const deps = dependencies();
    const handle = createWorkflowRuntimeRequestHandler(deps);
    let response = await handle(request("/matters", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ workflowId: "test-workflow", verticalId: "test-vertical" }),
    }));
    assert.equal(response.status, 201);
    const matterId = (await body(response)).matter.id;
    const sourceForm = new FormData();
    sourceForm.append("file", new File(["%PDF-test"], "decision.pdf", { type: "application/pdf" }));
    sourceForm.append("workflowId", "test-workflow");
    sourceForm.append("purpose", "source_notice");
    sourceForm.append("consent", "true");
    response = await handle(request("/documents", { method: "POST", body: sourceForm }));
    const sourceId = (await body(response)).document.id;
    response = await handle(request(`/matters/${matterId}/documents`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ documentId: sourceId, role: "subject_notice", position: 0 }),
    }));
    assert.equal(response.status, 200);
    response = await handle(request(`/matters/${matterId}/analysis`, { method: "POST" }));
    assert.equal(response.status, 200);
    assert.equal((await body(response)).analysis.version, 1);
    response = await handle(request(`/matters/${matterId}/input`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ reason: "I disagree with the decision." }),
    }));
    assert.equal(response.status, 200);
    response = await handle(request(`/matters/${matterId}/draft/generate`, { method: "POST" }));
    const generatedPayload = await body(response);
    const generated = generatedPayload.bodyText;
    assert.match(generated, /Dear Sir or Madam/);
    assert.deepEqual(generatedPayload.validation, {
        findings: [],
        passed: true,
        errors: 0,
        warnings: 0,
        blocks: 0,
    });
    assert.equal(generatedPayload.strategy?.position, "disagree_some");
    response = await handle(request(`/matters/${matterId}/draft`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ bodyText: generated }),
    }));
    assert.equal(response.status, 200);
    const formData = new FormData();
    formData.append("file", new File(["%PDF-form"], "required-form.pdf", { type: "application/pdf" }));
    formData.append("workflowId", "test-workflow");
    formData.append("purpose", "required_form");
    formData.append("consent", "true");
    response = await handle(request("/documents", { method: "POST", body: formData }));
    const formId = (await body(response)).document.id;
    response = await handle(request(`/matters/${matterId}/documents`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ documentId: formId, role: "evidence", evidenceKind: "required-form", position: 1 }),
    }));
    assert.equal(response.status, 200);
    // The evidence set changed after the first draft save, so review/save the
    // same draft again to bind it to the final current document state.
    response = await handle(request(`/matters/${matterId}/draft`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ bodyText: generated }),
    }));
    assert.equal(response.status, 200);
    response = await handle(request(`/matters/${matterId}/packet`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mailClass: "certified" }),
    }));
    assert.equal(response.status, 200);
    const preview = (await body(response)).packet;
    assert.equal(preview.packetSha256, "a".repeat(64));
    response = await handle(request(`/matters/${matterId}/approval`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
            expectedPacketSha256: preview.packetSha256,
            expectedTotalCents: preview.quote.totalCents,
            mailClass: "certified",
            recipient: { name: "Agency", line1: "1 Main St", city: "Town", state: "CA", postal: "95501" },
        }),
    }));
    assert.equal(response.status, 200);
    const approvalId = (await body(response)).approvalId;
    response = await handle(request(`/matters/${matterId}/checkout`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
            approvalId,
            sender: { name: "Test User", line1: "2 Main St", city: "Town", state: "CA", postal: "95502" },
        }),
    }));
    assert.equal(response.status, 200);
    assert.equal((await body(response)).orderId, "order-1");
    assert.equal(deps.checkoutCalls.count, 1);
});
test("shared runtime refuses approval when packet changed after preview", async () => {
    const deps = dependencies();
    let packetCalls = 0;
    deps.packet.preview = async () => ({
        packetSha256: (packetCalls++ === 0 ? "a" : "b").repeat(64),
        responsePages: 1,
        supportingPages: 1,
        manifest: [],
        quote: { totalCents: 1499 },
    });
    const handle = createWorkflowRuntimeRequestHandler(deps);
    const created = await handle(request("/matters", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ workflowId: "test-workflow", verticalId: "test-vertical" }),
    }));
    const matterId = (await body(created)).matter.id;
    // Seed the minimum safe state directly; the test target is immutable packet approval.
    const row = deps.store.matters.get(matterId);
    row.snapshot.documents = [
        {
            id: "source-link", documentId: "source", role: "subject_notice", evidenceKind: null,
            pageCount: 1, included: false, position: 0, filename: "source.pdf", mimeType: "application/pdf",
            sizeBytes: 10, securityStatus: "clean", usable: true,
        },
        {
            id: "form-link", documentId: "form", role: "evidence", evidenceKind: "required-form",
            pageCount: 1, included: true, position: 1, filename: "form.pdf", mimeType: "application/pdf",
            sizeBytes: 10, securityStatus: "clean", usable: true,
        },
    ];
    await deps.store.saveAnalysis("user-1", matterId, {
        version: 1, documentId: "source", model: "mock", createdAt: "2026-09-17T00:00:00.000Z",
        result: {
            decision: "Denied", issuer: "Agency", referenceNumber: null, decisionDate: null, deadline: null,
            confidence: "high", summary: "Denied", reasons: [], missingInformation: [], suggestedEvidence: [],
            promptInjectionObserved: false, workflowDetails: { appealStage: "reconsideration" },
        },
    });
    let seededResponse = await handle(request(`/matters/${matterId}/input`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ reason: "Seeded immutable packet test." }),
    }));
    assert.equal(seededResponse.status, 200);
    seededResponse = await handle(request(`/matters/${matterId}/draft`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ bodyText: "Saved draft" }),
    }));
    assert.equal(seededResponse.status, 200);
    const previewResponse = await handle(request(`/matters/${matterId}/packet`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mailClass: "certified" }),
    }));
    const preview = (await body(previewResponse)).packet;
    const approvalResponse = await handle(request(`/matters/${matterId}/approval`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
            expectedPacketSha256: preview.packetSha256,
            expectedTotalCents: preview.quote.totalCents,
            mailClass: "certified",
            recipient: { name: "Agency", line1: "1 Main St", city: "Town", state: "CA", postal: "95501" },
        }),
    }));
    assert.equal(approvalResponse.status, 409);
    assert.match((await body(approvalResponse)).error, /changed after preview/i);
});
test("shared runtime blocks packet construction when saved draft basis is stale or missing", async () => {
    const deps = dependencies();
    const handle = createWorkflowRuntimeRequestHandler(deps);
    const created = await handle(request("/matters", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ workflowId: "test-workflow", verticalId: "test-vertical" }),
    }));
    const matterId = (await body(created)).matter.id;
    const row = deps.store.matters.get(matterId);
    row.snapshot.documents = [
        {
            id: "source-link", documentId: "source", role: "subject_notice", evidenceKind: null,
            pageCount: 1, included: false, position: 0, filename: "source.pdf", mimeType: "application/pdf",
            sizeBytes: 10, securityStatus: "clean", usable: true,
        },
        {
            id: "form-link", documentId: "form", role: "evidence", evidenceKind: "required-form",
            pageCount: 1, included: true, position: 1, filename: "form.pdf", mimeType: "application/pdf",
            sizeBytes: 10, securityStatus: "clean", usable: true,
        },
    ];
    await deps.store.saveAnalysis("user-1", matterId, {
        version: 1, documentId: "source", model: "mock", createdAt: "2026-09-17T00:00:00.000Z",
        result: {
            decision: "Denied", issuer: "Agency", referenceNumber: null, decisionDate: null, deadline: null,
            confidence: "high", summary: "Denied", reasons: [], missingInformation: [], suggestedEvidence: [],
            promptInjectionObserved: false, workflowDetails: { appealStage: "reconsideration" },
        },
    });
    let response = await handle(request(`/matters/${matterId}/input`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ reason: "Original reviewed facts." }),
    }));
    assert.equal(response.status, 200);
    response = await handle(request(`/matters/${matterId}/draft`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ bodyText: "Reviewed saved draft." }),
    }));
    assert.equal(response.status, 200);
    response = await handle(request(`/matters/${matterId}/input`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ reason: "Changed facts after draft review." }),
    }));
    assert.equal(response.status, 200);
    response = await handle(request(`/matters/${matterId}/packet`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mailClass: "certified" }),
    }));
    assert.equal(response.status, 409);
    let payload = await body(response);
    assert.equal(payload.code, "DRAFT_BASIS_STALE");
    const currentDraft = deps.store.drafts.get(matterId);
    deps.store.drafts.set(matterId, {
        version: currentDraft.version + 1,
        bodyText: currentDraft.bodyText,
        createdAt: currentDraft.createdAt,
    });
    response = await handle(request(`/matters/${matterId}/packet`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mailClass: "certified" }),
    }));
    assert.equal(response.status, 409);
    payload = await body(response);
    assert.equal(payload.code, "DRAFT_BASIS_MISSING");
});
test("shared runtime persists only policy-approved user events", async () => {
    const deps = dependencies();
    const handle = createWorkflowRuntimeRequestHandler(deps);
    const created = await handle(request("/matters", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ workflowId: "test-workflow", verticalId: "test-vertical" }),
    }));
    const matterId = (await body(created)).matter.id;
    let response = await handle(request(`/matters/${matterId}/events`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
            type: "provider_sent",
            occurredOn: "2026-09-17",
        }),
    }));
    assert.equal(response.status, 500);
    assert.match((await body(response)).error, /not user-recordable/i);
    response = await handle(request(`/matters/${matterId}/events`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
            type: "user_note",
            occurredOn: "2026-09-17",
            note: "Observed and confirmed by the matter owner.",
        }),
    }));
    assert.equal(response.status, 201);
    const createdEvent = (await body(response)).event;
    assert.equal(createdEvent.type, "user_note");
    assert.equal(createdEvent.source, "user");
    response = await handle(request(`/matters/${matterId}/events`));
    assert.equal(response.status, 200);
    const events = (await body(response)).events;
    assert.equal(events.length, 1);
    assert.equal(events[0].data.note, "Observed and confirmed by the matter owner.");
});
test("shared runtime refuses a packet and an approval while the draft still has placeholders", async () => {
    const deps = dependencies();
    const handle = createWorkflowRuntimeRequestHandler(deps);
    let response = await handle(request("/matters", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ workflowId: "test-workflow", verticalId: "test-vertical" }),
    }));
    const matterId = (await body(response)).matter.id;
    const sourceForm = new FormData();
    sourceForm.append("file", new File(["%PDF-test"], "decision.pdf", { type: "application/pdf" }));
    sourceForm.append("workflowId", "test-workflow");
    sourceForm.append("purpose", "source_notice");
    sourceForm.append("consent", "true");
    response = await handle(request("/documents", { method: "POST", body: sourceForm }));
    const sourceId = (await body(response)).document.id;
    await handle(request(`/matters/${matterId}/documents`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ documentId: sourceId, role: "subject_notice", position: 0 }),
    }));
    await handle(request(`/matters/${matterId}/analysis`, { method: "POST" }));
    await handle(request(`/matters/${matterId}/input`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ reason: "I disagree with the decision." }),
    }));
    const formData = new FormData();
    formData.append("file", new File(["%PDF-form"], "required-form.pdf", { type: "application/pdf" }));
    formData.append("workflowId", "test-workflow");
    formData.append("purpose", "required_form");
    formData.append("consent", "true");
    response = await handle(request("/documents", { method: "POST", body: formData }));
    const formId = (await body(response)).document.id;
    await handle(request(`/matters/${matterId}/documents`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ documentId: formId, role: "evidence", evidenceKind: "required-form", position: 1 }),
    }));
    const unresolved = "Dear Sir or Madam,\n\nRe: [NOTICE NUMBER]\n\nSincerely,\n[Your Name]";
    response = await handle(request(`/matters/${matterId}/draft`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ bodyText: unresolved }),
    }));
    assert.equal(response.status, 200, "saving a working draft stays allowed");
    response = await handle(request(`/matters/${matterId}/packet`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mailClass: "certified" }),
    }));
    const packetPayload = await body(response);
    assert.equal(response.status, 409, JSON.stringify(packetPayload));
    assert.match(packetPayload.error, /\[NOTICE NUMBER\], \[Your Name\]/);
    response = await handle(request(`/matters/${matterId}/approval`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
            expectedPacketSha256: "a".repeat(64),
            expectedTotalCents: 0,
            mailClass: "certified",
            recipient: { name: "Agency", line1: "1 Main St", city: "Town", state: "CA", postal: "95501" },
        }),
    }));
    assert.equal(response.status, 409);
    assert.match((await body(response)).error, /placeholders/i);
    response = await handle(request(`/matters/${matterId}/draft`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ bodyText: "Dear Sir or Madam,\n\nRe: CP14\n\nSincerely,\nJane Doe" }),
    }));
    assert.equal(response.status, 200);
    response = await handle(request(`/matters/${matterId}/packet`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mailClass: "certified" }),
    }));
    assert.equal(response.status, 200, "a resolved draft builds a packet normally");
});
