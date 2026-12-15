# GitHub Portfolio Audit Ledger

**Snapshot:** 2026-12-15  
**Source of truth:** live GitHub repository metadata, default-branch trees/files, pull requests, and GitHub Actions records.  
**Policy:** never edit `main`; draft PRs only; no merges, production deployments, production-data changes, secrets access, repository-setting changes, or paid services.

## Current run — 2026-12-15

### Work completed

- Rechecked `mycomind4-arch/ParcelProof` as the pilot. Inspected its default-branch tree, manifest, lockfile, CI and Cloudflare workflows, README, HTML entry point, commits, open PRs and Actions history.
- Added Open Graph and Twitter summary metadata on `audit/parcelproof-social-metadata-20261215`; opened [PR #7](https://github.com/mycomind4-arch/ParcelProof/pull/7). Actions [49618004008](https://github.com/mycomind4-arch/ParcelProof/actions/runs/49618004008) passed on 2026-12-15, including `npm ci`, `npm test`, and `npm run build`. This verifies CI for the metadata change, not indexing or production deployment.
- Confirmed ParcelProof PRs #3–#6 remain open and draft. #3 Dependabot/CodeQL, #4 mobile navigation accessibility, #5 Cloudflare production branch guard, #6 Pages security headers/build verifier and Vercel CSP. None modifies `index.html`.
- ParcelProof main CI [47995368921](https://github.com/mycomind4-arch/ParcelProof/actions/runs/47995368921) passed on 2026-12-08. Cloudflare Pages workflow [47995366616](https://github.com/mycomind4-arch/ParcelProof/actions/runs/47995366616) failed. Branch run [49617979411](https://github.com/mycomind4-arch/ParcelProof/actions/runs/49617979411) failed with no job details returned. Deployment is not verified.
- ParcelProof manifest pins React 19.2.7, Vite 8.1.5, TypeScript 7.0.2, Vitest 4.1.10 and Node >=22.13. Lockfile root metadata differs (0.1.0 vs manifest 0.2.0; root specs show `latest`). This is a reproducibility warning, not proven install failure: historical main CI passed `npm ci`. Do not switch the deployment workflow from `npm install` to `npm ci` until the lockfile is regenerated and verified.
- Reconciled PerchReedsy [PR #6](https://github.com/mycomind4-arch/perchreedsy/pull/6): Worker image allowlist, base64 validation, signatures, decoded-size cap and direct Worker tests. Actions [49365838090](https://github.com/mycomind4-arch/perchreedsy/actions/runs/49365838090) passed; Cloudflare preview failed and was not deployed. Remaining issue: request body is parsed before an explicit streaming limit; signature checks do not establish full image decodability.
- Reconciled MailMyPDF Platform [PR #34](https://github.com/mycomind4-arch/mailmypdf-platform/pull/34): fixes cached-result retrieval and adds retry, failure-release and concurrency tests. Actions [49365468539](https://github.com/mycomind4-arch/mailmypdf-platform/actions/runs/49365468539) passed. Adapter remains in-memory, not durable across process restarts/multiple instances. PR #32 remains separate.
- Reconciled MycoMind Unified [PR #1](https://github.com/mycomind4-arch/mycomind-unified/pull/1): docs-only corrections for Node >=22.13 and default local data/workspace paths.
- Created this ledger in private MycoMind Unified docs on branch `docs/github-portfolio-audit-ledger-20261215`; [PR #2](https://github.com/mycomind4-arch/mycomind-unified/pull/2) is open/draft, not merged.
- Compared MycoMind Unified and XX1 manifests. Both have similar workspace/build structure; Unified adds `m7:functional`. No canonical successor decision made.
- Inspected QuoteCheck manifest/tree: TanStack Start/Vite, Wrangler, Vitest/Playwright and dedicated quote-engine tests under `src/lib/quotecheck-engine/tests`.
- Inspected MycoMind Portfolio manifest/Wrangler: static build/prerender, Playwright E2E and Pages output `dist/client`.
- Inspected Capitol Lens review router: approval checks explicit confirmation and queue count but is not bound to exact candidate IDs/document hashes. Also, Python `bool` is a subclass of `int`, so `isinstance(expected_count, int)` alone accepts JSON boolean values; add an explicit boolean rejection test if this API is hardened.
- Inspected PermitSignal CI: Python 3.11/3.12 matrix, Ruff, pytest and pip-audit configured; no current successful run claimed.
- Inspected AccessForge manifest/workflow tree; analyzer build is part of root build, but package-level tests/portability and PDF isolation remain to verify.
- Inspected TrustTrace manifest/CI. Workflow had no explicit GITHUB_TOKEN permission block. Existing PRs #15/#16 modify CSP and URL/DNS security, not the workflow. Added `permissions: contents: read` on `security/ci-readonly-token-20261215`; opened [PR #17](https://github.com/mycomind4-arch/TrustTrace/pull/17). Actions [49618419919](https://github.com/mycomind4-arch/TrustTrace/actions/runs/49618419919) was in progress at the last check; PR #17 is pending CI validation.
- Inspected Advanced Search manifest/workflow tree; CodeRadar workflow runs Node tests on `coderadar/**`; application execution authorization still needs source-level audit.
- Inspected Redact Desk workflow/tree; root `package.json` returned 404, so root manifest is not established.
- Inspected MycoMind Project Configs README/tree. It is intentionally a private bootstrap configuration source; this ledger is kept in Unified operations docs.

## Current PR register

| Repository | PR | Scope | Evidence |
|---|---:|---|---|
| ParcelProof | [#7](https://github.com/mycomind4-arch/ParcelProof/pull/7) | SEO/social metadata | Actions 49618004008 passed |
| PerchReedsy | [#6](https://github.com/mycomind4-arch/perchreedsy/pull/6) | Worker image validation | Actions 49365838090 passed; Cloudflare preview failed/not deployed |
| MailMyPDF Platform | [#34](https://github.com/mycomind4-arch/mailmypdf-platform/pull/34) | In-memory idempotency cache | Actions 49365468539 passed |
| MycoMind Unified | [#1](https://github.com/mycomind4-arch/mycomind-unified/pull/1) | Setup documentation | Source/lockfile cross-check; docs-only |
| MycoMind Unified | [#2](https://github.com/mycomind4-arch/mycomind-unified/pull/2) | Durable private audit ledger | Documentation-only; draft |
| TrustTrace | [#17](https://github.com/mycomind4-arch/TrustTrace/pull/17) | Read-only CI token permissions | Actions 49618419919 pending at last check |

## Repository inventory snapshot

GitHub returned 76 repositories for `mycomind4-arch` on 2026-12-15: 63 non-archived and 13 archived. This is metadata, not a claim that all non-archived repositories were audited.

### Targeted source audits this run

| Repository | State | Next action |
|---|---|---|
| ParcelProof | Pilot/source and config audited | Resolve lockfile root mismatch; investigate failed Pages workflow; preserve PRs #3–#7 |
| PerchReedsy | Worker/config/PR audited | Add request streaming limit before JSON parse and full image decode tests after PR #6 review |
| MailMyPDF Platform | Runtime/CI/PR audited | Review package license; distinguish persistent from in-memory idempotency |
| MycoMind Unified | Root manifest/docs audited | Compare app/server/package source against XX1 |
| MycoMind XX1 | Root manifest/tree audited | Compare package and app capabilities against Unified |
| QuoteCheck | Manifest/tree/CI audited | Audit auth, document upload/parser boundaries, SEO and deployment |
| MycoMind Portfolio | Manifest/Wrangler/CI audited | Audit inventory data, assets, accessibility and deployed evidence |
| Capitol Lens | Review router/manifest audited | Candidate-ID/hash-bound approval; reject booleans for expected_count |
| PermitSignal | CI workflow inspected | Audit CSV import, SQLite persistence, tests and deployment |
| AccessForge | Manifest/workflow tree inspected | Inspect analyzer tests/dependencies and PDF resource limits |
| TrustTrace | Manifest/CI inspected | Audit URL/DNS revalidation and redirects; PR #17 CI pending |
| Advanced Search | Manifest/workflow tree inspected | Audit execution authorization and sandbox boundaries |
| Redact Desk | Workflow/tree inspected | Locate actual package manifest and redaction test suites |
| MycoMind Project Configs | README/tree inspected | Keep purpose-specific bootstrap config separate from audit ledger |

## Carried-forward privacy and duplication flag

A prior live GitHub tree inspection of public `deal-intelligence-command-center` found agent-memory/config paths:
- `.agents/.memory/USER.md`
- `.agents/.memory/SOUL.md`
- `.agents/.memory/memory.md`
- `.agents/.memory/conversations/`
- `.agents/mcps/config.json`

This is a **privacy review flag**, not a confirmed disclosure of credentials or personal secrets. Do not inspect/reproduce private memory contents in this ledger. Revalidate paths and review whether the public repository should contain memory/config files before further distribution.

The same prior inspection found `functions/dealTriageEngine.ts` and `src/pipeline/dealTriageEngine.ts` with identical Git blob SHA `4572c4a9067785ce769ff642b39cf94b0cea26bc`. Do not duplicate/extract a second copy; verify current tree before any cleanup. Repository-level license and tests were not established at that inspection.

## Reusable engine registry

| Candidate | Canonical path | Dependencies / tests / license | Portability / risk |
|---|---|---|---|
| QuoteCheck analysis engine | `QuoteCheck/src/lib/quotecheck-engine/` | Tests cover money, ledger, exclusions, quality regressions, profiles and synthetic quotes; dependency/license review remains | High value; isolate parser/provider adapters |
| AccessForge analyzer | `AccessForge/packages/analyzer/` | PDF.js, JSZip, fast-xml-parser and workspace dependencies; root MIT; package tests not confirmed | Promising; workspace coupling and PDF resource exhaustion |
| MycoMind UI | Unified/XX1 `packages/mycomind-ui-components/` | React; root MIT; Vitest config | High within ecosystem; compare before duplication |
| Legal evidence UI | Unified/XX1 `packages/legal-evidence-components/` | React; root MIT; Vitest config | High within ecosystem |
| Newsletter UI | Unified/XX1 `packages/newsletter-components/` | React; tests/config present | High; verify standalone build and notices |
| Book Studio | Unified `packages/book-studio/` | Tiptap, Mammoth, PDF.js, Tesseract, Zustand; root MIT | Medium; internal Book model/store coupling |
| MailMyPDF runtime | Platform `packages/runtime/` | TypeScript/Node; PR #34 fixes memory adapter; package license needs review | Medium; not persistent idempotency |
| Deal triage | Deal Intelligence `src/pipeline/dealTriageEngine.ts` and `functions/dealTriageEngine.ts` | Deno-oriented; identical blob observed; tests/license not established | Low until environment adapters and privacy review |

## Full inventory names

```text
custom-engrave-studio [archived]
nocodereviewed [archived]
Anything
dennisellistrellis
direct-screen-dup [archived]
apex-solver
genesis-design [archived]
coastal-scribe [archived]
stellar-listing-glimmer [archived]
glassy-dreams [archived]
no-code-reviews [archived]
nurture-build-verse [archived]
ruth-solv-flow
pixel-perfect-replica [archived]
instant-audience-engine [archived]
dennisellistrellis-437e7ec1 [archived]
redact-desk
AccessForge
humboldt-digital-commons
permitsignal
ParcelProof
code-sale-finder
humboldt-records-watch
civic-ledger
civic-ledger-hub
contentforge-ai
TrustTrace
deal-intelligence-command-center
pixel-perfect-replica-fd2f279e
fairprocessmaps
humboldt-blues-forge
capitol-lens
ruthlessinvestigator
appeal-mail
advanced-search
image-upscale
mailmypdf-platform
agent-x
gov-reply
permit-response
debt-defense
case-evidence
mailmypdf-all
permit-reply
project-unify
bolt.diy-
exact-page-builder
Atelier
base44-atelier
Base44
lovable
manus
perchreedsy
QuoteCheck-legacy [archived]
QuoteCheck
Mail-A-PDF
Appeal-Desk-2
Private-Office-2
mycomind-tanstack-starter
Standalone
Mycomind
mycomindxx1
mycocommander
alves-roofing
mycomind-portfolio
dennis-ellis-trellis
mycomind-unified
TrusteeBridge
gods-eye-superagent
gods-eye-vendor-archive
mycomind-project-configs
mycomind-studio
mycoburn
statuslab-fairprocess
letterlark
blackfiles-intelligent-report
```

## Exact next actions

1. ParcelProof: preserve PRs #3–#7; investigate failed Pages workflow and lockfile mismatch. Do not switch deployment install to `npm ci` until lockfile is regenerated/verified.
2. PerchReedsy: understand Cloudflare preview failure; add request streaming limit before `request.json()`; add full image decoder tests.
3. MailMyPDF Platform: review #32/#34; keep in-memory and persistent idempotency distinct.
4. MycoMind Unified/XX1: compare app/server source, package trees, tests and capabilities before choosing canonical successor.
5. Capitol Lens: exact candidate ID/document hash approval with transaction-safe revalidation and boolean validation.
6. MycoCommander: symlink/TOCTOU regression tests.
7. AccessForge: analyzer tests and PDF process isolation.
8. TrustTrace: inspect PR #17 Actions result, then continue URL/DNS and redirect security audit.
9. Continue remaining active inventory in product-value order, resolving duplicate/successor families first.

## Ledger maintenance rules

- Update only from live GitHub evidence.
- Record branch names, PR URLs/numbers, head SHAs, Actions run URLs and exact outcomes.
- Mark source-audited only after tree, source, manifest, tests, workflows, license and deployment configuration are inspected.
- Distinguish configured, CI-verified, preview-deployed, production-deployed and live-health-verified.
- Never count PR changes as main changes.
- Never infer production readiness from a successful build.
- Preserve historical findings but supersede them when new evidence disproves them.
- Do not include secrets, personal memory contents or customer data.
