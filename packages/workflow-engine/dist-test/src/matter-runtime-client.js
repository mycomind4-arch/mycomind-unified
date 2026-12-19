/**
 * Generic HTTP adapter for hosts that expose the shared matter-runtime
 * contract. The workflow itself never imports an app-specific client.
 */
export function createHttpWorkflowMatterClient(input = {}) {
    const base = (input.basePath ?? "/api/workflow-runtime").replace(/\/$/, "");
    const fetchImpl = input.fetchImpl ?? fetch;
    async function request(path, init = {}) {
        const headers = new Headers(init.headers);
        const token = await input.getAccessToken?.();
        if (token)
            headers.set("Authorization", `Bearer ${token}`);
        if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
            headers.set("Content-Type", "application/json");
        }
        const response = await fetchImpl(`${base}${path}`, {
            ...init,
            headers,
            credentials: "include",
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
            throw new Error(typeof payload.error === "string" ? payload.error : `Workflow runtime request failed (${response.status})`);
        }
        return payload;
    }
    return {
        async createMatter(value) {
            const payload = await request("/matters", {
                method: "POST",
                body: JSON.stringify(value),
            });
            return payload.matter;
        },
        async loadMatter(matterId) {
            return request(`/matters/${encodeURIComponent(matterId)}`);
        },
        async uploadDocument(value) {
            const form = new FormData();
            form.append("file", value.file);
            form.append("workflowId", value.workflowId);
            form.append("purpose", value.purpose);
            form.append("consent", "true");
            const payload = await request("/documents", { method: "POST", body: form });
            return payload.document;
        },
        async attachDocument(value) {
            const payload = await request(`/matters/${encodeURIComponent(value.matterId)}/documents`, { method: "POST", body: JSON.stringify(value) });
            return payload.documents;
        },
        async updateDocument(value) {
            const payload = await request(`/matters/${encodeURIComponent(value.matterId)}/documents/${encodeURIComponent(value.documentId)}`, { method: "PATCH", body: JSON.stringify(value) });
            return payload.documents;
        },
        async detachDocument(matterId, documentId) {
            const payload = await request(`/matters/${encodeURIComponent(matterId)}/documents/${encodeURIComponent(documentId)}`, { method: "DELETE" });
            return payload.documents;
        },
        async analyze(matterId) {
            const payload = await request(`/matters/${encodeURIComponent(matterId)}/analysis`, { method: "POST" });
            return payload.analysis;
        },
        async loadAnalysis(matterId) {
            const payload = await request(`/matters/${encodeURIComponent(matterId)}/analysis`);
            return payload.analysis;
        },
        async saveInput(matterId, value) {
            const payload = await request(`/matters/${encodeURIComponent(matterId)}/input`, { method: "POST", body: JSON.stringify(value) });
            return payload.version;
        },
        async loadInput(matterId) {
            const payload = await request(`/matters/${encodeURIComponent(matterId)}/input`);
            return payload.input;
        },
        async generateDraft(matterId) {
            const payload = await request(`/matters/${encodeURIComponent(matterId)}/draft/generate`, { method: "POST" });
            return payload;
        },
        async saveDraft(matterId, bodyText) {
            const payload = await request(`/matters/${encodeURIComponent(matterId)}/draft`, { method: "POST", body: JSON.stringify({ bodyText }) });
            return payload.version;
        },
        async loadDraft(matterId) {
            const payload = await request(`/matters/${encodeURIComponent(matterId)}/draft`);
            return payload.draft;
        },
        async previewPacket(matterId, mailClass) {
            const payload = await request(`/matters/${encodeURIComponent(matterId)}/packet`, { method: "POST", body: JSON.stringify({ mailClass }) });
            return payload.packet;
        },
        async approvePacket(value) {
            return request(`/matters/${encodeURIComponent(value.matterId)}/approval`, {
                method: "POST",
                body: JSON.stringify({
                    expectedPacketSha256: value.preview.packetSha256,
                    expectedTotalCents: value.preview.quote.totalCents,
                    recipient: value.recipient,
                    mailClass: value.mailClass,
                }),
            });
        },
        async loadApproval(matterId) {
            const payload = await request(`/matters/${encodeURIComponent(matterId)}/approval`);
            return payload.approval;
        },
        async loadEvents(matterId) {
            const payload = await request(`/matters/${encodeURIComponent(matterId)}/events`);
            return payload.events;
        },
        async recordUserEvent(matterId, event) {
            const payload = await request(`/matters/${encodeURIComponent(matterId)}/events`, { method: "POST", body: JSON.stringify(event) });
            return payload.event;
        },
        async checkout(value) {
            return request(`/matters/${encodeURIComponent(value.matterId)}/checkout`, {
                method: "POST",
                body: JSON.stringify({ approvalId: value.approvalId, sender: value.sender }),
            });
        },
    };
}
