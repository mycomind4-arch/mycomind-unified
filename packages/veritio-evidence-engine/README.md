# Veritio Evidence Engine

A standalone TypeScript extraction of Veritio's protocol-first audit and evidence
chain SDK. It provides canonical JSON, SHA-256 hash-chained audit records,
evidence graph edges, chain verification, evidence commits, provenance helpers,
risk metadata helpers, retention checkpoints, and portable export-bundle tools.

## Run

Requires Node.js 20+.

    npm install
    npm test

## Example

    import {
      MemoryAuditStore,
      createAuditRecorder,
      verifyAuditRecords,
    } from "./dist/index.js";

    const store = new MemoryAuditStore();
    const recorder = createAuditRecorder({ store });

    await recorder.record({
      actor: { type: "user", id: "reviewer-1" },
      action: "case.document.uploaded",
      target: { type: "document", id: "notice-1" },
      scope: { tenantId: "case-123" },
      metadata: { sha256: "..." },
    });

    const records = await store.list({ tenantId: "case-123" });
    const integrity = verifyAuditRecords(records);

## Fair Process integration notes

- This adds tamper-evident audit history alongside the existing Evidence Graph
  Engine; it does not replace that graph or prove the truth/authenticity of an
  uploaded document.
- The upstream SDK imports node:crypto. Verify Cloudflare Workers nodejs_compat
  and crypto compatibility before using it in the deployed Worker.
- MemoryAuditStore is test/demo-only. Production requires a durable,
  tenant-scoped adapter with atomic append semantics. A D1 adapter has not yet
  been implemented or certified.
- Keep raw document text, personal data, and sensitive values out of audit
  metadata. Prefer identifiers and cryptographic hashes.
- A valid hash chain is not proof that the initial source was genuine.

## Source

See UPSTREAM-SOURCE.md, UPSTREAM-README.md, and LICENSE for attribution,
upstream documentation, and license terms.
