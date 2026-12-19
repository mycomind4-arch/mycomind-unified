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


## Current run — 2026-12-16

### Work completed

- Refreshed the installed-repository inventory from GitHub: 76 accessible repositories, 63 non-archived and 13 archived. This is an inventory snapshot, not 76 completed audits.
- Rechecked ParcelProof as the pilot. The default-branch index.html still has only the short generic description and title; the improvement is isolated in PR #7. PR #7 head is ea1a95cb81bdd2d8e9bd8626314b4c4b0e74b33c. GitHub Actions run [49618004008](https://github.com/mycomind4-arch/ParcelProof/actions/runs/49618004008) completed successfully. The PR evidence reports npm ci, npm test, and npm run build passed. This verifies CI for the metadata branch only, not production indexing or deployment.
- Confirmed ParcelProof CI workflow on main declares permissions: contents: read, Node 22.13.1, npm ci, tests and build. The previous lockfile root-metadata mismatch remains a warning, not a confirmed installation failure. Do not duplicate CI permission work or alter main.
- Rechecked TrustTrace PR #17. Its head is 7ae7d37338a8c6e74179dc91ee54cd07d1de67a2. GitHub Actions run [49618419919](https://github.com/mycomind4-arch/TrustTrace/actions/runs/49618419919) completed successfully. The separate Cloudflare Workers preview check failed and the PR comment explicitly reports “Not deployed”; this is not a successful preview. The source workflow still uses npm install; inspect whether a committed lockfile exists before proposing npm ci.
- Rechecked PerchReedsy PR #6 details. GitHub Actions pass as previously recorded; the Cloudflare build remains failed/unresolved. No deployment is claimed.
- Inspected Capitol Lens backend/app/routers/review.py. The expected_count check uses isinstance(expected_count, int), which accepts Python booleans. Guessed test paths backend/tests/test_review.py and backend/test_review.py returned 404; no test path has been established, so no patch was made.
- Inspected IP Mint package.json: Next.js 14, NextAuth, ethers, Stripe, PostgreSQL, Puppeteer, Pinata and Hardhat are declared. Contract deployment scripts target Polygon and legacy Mumbai testnet. These are configuration declarations only; no deployment or live app evidence was retrieved. Hosting/payment/storage costs and secret requirements must be mapped before activation; no spending or deployment proposed.
- Inspected MycoMind Portfolio package.json: Vite/React, prerender script, Playwright E2E, and numerous local tarball dependencies under vendor/ including MailMyPDF and MycoMind engines. Verify tarball provenance, license notices and lockfile reproducibility before extracting or upgrading packages.
- Recompared MycoMind Unified and XX1 manifests. Both declare the same npm workspace patterns and nearly identical build/test scripts. Unified additionally declares m7:functional, and its Codex SDK range is newer (^0.177.3 versus ^0.174.0). This alone does not establish the canonical successor; source-level app/server and package comparison remains required.
- Inspected Appeal Mail manifest: it consumes versioned GitHub release tarballs for @mailmypdf/pricing and @mailmypdf/runtime, plus Supabase and Stripe. This is a useful integration boundary, but package release immutability, licensing and free-tier usage limits need verification.
- Inspected Humboldt Records Watch manifest: pnpm 11.11.0, Node >=22, recursive build/lint/typecheck and Vitest. Lockfile and workflow details were not retrieved this run.
- Inspected Redact Desk pyproject.toml: Python >=3.11, FastAPI, PDF/image processing, optional Presidio/Docling/PaddleOCR git dependencies, pytest and Ruff. Optional OCR/document engines may be resource-heavy; they should remain optional and should not be installed in a minimal free deployment by default.

### Current PR status updates

| Repository | PR | Current evidence |
|---|---:|---|
| ParcelProof | [#7](https://github.com/mycomind4-arch/ParcelProof/pull/7) | Draft/open; Actions 49618004008 passed |
| TrustTrace | [#17](https://github.com/mycomind4-arch/TrustTrace/pull/17) | Draft/open; Actions 49618419919 passed; Cloudflare preview failed/not deployed |
| PerchReedsy | [#6](https://github.com/mycomind4-arch/perchreedsy/pull/6) | Draft/open; GitHub CI passed; Cloudflare build failed/unresolved |
| MailMyPDF Platform | [#34](https://github.com/mycomind4-arch/mailmypdf-platform/pull/34) | Draft/open; previous all-checks pass remains evidence |

### Repositories inspected or rechecked this run

| Repository | Scope | Status / next action |
|---|---|---|
| ParcelProof | Main HTML, CI workflow, PR #7 and Actions | Pilot remains active; metadata PR CI verified; investigate Cloudflare Pages failure and lockfile root mismatch |
| TrustTrace | CI workflow, PR #17 and Actions | Read-only token PR CI verified; Cloudflare preview failed/not deployed; continue DNS/redirect audit |
| PerchReedsy | PR #6 full diff/status | GitHub CI verified; Cloudflare build blocker; request streaming limit and full decoder validation remain |
| Capitol Lens | Review endpoint and requirements | Boolean expected_count defect confirmed; locate actual test suite before patch |
| IP Mint | Root package manifest | Activation/deployment not verified; audit contract config, environment requirements and free operating cost |
| MycoMind Portfolio | Root package manifest | Audit local vendor tarballs, license/provenance and deployment asset paths |
| QuoteCheck | Root package manifest | Vite/TanStack/Nitro/Cloudflare, Vitest and Playwright; continue analyzer/auth audit |
| MycoMind Unified | Root package manifest | Compare source/packages with XX1; preserve current ledger PR |
| MycoMind XX1 | Root package manifest | Compare source/packages with Unified; do not retire |
| Appeal Mail | Root package manifest | Versioned runtime/pricing release dependencies; audit release provenance and lockfile |
| Humboldt Records Watch | Root package manifest | Verify pnpm lockfile, workflows, DB migration safety and tests |
| Redact Desk | Python project manifest | Optional OCR engines and PDF/image stack; locate source tests and deployment profile |

### New audit findings and decisions

- TrustTrace PR #17 is now CI-verified, but its Cloudflare preview is explicitly not deployed. Do not describe it as a successful deployment.
- IP Mint is a dormant activation candidate until deployment evidence, wallet/auth boundaries, contract network configuration, and no-cost hosting assumptions are verified. Existing Stripe/Pinata/PostgreSQL declarations do not prove active billing or current spend.
- MycoMind Portfolio vendors multiple internal packages as local tarballs. Treat those tarballs as release artifacts: preserve checksums/provenance and license notices; avoid copying source engines into the portfolio repo.
- Appeal Mail's GitHub release tarball dependencies create a useful shared-runtime seam. Do not replace them with copied implementation files.
- Capitol Lens boolean count validation should be fixed only after the real tests are located and an exact-candidate approval design is agreed in code. Count-only approval remains the more significant integrity risk; no partial patch submitted.

### Exact next actions

1. ParcelProof: investigate Cloudflare Pages workflow failure and verify lockfile consistency without changing main; retain PR #7 CI success evidence.
2. PerchReedsy: inspect Cloudflare build logs via the existing build link; add bounded request streaming before JSON parsing and full image decoder tests only on a feature branch.
3. MailMyPDF Platform: reconcile PR #32/#34 and document the boundary between in-memory and durable idempotency.
4. MycoMind Unified/XX1: compare server routes, project execution, Book Studio integration, package exports, tests and commit ancestry; do not select a canonical repo from manifests alone.
5. Capitol Lens: locate test files using repository tree/code search; then test boolean rejection and exact candidate ID/hash approval with transactional revalidation.
6. IP Mint: inspect app routes, Hardhat config, contract source, environment variable names (never values), lockfile and deployment evidence; do not run paid or chain deployment commands.
7. MycoMind Portfolio: inspect vendor tarball metadata/checksums and verify every portfolio link/asset against live deployment evidence.
8. Continue active repository inventory, prioritizing current products and avoiding archived/successor duplicates.

### Evidence discipline update

- PR #7 and PR #17 are CI-verified on their feature branches only.
- TrustTrace's Cloudflare check is failed/not deployed.
- PerchReedsy's Cloudflare check remains failed/unresolved.
- No production deployment, live health check, local command execution, merge, secret access, production data modification, paid resource or repository setting change was performed in this run.


### Additional targeted inspections — 2026-12-16

- Inspected MycoCommander package.json and CI workflow. It is a private self-hosted Mac control/MCP bridge, Node >=22.12, with @modelcontextprotocol/sdk, @wonderwhy-er/desktop-commander 0.3.5 and Zod. CI declares contents: read and runs npm install, environment check and node --test. Lockfile presence was not verified in this run, so do not replace npm install with npm ci until package-lock.json is confirmed. Security priority remains filesystem path/symlink/TOCTOU boundaries and strict separation between local and remote control.
- Inspected MycoMind Studio package.json. It is a private local control-plane service with Node's built-in test runner, a syntax-check lint command, OpenTelemetry API and Temporal client. No test execution or deployment evidence retrieved this run.
- Inspected IP Mint Hardhat config. Solidity 0.8.20; configured Polygon, legacy Mumbai and Base RPC endpoints; deployer account is populated from DEPLOYER_PRIVATE_KEY when supplied. This is configuration only. No key values were accessed. Mumbai is a legacy testnet target; verify current supported network before any future testnet work. Never run deploy scripts as part of this audit.
- Attempted root package manifests for ContentForge AI and Private Office 2; both returned 404. This means the guessed root package.json path is absent or inaccessible, not that the repositories contain no build system. Locate their actual source trees before classifying.
- Attempted IP Mint .github/workflows/ci.yml and MycoMind Portfolio .github/workflows/deploy.yml; both returned 404 at those exact paths. No CI absence or deployment absence is inferred from these path-specific misses.

| Repository | Scope | Status / next action |
|---|---|---|
| MycoCommander | Root manifest and CI workflow | Node 22 MCP bridge; verify lockfile, tests and filesystem boundary |
| MycoMind Studio | Root manifest | Local control plane; inspect source, tests and persistence |
| IP Mint | Manifest and Hardhat config | Network configuration present; deployment not verified; audit contract/auth/storage/costs without deployment |
| ContentForge AI | Guessed root manifest returned 404 | Locate actual project manifest/tree |
| Private Office 2 | Guessed root manifest returned 404 | Locate actual project manifest/tree |



## Current run — 2026-12-17

### Work completed

- Refreshed the live GitHub owner inventory: **77 repositories returned, 64 non-archived and 13 archived**. This supersedes the 2026-12-15 count of 76; inventory counts are not audit-completion counts.
- Rechecked ParcelProof manifest, lockfile, and CI on main. Manifest is version 0.2.0 with exact dependency versions and Node >=22.13. Lockfile root is version 0.1.0 and root dependency specs say `latest`; keep this classified as a lockfile reproducibility warning, not a proven npm ci failure. Main CI config uses Node 22.13.1, `npm ci`, `npm test`, and `npm run build`. PR #7 head `ea1a95cb81bdd2d8e9bd8626314b4c4b0e74b33c`; commit-associated Actions run [49618004008](https://github.com/mycomind4-arch/ParcelProof/actions/runs/49618004008) completed successfully. PRs #3–#7 remain open/draft per PR fetches; no merge or deployment performed.
- Rechecked TrustTrace PR #17 head `7ae7d37338a8c6e74179dc91ee54cd07d1de67a2`; commit-associated Actions run [49618419919](https://github.com/mycomind4-arch/TrustTrace/actions/runs/49618419919) completed successfully. This verifies CI only; separate Cloudflare preview remains unverified/failed per previous evidence.
- Rechecked MycoMind Unified audit-ledger PR #2: open, draft, mergeable at fetched state; branch `docs/github-portfolio-audit-ledger-20261215`, head `f8e260ba86c589a6e298d5b1e0292f25298b4579`. Its branch file is not present on main; ledger remains PR-only until reviewed/merged. No workflow run was associated with that documentation commit.
- Inspected `ruth-solv-flow` README, Supabase `config.toml`, and shared Cloudflare AI helper. README describes an auth-free build with all routes public and Supabase JWT verification disabled. Config explicitly sets `verify_jwt = false` for analyze-risks, analyze-problem, generate-solutions, generate-execution-plan, public-analyze, civic-deep-analysis, ai-coach, and import-fairprocess-case. This is a high-priority access-control finding, not proof of data disclosure. Before production use, inspect every function's own authorization, CORS, rate limits, input validation, tenant isolation and data writes. Shared AI helper calls Cloudflare Workers AI with max_tokens 4096 but no visible per-user quota or request timeout in the inspected portion; actual cost exposure/rate controls need function and account-plan verification. No secrets inspected.
- Inspected CodeSale Finder README, requirements and Streamlit app. Stack: Python, Streamlit, SQLite, Playwright, OCRmyPDF, pdfplumber, RapidFuzz, pandas, Pillow and crawl4ai. Requirements are broad minimum-version ranges, no repository LICENSE was found at root, and the attempted `tests/test_matcher.py` path returned 404 (test-suite absence not established). App exposes classifications such as confirmed government taking and possible pressured sale; README includes caution that causation must not be asserted without supporting lien/foreclosure/deed evidence. Next inspect classifier/matcher/database code, data provenance, confidence wording, SQLite backup and privacy controls. Do not publish unsupported allegations.
- Inspected `gov-reply` README, package manifest and CI workflow. The workflow contained literal backslash-n sequences inside the step name where a separate `run` key should be, so the intended browser PDF build step was not represented as a valid YAML step. Created branch `fix/ci-browser-build-step-20261217`, changed only `.github/workflows/ci.yml`, commit `b4e3502d7741b933d6ce967d199f2b84bf8aa1ad`, and opened draft [PR #5](https://github.com/mycomind4-arch/gov-reply/pull/5). GitHub Actions validation is pending; no local YAML parser/tests were run. PR is open/draft and not merged.
- Inspected Anything README/package scripts and `apex/README.md`. APEX is documented as the canonical product within that repo; local owner dashboard binds to loopback, uses optional owner token for POST operations, and explicitly warns that this token is not production authentication. Local JSON state is single-host only. Generated-code execution is explicitly not a security-isolated container. Keep this distinct from hosted financial automation; do not add payment/trading/money-movement capabilities without a separate security review and explicit authorization.
- Inspected `gov-reply` workflow/package: Node 22, npm install, typecheck, Vitest, esbuild browser bundles and Wrangler dry-run are configured. No passing Actions run for the new fix claimed yet.

### New PR register entry

| Repository | PR | Scope | Evidence |
|---|---:|---|---|
| gov-reply | [#5](https://github.com/mycomind4-arch/gov-reply/pull/5) | Correct malformed browser-build workflow step | Branch/commit created; GitHub Actions validation pending |

### Updated inventory and priorities

- Live inventory now 77 total / 64 non-archived / 13 archived.
- New high-priority review: `ruth-solv-flow` Supabase functions have JWT verification disabled in config; inspect function-level authorization before any production use.
- New product review: `code-sale-finder` needs classifier evidence/provenance review, bounded dependencies, test discovery and license clarification.
- New CI fix: `gov-reply` PR #5 awaiting GitHub workflow validation.

### Exact next actions

1. Check [gov-reply PR #5](https://github.com/mycomind4-arch/gov-reply/pull/5) Actions run on commit `b4e3502d7741b933d6ce967d199f2b84bf8aa1ad`; fetch failing job logs if any. Do not claim verified until completed successfully.
2. Ruth Solv Flow: inspect all eight edge functions for explicit auth, ownership/tenant checks, CORS, rate limits, write behavior and prompt-injection handling; propose a safe access-control PR only after mapping public endpoints intentionally required.
3. CodeSale Finder: inspect classifier, matcher, schema, scraper and tests; ensure evidentiary classifications cannot imply causation without source records.
4. ParcelProof: retain lockfile warning and existing PRs; obtain detailed Cloudflare Pages failure evidence before modifying deployment configuration.
5. Continue source-level comparison of MycoMind Unified and XX1; do not select a canonical successor from manifests alone.
6. Continue high-value active inventory and update exact branch/PR/run evidence.


### Follow-up evidence — 2026-12-17

- gov-reply PR #5 Actions run [50097191779](https://github.com/mycomind4-arch/gov-reply/actions/runs/50097191779) was still queued when checked; job `test-and-build` queued with no conclusion. PR #5 remains open/draft/mergeable at the fetched state. Do not mark the workflow fix verified until the run completes successfully.
- Deeper Ruth Solv Flow inspection confirms the auth-free README statement is reflected in `supabase/config.toml`: JWT verification is disabled for all eight functions. The `analyze-problem` and `public-analyze` handlers accept requests and invoke Cloudflare AI without visible user authentication in the inspected handler code; both set wildcard CORS. Public analysis may be intentional, but it needs abuse controls, quotas and a documented public endpoint boundary.
- More seriously, `supabase/functions/import-fairprocess-case/index.ts` contains an apparent incomplete auth-check block: after `// Auth check`, there are unconditional Unauthorized responses and unmatched closing braces around Supabase service-role client creation. The inspected source excerpt is not syntactically coherent as shown. Treat this as a likely compile/runtime blocker requiring full-file and current CI verification before any repair. Do not invent the intended authorization implementation; it must validate the caller's JWT, identify the caller, verify case-level permission, and only then use service-role access. No change made.
- CodeSale Finder classifier inspection found that `confirmed_government_taking` is returned when a government-sale transfer type and any prior lien are present after a notice. The code does not establish that the code-enforcement lien caused the sale or that the required legal chain is complete. The README's caution helps, but the UI label overstates the evidence. Safer next change: rename to a factual sequence label (for example, government sale after notice with lien present) and reserve confirmed-taking language for independently verified source documents and explicit human review. Tax-deed branch itself says causation is not necessarily established. No change made.
- CodeSale Finder's default DB is `data/codesale.db` adjacent to the source tree; inspect .gitignore and repository tree before any test or import. Do not run scraper/import commands against real data as part of an audit.


- Final check for this run: gov-reply PR #5 job `test-and-build` (job ID `154458894215`, run [50097191779](https://github.com/mycomind4-arch/gov-reply/actions/runs/50097191779)) had moved from queued to **in progress**; no conclusion available before this run ended. MycoMind Unified audit-ledger PR #2 remains open/draft; ledger head is being advanced on its existing branch only.


## Current run — 2026-12-18

### Live reconciliation and new findings

- Re-ran the installed-repository inventory for owner prefix `mycomind4-arch`: 77 repositories returned in one page; 64 non-archived and 13 archived in this snapshot. Inventory only; this is not a full audit of all 77.
- Rechecked ParcelProof live repository metadata: public, MIT, default branch `main`, last pushed 2026-12-15. Open draft PRs #3–#7 remain open. PR #7 head `ea1a95cb81bdd2d8e9bd8626314b4c4b0e74b33c`; Actions #49618004008 succeeded. Recent main Actions run #49617958960 failed; exact job-level cause was not yet retrieved. Keep pilot active; no merge/deploy.
- Rechecked Gov Reply PR #5. Actions run #50097191779 completed **failure**. Job #154458894215 shows dependency installation and restored `Build browser PDF engine` step passed; `Typecheck` failed; unit tests and Cloudflare dry-run were skipped. Root typecheck diagnostics are not present in the job-step summary. PR remains draft. Next action: retrieve check-run annotations/log details if available, inspect TypeScript sources on the PR head, fix only diagnosed errors, then rerun.
- Re-inspected Ruth Solv Flow `supabase/config.toml`: all eight configured functions have `verify_jwt = false`. This is a significant authorization review item; do not flip the global setting blindly because public analysis may be intentional. Inspected `supabase/functions/import-fairprocess-case/index.ts`: the request handler contains unconditional Unauthorized responses and structurally unmatched closing braces around the auth/service-role setup, strongly indicating a compile/runtime blocker. It also constructs a problem with `user_id: 'anonymous'`. No credentials or secret values inspected. Do not patch without understanding schema and caller identity; next action is map JWT verification, authenticated user lookup, case-level authorization, and service-role boundary, then add tests.
- Re-inspected CodeSale Finder `classifier.py`. The `confirmed_government_taking` branch is triggered by notice + any lien before a transfer + a government deed type. That evidence establishes a recorded sequence, not that the lien caused the sale or that the transfer was a legally confirmed taking. Tax-deed branch itself says causation is not necessarily established. No test files were found in the returned repository tree filter; verify complete tree before changing labels. Next action: introduce a neutral factual label for the sequence and regression tests that explicitly distinguish sequence from causation; update UI labels and docs together.
- MycoMind Unified audit ledger PR #2 remains open/draft on `docs/github-portfolio-audit-ledger-20261215`. Current ledger blob SHA before this append: `d61dca36e217b43c1bdb03b69430068d7930a5da`.
- Gov Reply PR #5 head is `b4e3502d7741b933d6ce967d199f2b84bf8aa1ad`; workflow fix itself passed its named browser PDF build step, but full CI is not verified because typecheck failed.
- CodeSale Finder dependencies from `requirements.txt` are broad lower bounds (Streamlit, RapidFuzz, Playwright, Crawl4AI, OCRmyPDF, Pillow, pandas, pdfplumber, requests). No license/test conclusion should be inferred from this one file.
- ParcelProof's latest recent Actions list includes two successful runs for PR #7 and a failed main run #49617958960. The prior PR #7 success remains valid for its own commit; do not conflate it with main health.
 
### Exact next actions

1. ParcelProof: inspect failed main run #49617958960 job details and existing Cloudflare Pages failure; then reconcile lockfile root metadata without switching to `npm ci` until verified.
2. Gov Reply: diagnose TypeScript failure in PR #5 using check annotations/logs and source; tests and Cloudflare dry-run were skipped.
3. Ruth Solv Flow: map auth for all eight functions and repair import function only after schema/identity/case ownership are established.
4. CodeSale Finder: inspect full tree, test conventions and UI consumers; correct overclaiming classification with focused regression tests.
5. Continue the existing priority queue: PerchReedsy streaming limit; Capitol Lens hash-bound approvals; MycoMind Unified/XX1 source comparison; MycoCommander filesystem tests; AccessForge PDF isolation.

### Safety and verification boundary

No PR merged, no production deployment, no production data modified, no repository settings changed, no secrets accessed, and no paid services added during this run. No local test commands were run. Gov Reply PR #5 is **failed CI**, not verified. ParcelProof PR #7 is CI-verified only for its branch commit, not production-deployed.


### Additional December 18 source-level audit evidence

- PermitSignal full recursive tree is not truncated. It contains a substantive test suite (`tests/test_*.py`), CI workflow, Docker configuration, pinned `pyproject.toml` runtime/dev dependencies, and `upstream.lock.json`. Optional extraction engines (Crawl4AI, Docling, PaddleOCR) are pinned to Git commits and are optional extras, not core runtime dependencies. Its `PRODUCTION_READINESS.md` explicitly says public production is not approved and lists authentication, browser localStorage API-key handling, outbound SSRF/egress, source reliability, extraction quality, rate limiting, retention/backups and observability as gates. No deployment verified; do not add paid infrastructure.
- CodeSale Finder recursive tree is complete and contains only root application modules and scraper directory; no test directory or GitHub Actions workflow was found. No root LICENSE file was found. README calls the first class "Confirmed government taking" based on notice → lien/judgment → government sale → deed; classifier code actually checks a prior lien plus one of several deed types and cannot prove the lien caused the transfer. App dashboard repeats this as "Confirmed government takings". This is a user-facing overclaim. Do not change the classifier alone: next change must update classifier key, label, README, dashboard metrics and tests together, with tests for sequence-without-causation.
- MycoMind Unified and XX1 root trees share identical blob SHAs for several common configuration/source files, including `LICENSE`, `THIRD_PARTY_NOTICES.md`, `index.html`, `vite.config.ts`, `run.sh`, `frontend`, and `backend` directory roots. Their root `package.json` and `package-lock.json` differ, and XX1 additionally has a `workspace/` directory. This is stronger evidence of shared lineage, not proof of which is canonical. Continue comparing backend/frontend/package trees and commit histories; preserve both.
- PermitSignal package metadata pins FastAPI 0.168.0, Pydantic 2.11.7, HTTPX 0.28.1 and pypdf 7.3.1; optional heavy engines are Git-commit pinned. No package-specific extraction should be done until licensing and upstream notices are checked.
- ParcelProof failed main Actions run #49617958960 returned an empty jobs collection through the available endpoint. Exact cause remains unavailable from that evidence. PR #7 CI remains green for its own feature branch.
- Gov Reply PR #5 failure is specifically the TypeScript `Typecheck` step after the restored browser PDF build succeeded. Tests and Cloudflare dry-run were skipped. Check-run detail endpoint was unavailable through the connector; no guessed TypeScript fix was made.


## Current run — 2026-12-19 (corrected append)

### Live inventory and pilot
- Current `list_repositories(owner="mycomind4-arch", page_size=100, page_offset=0)` returned 72 repositories: 59 non-archived and 13 archived. This conflicts with earlier 77-item notes; use 72 as the latest returned snapshot and investigate pagination/visibility differences before claiming completeness.
- ParcelProof remains the pilot, public and MIT. PR #7 is open/draft; its own Actions #49618004008 passed. Main run #49617958960 failed, but the workflow-jobs endpoint returned an empty jobs collection. Exact cause unknown. Do not equate PR CI with main health or deployment.
- Recent ParcelProof runs: #49618004008 and #49617983123 succeeded, #49617979411 failed, #49617961646 cancelled, and main #49617958960 failed. No deployment verified.

### Gov Reply diagnosis and change
- PR #5 Actions #50097191779 failed in `Typecheck` after dependency installation and `Build browser PDF engine` succeeded. Retrieved log diagnostics: TS7016 for `../client/form-core.js` imported by `tests/form-core.test.ts`, and TS7006 for callback parameter `f` because the imported API lacked a declaration/result type. Unit tests and Cloudflare dry-run were skipped.
- Inspected `client/form-core.js` and its test. Added `client/form-core.d.ts` on existing branch `fix/ci-browser-build-step-20261217`, commit `e156ec8e083b1dfa454c9df64292f0f8ddbaa5f0`. It declares `inspectForm`, `fillForm`, `PDFFormField`, and the inspection result. This is a targeted response to observed errors, **not yet CI-verified**. Recheck the new Actions run.
- GitHub metadata reports no license for Gov Reply. Do not extract/reuse its PDF engine until licensing is clarified.

### Exact next actions
1. Gov Reply: verify Actions triggered by commit `e156ec8e083b1dfa454c9df64292f0f8ddbaa5f0`; require typecheck, tests, Cloudflare dry-run and shared-UI checks to pass before calling PR #5 verified.
2. ParcelProof: retrieve alternate check-run/job details for #49617958960 and inspect deployment records; do not alter lockfile until diagnosed.
3. Ruth Solv Flow: map all eight function auth boundaries and case ownership before any JWT/service-role changes.
4. CodeSale Finder: revise classifier, dashboard metrics, README and regression tests together to distinguish event sequence from causation.
5. PermitSignal: retain free architecture; prioritize authentication, SSRF/egress and API-key handling.
6. Continue PerchReedsy request limits, Capitol Lens hash-bound approvals, Unified/XX1 comparison, MycoCommander filesystem tests and AccessForge PDF isolation.

### Verification boundary
- Inspected live GitHub metadata, recursive trees, recent Actions, and Gov Reply job logs for ParcelProof, Gov Reply, Ruth Solv Flow and CodeSale Finder; reviewed PermitSignal architecture notes.
- No local commands were run. Gov Reply declaration change awaits CI. No new application PR was opened; change is an additional commit to existing draft PR #5.
- No merge, production deployment/data change, secret access, repository-setting change or paid resource creation.


### Additional live checks — 2026-12-19
- Gov Reply Actions run #50510861403 on PR #5 commit after declaration addition is in progress. Job #155854622137 shows install, browser PDF build, and TypeScript typecheck all **passed**; unit tests are currently running, Cloudflare dry-run and shared-UI checks are pending. Do not yet call the complete run green.
- MycoCommander recursive tree confirms `src/security/approved-paths.js`, `src/safe-filesystem-tools.js`, and tests for approved paths, filesystem tools, and workspaces. The resolver canonicalizes target and approved roots with `realpath`, checks containment using `path.relative`, and tests rejection of outside paths and symlink escapes. Main CI #50268808372 passed environment check and `npm test`. This is useful evidence of a permissioned read-only filesystem component, but not a general OS sandbox; arbitrary shell command safety remains a separate boundary. No change made.
- PerchReedsy main tree is complete (not truncated), includes `wrangler.jsonc`, Worker build workflow, LICENSE, TESTING.md, and Worker-specific `image_worker/requirements.txt`. Recent PR branch runs #49365838090, #49365064157 and #49364962538 succeeded. These are CI checks on the feature branch; no deployment inferred.
- Capitol Lens main tree confirms frontend build workflow, root and frontend Node manifests/lockfiles, backend requirements, and `backend/app/routers/review.py`. Recent main CI #47995444798 succeeded. The earlier candidate-count approval concern remains a source-level finding; no patch made.
- Current repository inventory result is 72 (59 active, 13 archived), superseding the earlier 77-item note only as the latest returned connector snapshot. Do not treat this as definitive until pagination/visibility differences are reconciled.
- Ledger history was preserved from the prior Git blob and restored before this append. Latest ledger update commit: `b9e312ec8f74ee17dd5f7b612240e3ad02083c4e`.


### Gov Reply follow-up — 2026-12-19
- After adding `client/form-core.d.ts`, Actions run #50510861403 showed browser PDF build and TypeScript typecheck passed, but unit tests failed: 17/18 passed. Failure is `tests/ui-contract.test.ts:18`: expected `wrangler.toml` to contain `not_found_handling = "single-page-application"`; current `[assets]` block omitted it. Cloudflare dry-run and shared-UI checks were skipped.
- Verified current Cloudflare Workers Static Assets documentation: `assets.not_found_handling = "single-page-application"` is the documented SPA fallback setting, and can be combined with `run_worker_first = ["/api/*"]`. Added that exact setting to `wrangler.toml` on the existing PR #5 branch, commit `393cf92f0f4ddde1a9ce039577f135f6b3de454f`. This matches the existing repository contract test and official Cloudflare configuration. Await the new Actions run; do not claim preview/deployment success.
- Source: Cloudflare Workers documentation, [Single Page Application routing](https://developers.cloudflare.com/workers/static-assets/routing/single-page-application/) and [Wrangler configuration](https://developers.cloudflare.com/workers/wrangler/configuration/).
- Gov Reply PR #5 is still one coherent draft PR containing the browser-build workflow repair, PDF form-engine declarations, and the SPA asset fallback correction. Remaining verification: full unit suite, Wrangler dry-run, shared UI check.
- MycoCommander live tree contains read-only filesystem tools and dedicated tests. Resolver uses `realpath` on requested/approved paths and a `path.relative` containment check; tests cover outside paths and symlink escapes. Main CI #50268808372 passed environment check and `npm test`. This is not a general OS sandbox; shell-command boundaries remain separate.
- PerchReedsy main tree is complete and includes Worker build workflow, LICENSE, TESTING.md, Wrangler config, and image-worker requirements. Three recent PR branch CI runs #49365838090, #49365064157 and #49364962538 passed; no deployment inferred.
- Capitol Lens main tree confirms frontend build workflow, root/frontend lockfiles, backend requirements and review endpoint. Main CI #47995444798 passed; candidate/hash approval concern remains unpatched.
- Latest Gov Reply Actions snapshot: #50510971103 queued/pending, #50510861403 completed/failure, #50097191779 completed/failure, #50097156522 completed/failure.
