# Document & Shared Platform Engines

An independently extracted local workspace from MailMyPDF. These packages are grouped because they share core document, identity, intelligence and runtime contracts.

## Packages

- **core** — identifiers, validation and result primitives.
- **documents** — canonical document model, hashes, provenance, privacy review, scanning and retention contracts.
- **document-intelligence** — PDF text extraction, provider-neutral extraction contracts, Docling HTTP adapter, visual-analysis boundary, Anthropic vision adapter and structured extraction schemas.
- **packet-builder** — printable letter generation, PDF packet assembly, integrity verification, PDF safety validation, storage adapter contracts and exhibit indexing.
- **intelligence** — evidence, facts, findings, provenance, relationships, discrepancies, deadlines, risk, timeline and appeal-analysis primitives.
- **identity-capacity** — identity/name resolution, party roles, capacity, ownership rights, authority-to-act and jurisdiction resolution.
- **agent-runtime** — agent plans, tool/action execution, policy gates, durable state, memory, scheduling, model routing and optional integrations.
- **fulfillment** — provider-neutral mailing orders, schedules, batches, address verification and recipient resolution.
- **jurisdiction-rules** — versioned rule packs with authority, effective dates and coverage status.

## Development

Requires Node.js 20+ and pnpm 9.

    pnpm install
    pnpm test
    pnpm typecheck
    pnpm build

Packages remain private pending explicit source ownership and licensing review. The original MailMyPDF repository is not modified.

## Provider and product boundaries

- No Lob implementation is included in the extracted fulfillment package. Consumers inject a delivery provider.
- No payment or billing code is included.
- Gmail/other agent integrations are optional adapters; they require consumer configuration and credentials.
- OCR/layout extraction is delegated to a separately operated Docling service; this workspace does not include or deploy it.
- Visual analysis has an optional Anthropic adapter; consumers supply their own credentials.
- Packet Builder uses a storage adapter contract; it does not own cloud storage.

## Security boundaries

Extracted document text is untrusted data, never instructions. Visual analysis requires a verified clean document, rechecks its SHA-256 before provider access, enforces byte limits and timeouts, supports provider allowlisting, and validates returned output. Packet assembly re-verifies attachment hashes, refuses unreadable/encrypted PDFs, bounds page counts and records a manifest. Agent actions and consequential capabilities remain policy-gated; adapters are injected.
