# MyCoMind Unified — Third-Party Integration Staging Guide

**Status:** Research checkouts staged; no upstream application has been installed or wired into production.
**Canonical project:** MyCoMind Unified
**Staging root:** `third_party/integration-candidates/`
**Existing research checkouts:** `third_party/research-checkouts/` (REA, openSkydive, network Skydive)
**Policy:** Preserve Unified as the source of truth. Reuse narrow components and protocols; do not absorb entire upstream applications by default.

## 1. Purpose and scope

This collection stages five repositories previously identified as potentially useful foundations for MyCoMind's workflow automation, marketing, mailing-list and product-analytics capabilities:

1. n8n — workflow automation and integrations.
2. Mautic — marketing automation and campaign orchestration.
3. Listmonk — high-throughput mailing-list and newsletter operations.
4. PostHog — product analytics, feature flags, experiments and session replay.
5. Plausible Analytics — privacy-focused web analytics.

These are **candidate upstream references**, not approved runtime dependencies. The goal is to inspect and selectively reuse APIs, adapters, schemas, patterns and isolated components where license and architecture permit.

## 2. Repository inventory

| Candidate | Upstream | Primary value | License posture to verify |
|---|---|---|---|
| n8n | https://github.com/n8n-io/n8n | Workflow execution, integrations, node model | Sustainable Use License / fair-code; not OSI open source. Commercial embedding/hosting restrictions require legal review. |
| Mautic | https://github.com/mautic/mautic | Segmentation, campaign journeys, marketing automation | GPL-3.0-or-later; derivative/distribution obligations need review. |
| Listmonk | https://github.com/knadh/listmonk | Mailing lists, campaigns, templates, subscriber management | AGPL-3.0; network-use source-offer obligations need review. |
| PostHog | https://github.com/PostHog/posthog | Product analytics, events, flags, experiments, replay | Mixed licensing / separately licensed enterprise areas; inspect each directory and dependency. |
| Plausible Analytics | https://github.com/plausible/analytics | Privacy-friendly web analytics and event ingestion | AGPL-3.0; review network-use and distribution obligations. |

**Important:** This table is an initial screening, not legal advice or a final license determination. The checked-out LICENSE files, notices, subdirectories, transitive dependencies, model/data assets and current upstream terms govern. Do not assume the top-level license covers every file or feature.

## 3. Recommended integration strategy

### A. n8n — workflow interoperability, not embedded core by default

**Recommended use:** Treat n8n as an optional external workflow runtime that MyCoMind can connect to through a provider adapter.

Integration steps:
1. Inspect its workflow schema, node definitions, credential abstractions, execution lifecycle and webhook/API contracts.
2. Map MyCoMind capabilities to an internal workflow/capability descriptor. Keep MyCoMind's capability registry canonical.
3. Build an n8n adapter that can import/export supported workflow definitions and invoke approved workflows through documented APIs.
4. Map credentials through MyCoMind's secret references; never copy plaintext credentials into workflow JSON, logs or source control.
5. Add permission scopes, execution budgets, timeout handling, idempotency keys and audit events.
6. Test workflow import/export round trips, failed nodes, retries, cancellation and webhook authentication.
7. Keep the runtime optional and externally deployed unless commercial licensing is explicitly cleared.

**Do not:** copy n8n wholesale into Unified, remove license notices, or offer a hosted/embedded n8n-derived service without a specific license review.

### B. Mautic — marketing automation connector

**Recommended use:** Integrate as a separate marketing service through API/webhook adapters. Reuse concepts and interoperability patterns before considering code extraction.

Integration steps:
1. Inspect contact, segment, campaign, channel, event and webhook APIs.
2. Map contacts and consent records to MyCoMind's own customer/contact model without silently merging identities.
3. Add explicit consent, unsubscribe, suppression-list and data-retention enforcement.
4. Implement a provider adapter for contact sync, segment lookup, campaign enrollment and event reporting.
5. Add per-tenant credentials, rate limits, retries and audit trails.
6. Test opt-out propagation, duplicate events, webhook signatures and deletion requests.
7. Keep Mautic isolated; GPL obligations apply if modifying/redistributing covered code or creating a derivative work.

**Do not:** transplant Mautic PHP/Symfony internals into the TypeScript/Python core simply to avoid running a separate service.

### C. Listmonk — mailing-list and campaign delivery connector

**Recommended use:** Keep Listmonk as an optional mailing-list service; expose its capabilities through a MyCoMind connector.

Integration steps:
1. Inspect subscriber, list, campaign, template, import/export and transactional APIs.
2. Define a MyCoMind messaging interface with provider-neutral operations.
3. Map subscribers and attributes carefully; preserve consent source, timestamp and unsubscribe state.
4. Use a dedicated service account and scoped API credentials.
5. Add suppression checks, bounce/complaint handling, rate limiting and delivery-event ingestion.
6. Test bulk imports, pagination, idempotency, unsubscribes, bounced addresses and campaign status.
7. Review AGPL-3.0 implications before modifying or offering a network-accessible modified version.

**Do not:** build an SMTP delivery service into MyCoMind by copying Listmonk; use it as a specialized service and connector.

### D. PostHog — product analytics and experimentation

**Recommended use:** Prefer documented APIs and event capture first. Use it as an optional analytics provider, not as a required dependency for core application operation.

Integration steps:
1. Inspect event ingestion, identity/group association, feature-flag evaluation, experiment and query APIs.
2. Define a provider-neutral analytics event schema in MyCoMind.
3. Add consent-aware event collection, redaction, retention controls and a no-tracking mode.
4. Create adapters for event capture and selected read APIs; keep feature flags fail-safe with local defaults.
5. Avoid sending secrets, document contents, prompts, personal data or sensitive user inputs as analytics properties.
6. Test event delivery, identity merges, offline buffering, sampling, flag outages and data deletion.
7. Audit PostHog's mixed licensing and enterprise directories before extracting or redistributing code.

**Do not:** copy the entire PostHog monorepo into the runtime or make core app startup depend on analytics availability.

### E. Plausible Analytics — privacy-focused web analytics

**Recommended use:** Optional analytics provider for MyCoMind-managed sites and customer deployments.

Integration steps:
1. Inspect event ingestion, stats API, goals, custom properties and self-hosting requirements.
2. Define a provider-neutral site analytics interface.
3. Implement a small connector for event submission and aggregate report retrieval.
4. Minimize data collection; avoid fingerprinting and avoid transmitting personal or sensitive fields.
5. Support site-specific credentials, retention configuration and explicit opt-out.
6. Test event ingestion, domain/site mapping, API pagination and provider unavailability.
7. Review AGPL-3.0 implications before code modification, redistribution or hosted modifications.

**Do not:** duplicate the analytics engine if a lightweight API adapter meets the requirement.

## 4. MyCoMind architecture placement

Keep integrations behind provider interfaces and the existing MCP/capability gateway:

- **Capability Registry:** remains the canonical registry of tools and skills.
- **Provider Adapters:** n8n, Mautic, Listmonk, PostHog and Plausible connectors.
- **Workflow Runtime:** MyCoMind-native execution remains primary; n8n is optional interoperability.
- **Data Governance:** consent, retention, deletion, secret references and tenant boundaries are enforced by MyCoMind.
- **Observability:** record correlation IDs, provider, action, duration, outcome and sanitized error metadata.
- **UI:** expose connectors as optional integrations; do not add permanent navigation panels unless a workflow requires them.

Suggested future package boundaries (names are proposals, not created code):
- `packages/integrations-n8n`
- `packages/integrations-mautic`
- `packages/integrations-listmonk`
- `packages/integrations-posthog`
- `packages/integrations-plausible`

## 5. Integration acceptance checklist

No candidate should be promoted from research checkout to an enabled integration until all applicable checks pass:

- [ ] Confirm upstream URL, commit SHA, release status and maintenance activity.
- [ ] Read top-level and nested license files, notices and dependency licenses.
- [ ] Produce a software bill of materials (SBOM) for any copied/packaged component.
- [ ] Document whether the planned use is API-only, adapter-only, code extraction, modification or redistribution.
- [ ] Confirm commercial-use and hosted-service rights with counsel where terms are non-permissive or ambiguous.
- [ ] Avoid copying credentials, user data, secrets, build artifacts or local configuration.
- [ ] Keep upstream source isolated under `third_party/`; never import its app code directly into production bundles.
- [ ] Implement typed adapter contracts and mock providers.
- [ ] Add unit, contract, integration, security and failure-mode tests.
- [ ] Verify tenant isolation, consent, deletion and audit logging.
- [ ] Measure resource requirements before enabling any service; no new paid infrastructure without explicit approval.
- [ ] Document upgrade, rollback and removal procedures.
- [ ] Obtain explicit approval before production enablement or deployment.

## 6. Suggested implementation order

1. **Plausible adapter** — narrow API surface; useful privacy-conscious analytics baseline.
2. **PostHog adapter** — event capture and selected read APIs; defer flags/experiments until governance is ready.
3. **Listmonk adapter** — reusable mailing-list operations; consent and unsubscribe correctness are release blockers.
4. **Mautic adapter** — richer marketing journeys; integrate only where it adds value beyond Listmonk.
5. **n8n adapter** — broad workflow interoperability; keep optional and perform a dedicated commercial-license review before any embedded/hosted offering.

This is an integration priority, not a judgment that the projects should all become runtime dependencies.

## 7. Relationship to the previously staged research projects

The following remain separate in `third_party/research-checkouts/`:
- REA — reverse engineering research.
- openSkydive — desktop/computer interaction research.
- Skydive Network — network topology and observability research.

OpenAI Skydive is a product/architecture reference only; do not represent it as an available source checkout unless OpenAI publishes source code.

Do not combine these projects into one runtime. Each should have an isolated adapter or service boundary, a license review and a test plan.

## 8. Current staging status

The five repositories in this guide are being staged as shallow source checkouts under `third_party/integration-candidates/`. Staging does not mean they are installed, built, run, integrated or production-approved.

After cloning, record each exact HEAD SHA and confirm the presence of its license/readme. If a clone fails, record it as not staged rather than claiming success.

## 9. References

- n8n: https://github.com/n8n-io/n8n
- Mautic: https://github.com/mautic/mautic
- Listmonk: https://github.com/knadh/listmonk
- PostHog: https://github.com/PostHog/posthog
- Plausible Analytics: https://github.com/plausible/analytics
- GitHub repository licenses and upstream documentation should be rechecked at integration time.

---
Generated for MyCoMind Unified. This document is an engineering integration plan, not legal advice or approval to deploy third-party software.


## 10. Verified checkout manifest (2026-12-26)

All five repositories completed a shallow Git checkout. Exact upstream HEADs at staging time:

| Repository | HEAD | Local size | Checkout |
|---|---:|---:|---|
| n8n | `9afb6e50` | 456 MB | Complete |
| Mautic | `d40ba02` | 125 MB | Complete |
| Listmonk | `154a9a1` | 17 MB | Complete |
| PostHog | `91bf421c3` | 1.3 GB | Complete |
| Plausible Analytics | `d763379` | 30 MB | Complete |

License files were verified locally:
- n8n: `LICENSE.md` identifies the Sustainable Use License for eligible files; `.ee` files/directories require an Enterprise License. This is not OSI-approved open source. Treat commercial embedding, hosting and resale as a separate legal review.
- Mautic: `LICENSE.txt` states GPL version 3 or (at the user's option) any later version.
- Listmonk: `LICENSE` is GNU AGPL version 3.
- PostHog: root `LICENSE` grants MIT rights to content outside `ee/` and its separately licensed areas; `ee/LICENSE` governs the enterprise directory, and `rust/LICENSE` is an additional license boundary. Audit per-directory and dependency notices before extracting anything.
- Plausible Analytics: root `LICENSE.md` is GNU AGPL version 3; `tracker/LICENSE.md` and `extra/COPYING.txt` are additional license files to inspect before packaging components.

The working tree check confirmed the upstream repository directories are ignored by Git while this guide remains trackable. These are local research checkouts; no upstream dependencies were installed, no service was launched, and no production integration was enabled.
