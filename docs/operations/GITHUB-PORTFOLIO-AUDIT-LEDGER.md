# GitHub Portfolio Audit Ledger

**Snapshot:** 2026-12-15  
**Source of truth:** live GitHub repository metadata, default-branch trees/files, pull requests, and GitHub Actions records.  
**Policy:** never edit `main`; draft PRs only; no merges, production deployments, production-data changes, secrets access, repository-setting changes, or paid services.

## Current run — 2026-12-15

### Work completed

- Rechecked `mycomind4-arch/ParcelProof` as the pilot.
- Retrieved its default-branch tree, package manifest, lockfile, CI workflow, Cloudflare Pages workflow, README, HTML entry point, latest commits, open PRs, and Actions run history.
- Added Open Graph and Twitter summary metadata on branch `audit/parcelproof-social-metadata-20261215`.
- Opened [ParcelProof PR #7](https://github.com/mycomind4-arch/ParcelProof/pull/7). GitHub Actions run [49618004008](https://github.com/mycomind4-arch/ParcelProof/actions/runs/49618004008) completed successfully, including `npm ci`, `npm test`, and `npm run build`. This validates the metadata change against the repository's current CI; it does not prove search indexing or production deployment.
- Confirmed ParcelProof PRs #3–#6 remain open and draft. Their files do not overlap `index.html`: #3 adds Dependabot/CodeQL, #4 changes mobile navigation and tests, #5 changes the Cloudflare production branch guard, and #6 adds Cloudflare Pages headers/build verification and adjusts Vercel CSP.
- Confirmed ParcelProof's latest main CI run [47995368921](https://github.com/mycomind4-arch/ParcelProof/actions/runs/47995368921) passed on 2026-12-08. The latest listed Cloudflare Pages workflow run [47995366616](https://github.com/mycomind4-arch/ParcelProof/actions/runs/47995366616) failed. A branch-push run [49617979411](https://github.com/mycomind4-arch/ParcelProof/actions/runs/49617979411) also failed and exposed no job details. Deployment is not verified.
- Reconciled PerchReedsy [PR #6](https://github.com/mycomind4-arch/perchreedsy/pull/6): Worker image MIME allowlist, base64 validation, signature checks, decoded-size cap and direct Worker tests. Its GitHub Actions run [49365838090](https://github.com/mycomind4-arch/perchreedsy/actions/runs/49365838090) passed; Cloudflare reported the preview build failed and not deployed. Remaining risk: request body is parsed before an explicit streaming size bound; signature checks do not establish complete image decodability.
- Reconciled MailMyPDF Platform [PR #34](https://github.com/mycomind4-arch/mailmypdf-platform/pull/34): fixes cached-result retrieval and adds retry, failure-release and in-progress concurrency tests. The PR records passing typecheck, lint, tests, build and package verification in Actions run [49365468539](https://github.com/mycomind4-arch/mailmypdf-platform/actions/runs/49365468539). The adapter remains in-memory and is not durable across processes/restarts. Existing PR #32 remains separate.
- Reconciled MycoMind Unified [PR #1](https://github.com/mycomind4-arch/mycomind-unified/pull/1): documentation-only corrections for Node >=22.13 and default local data/workspace paths, grounded in source and lockfile. No application build was run for this docs-only PR.
- Compared live root manifests for MycoMind Unified and XX1. Both expose nearly identical workspace build scripts and packages; Unified additionally exposes `m7:functional`. Manifest comparison alone does not establish canonical successor status.
- Inspected QuoteCheck's manifest and recursive tree: TanStack Start/Vite app, Cloudflare Wrangler config, Vitest and Playwright tests, and a dedicated `src/lib/quotecheck-engine/tests` suite.
- Inspected MycoMind Portfolio's manifest and Wrangler configuration: static web build/prerender, Playwright E2E, and Cloudflare Pages output directory `dist/client`.
- Inspected Capitol Lens review router and package manifest. Bulk approval currently checks explicit confirmation plus a pending queue count; it does not bind the request to a reviewed candidate-ID set and content hashes.
- Inspected PermitSignal CI workflow: Python 3.11/3.12 matrix, Ruff, pytest, and pip-audit are configured. Configuration is not proof of a current successful run.
- Inspected AccessForge root manifest and workspace tree: analyzer build is part of the root build; API/web test scripts and coverage scripts exist. Package-level analyzer portability and process isolation remain unverified.
- Inspected TrustTrace manifest and CI workflow tree: Next.js, Vitest, Playwright, lint/build scripts, Node >=22.0 declared.
- Inspected Advanced Search manifest and workflow tree: multiple CI/evolution/intelligence/UI workflows; no root runtime dependencies are declared in the inspected manifest, so workspace/package scope requires further inspection.
- Inspected Redact Desk workflow/tree; root `package.json` returned 404, so no root manifest is recorded.
- Inspected MycoMind Project Configs tree and README. It is intentionally a private source of truth for agent/project bootstrap configuration; this audit ledger is therefore kept in this private MycoMind Unified operations documentation rather than that config repository.

### Open pull requests created or previously established

| Repository | PR | Scope | Current evidence |
|---|---:|---|---|
| ParcelProof | [#7](https://github.com/mycomind4-arch/ParcelProof/pull/7) | SEO/social metadata | CI passed |
| PerchReedsy | [#6](https://github.com/mycomind4-arch/perchreedsy/pull/6) | Worker image validation | GitHub CI passed; Cloudflare preview failed/not deployed |
| MailMyPDF Platform | [#34](https://github.com/mycomind4-arch/mailmypdf-platform/pull/34) | In-memory idempotency cache | All listed CI checks passed |
| MycoMind Unified | [#1](https://github.com/mycomind4-arch/mycomind-unified/pull/1) | Setup documentation | Source/lockfile cross-check; docs-only |

### Pilot current state — ParcelProof

- Repository default branch: `main`.
- Main head at inspection: `b69109beead9806ee5c7e42a83979f379cefb22b`.
- Main tree is not a deployment receipt.
- Manifest: React 19.2.7, Vite 8.1.5, TypeScript 7.0.2, Vitest 4.1.10, Node >=22.13, MIT.
- `package-lock.json` root metadata differs from `package.json`: lock root version 0.1.0 versus manifest 0.2.0, and lock root dependency specs show `latest` while manifest pins versions. This is a reproducibility maintenance warning; historical `npm ci` success does not prove the current lockfile has been regenerated from the current manifest.
- Current `.github/workflows/ci.yml` runs `npm ci`, tests, and build on push/PR.
- Current Cloudflare Pages workflow is manually triggered in the inspected default-branch file. Recent Actions API records show failed workflow runs; exact failure reason remains unavailable from the returned job details.
- SEO metadata PR #7 is one-file-only and does not invent a canonical URL or preview image.
- Existing open draft PRs #3–#6 are preserved; do not create duplicate Dependabot, CodeQL, nav accessibility, deployment guard, or security-header work.

## Repository audit status

Status key:
- **Pilot / source audited:** current tree and selected source/configuration files inspected; not a full production-readiness certification.
- **Targeted audit:** specific source/config/manifest areas inspected; remaining audit scope listed.
- **Inventory only:** repository metadata discovered; no substantive source audit completed.
- **Archived:** excluded from active improvement queue unless a successor relationship requires review.

| Repository | Status | Evidence / next action |
|---|---|---|
| ParcelProof | Pilot / source audited | PRs #3–#7; inspect CSP/deployment PR diffs and resolve lockfile reproducibility without overlapping existing work. |
| PerchReedsy | Targeted audit | PR #6; add pre-parse streaming request limit and full decode tests after Cloudflare failure details are understood. |
| MailMyPDF Platform | Targeted audit | PR #32 and #34; review root/package license and persistent idempotency requirements. |
| MycoMind Unified | Targeted audit | PR #1; compare app/server/package source with XX1 before canonicalization. |
| MycoMind XX1 | Targeted audit | Existing PRs #1–#3; compare source, tests and package deltas against Unified. |
| QuoteCheck | Targeted audit | Manifest/tree and engine test paths inspected; inspect auth, upload/parser boundaries, SEO, deployment and live build evidence. |
| MycoMind Portfolio | Targeted audit | Manifest/Wrangler config inspected; inspect portfolio inventory data, asset integrity, accessibility and deployed evidence. |
| Capitol Lens | Targeted audit | Review approval route; design exact candidate-ID/hash-bound approval with regression tests. |
| PermitSignal | Targeted audit | CI workflow inspected; inspect CSV import boundaries, SQLite persistence, tests and deployment evidence. |
| AccessForge | Targeted audit | Root manifest/workflow tree; inspect analyzer package manifest/tests, SSRF boundaries and PDF process isolation. |
| TrustTrace | Targeted audit | Manifest/CI tree; inspect URL/DNS validation, redirect handling, persistence and deployment evidence. |
| Advanced Search | Targeted audit | Root manifest/workflow tree; inspect execution authorization, sandbox boundaries and app workspace manifests. |
| Redact Desk | Targeted audit | Workflow/tree inspected; root package manifest not found at root. Locate actual app manifests and redaction tests. |
| MycoMind Project Configs | Targeted audit | Private bootstrap-config repo; keep audit ledger out of this repo by design. |
| FairProcess Maps | Inventory / prior deployment evidence only | Prior Actions deployment step was recorded successful; re-check current deployment and live health. |
| CivicLedger | Inventory / existing PRs | Reconcile existing CI and npm portability PRs before new work. |
| Case Evidence | Inventory / existing PR | Review manifest validation PR and privacy/evidence freshness. |
| MycoCommander | Inventory / prior source finding | Symlink/race boundary test plan remains open. |
| Appeal Mail | Inventory / existing PR | Verify canonical runtime/pricing package consumption. |
| Deal Intelligence Command Center | Inventory / privacy flag | Public repo has agent-memory/config paths; review exposure without reading/reproducing private memory content. |
| Humboldt Records Watch | Inventory / prior CI evidence | Re-check lockfile/workspace and ingestion limits. |
| Humboldt Digital Commons | Inventory | Schema validation and deployment evidence pending. |
| CivicLedger Hub | Inventory | Auth/adapters audit pending. |
| Code Sale Finder | Inventory | Full source/stack audit pending. |
| ContentForge AI | Inventory | Full source/stack audit pending. |
| Pixel Perfect Replica | Inventory | Determine whether this is an active distinct product or successor/duplicate before work. |
| Humboldt Blues Forge | Inventory | Full source/stack audit pending. |
| Ruthless Investigator | Inventory | Full source/stack audit pending. |
| Image Upscale | Inventory | Full source/stack audit pending. |
| Agent X | Inventory | Determine active role and overlap with God’s Eye SuperAgent. |
| Gov Reply | Inventory | Compare with Permit Response/Permit Reply before audit. |
| Permit Response | Inventory | Compare with Gov Reply/Permit Reply before audit. |
| Debt Defense | Inventory | Full source/stack audit pending. |
| MailMyPDF All | Inventory | Treat as legacy/successor candidate; compare against Mail-A-PDF and Platform before new changes. |
| Permit Reply | Inventory | Compare with Gov Reply/Permit Response before audit. |
| Project Unify | Inventory | Determine successor relationship to MycoMind Unified. |
| Bolt.diy- | Inventory | Full source/stack audit pending. |
| Exact Page Builder | Inventory | Compare with MycoMind Studio and starter before audit. |
| Atelier | Inventory | Historical builder; compare with Base44 Atelier and current MycoMind. |
| Base44 Atelier | Inventory | Historical/experimental; compare before audit. |
| Base44 | Inventory | Vendor/source archive candidate; avoid duplicate maintenance. |
| Lovable | Inventory | Vendor/source archive candidate; avoid duplicate maintenance. |
| Manus | Inventory | Vendor/source archive candidate; avoid duplicate maintenance. |
| Mail-A-PDF | Inventory | Candidate successor; compare with MailMyPDF Platform and portfolio integration. |
| Appeal Desk 2 | Inventory | Compare with Appeal Mail before audit. |
| Private Office 2 | Inventory | Determine whether this is a distinct active product. |
| MycoMind TanStack Starter | Inventory | Reusable starter candidate; compare with portfolio's package dependencies. |
| Standalone | Inventory | Large legacy platform; inspect before any extraction or consolidation. |
| Mycomind | Inventory | Compare with MycoMind Unified/XX1; no canonical status assumed. |
| Alves Roofing | Inventory | Product deployment and client handoff audit pending. |
| Dennis Ellis Trellis | Inventory | Compare with archived Dennis Ellis variants; identify correct canonical source. |
| TrusteeBridge | Inventory | New private product; inspect scope and stack. |
| Gods Eye SuperAgent | Inventory | Large private platform; inspect security, execution permissions and successor relationships. |
| Gods Eye Vendor Archive | Inventory | Archive; no active improvement unless dependency/license review requires it. |
| MycoMind Studio | Inventory | Compare with Unified and starter; no duplicate engine work. |
| MycoBurn | Inventory | New private product; inspect scope and stack. |
| StatusLab FairProcess | Inventory | Compare with FairProcess Maps before work. |
| LetterLark | Inventory | Active repository; exclude only when task scope or portfolio status says so, not by assumption. |
| Blackfiles Intelligent Report | Inventory | Private active candidate; inspect data/security boundary. |
| Anything | Inventory | Broad historical experiment; inspect only after active products and successor resolution. |
| DennisEllisTrellis | Inventory | Older/duplicate candidate; compare with Dennis Ellis Trellis. |
| Apex Solver | Inventory | Full source/stack audit pending. |
| Ruth Solv Flow | Inventory | Full source/stack audit pending. |
| Nocode Reviewed | Archived | Excluded from active queue. |
| Custom Engrave Studio | Archived | Excluded from active queue. |
| Direct Screen Dup | Archived | Excluded from active queue. |
| Genesis Design | Archived | Excluded from active queue. |
| Coastal Scribe | Archived | Excluded from active queue. |
| Stellar Listing Glimmer | Archived | Excluded from active queue. |
| Glassy Dreams | Archived | Excluded from active queue. |
| No Code Reviews | Archived | Excluded from active queue. |
| Nurture Build Verse | Archived | Excluded from active queue. |
| Pixel Perfect Replica (archived variant) | Archived | Excluded unless needed for successor comparison. |
| Instant Audience Engine | Archived | Excluded from active queue. |
| DennisEllisTrellis archived variant | Archived | Excluded unless needed for canonical source comparison. |
| QuoteCheck Legacy | Archived | Successor is QuoteCheck; no duplicate improvements. |

**Inventory count:** 76 repositories returned by GitHub for `mycomind4-arch` on 2026-12-15. 13 marked archived; 63 non-archived. This is a metadata snapshot, not a claim that all 63 have been source-audited.

## Reusable engine register

| Candidate | Canonical path | Dependencies / tests / license | Portability and risk |
|---|---|---|---|
| QuoteCheck universal quote/document analysis | `QuoteCheck/src/lib/quotecheck-engine/` | Test suite present (money, ledger, exclusions, quality regressions, profiles, synthetic quotes); dependency/license review still required | High-value candidate; isolate parser and AI provider adapters before extraction. |
| AccessForge document analyzer | `AccessForge/packages/analyzer/` | PDF.js, JSZip, fast-xml-parser and workspace package dependencies; root MIT; package-specific tests not confirmed | Promising, but workspace coupling and PDF resource exhaustion require work. |
| MycoMind UI | Unified/XX1 `packages/mycomind-ui-components/` | React ecosystem; root MIT; Vitest config present | High within MycoMind; compare package trees before duplication. |
| Legal evidence UI | Unified/XX1 `packages/legal-evidence-components/` | React ecosystem; root MIT; Vitest config present | High within MycoMind; preserve one canonical source after comparison. |
| Newsletter components | Unified/XX1 `packages/newsletter-components/` | React ecosystem; tests/config present | High; verify package notices and standalone build. |
| Book Studio | Unified `packages/book-studio/` | Tiptap, Mammoth, PDF.js, Tesseract, Zustand; root MIT | Medium; Book model/store coupling. |
| MailMyPDF runtime | `mailmypdf-platform/packages/runtime/` | TypeScript/Node; in-memory idempotency repair PR #34; root/package licensing needs review | Medium; do not claim persistent idempotency. |
| Deal triage | Deal Intelligence `src/pipeline/dealTriageEngine.ts` and `functions/dealTriageEngine.ts` | Deno-oriented; identical Git blob observed in both paths; repository license/tests not established | Low until environment adapters and repository privacy are addressed. |

Do not copy an engine into a second project when a package or canonical source already exists. Record dependency/license/test status before extraction.

## Exact next actions

1. **ParcelProof:** inspect #7 result (CI passed), preserve PRs #3–#6; investigate failed Cloudflare workflow runs and the lockfile root mismatch. Do not convert the current `npm install` deployment step to `npm ci` until lockfile consistency is fixed.
2. **PerchReedsy:** inspect Cloudflare preview build failure details if accessible through GitHub evidence; add a streaming request-size limit before `request.json()` and full decoder tests in a separate branch after PR #6 scope is reconciled.
3. **MailMyPDF Platform:** inspect PR #34 and #32 checks/diffs; retain distinction between in-memory and durable idempotency.
4. **MycoMind Unified vs XX1:** compare app/server source, package trees, tests, and actual features; do not select a canonical successor from root manifests alone.
5. **Capitol Lens:** exact candidate-ID and content-hash approval contract with transaction-safe revalidation and tests.
6. **MycoCommander:** inspect filesystem path resolution and add symlink/TOCTOU tests.
7. **AccessForge:** inspect analyzer package manifest/tests and isolate PDF parsing resource limits.
8. Continue remaining active inventory in descending product value, resolving duplicate/successor families before edits.

## Rules for updating this ledger

- Update the snapshot date and current run section only with live GitHub evidence.
- Record branch names, PR numbers/URLs, head SHAs, exact Actions run URLs, and individual check outcomes.
- Mark a repository source-audited only after inspecting its tree plus relevant source, manifest, tests, workflows, license, and deployment configuration.
- Distinguish configured, CI-verified, preview-deployed, production-deployed, and live-health-verified.
- Never count a PR's proposed change as part of `main`.
- Never mark production readiness from a successful build alone.
- Preserve historical findings but mark them superseded when live evidence disproves them.
- Do not expose secrets, personal memory contents, or private customer data in this ledger.
