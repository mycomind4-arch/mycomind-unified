# MycoMind Prompt Pack Capability Library

**Implementation checkpoint:** 2026-12-24
**Scope:** Local-first import and first runtime integration of the owner's Legacy-Asset-Productization prompt-pack archive. This is not a claim that every product is a complete standalone application.

## What was inventoried

The latest source register is `OS-Systems/Product-Dossiers-PDF/OS-SYSTEMS-DOSSIER-INDEX-v2.6.md`, not the older v1.4 index. It records 31 original folders (including duplicates), 739 consolidated files, 515 non-empty Google Docs pointers, and 31 build-spec files representing 24 systems/editions. The separate recovered Prompt-Systems archive adds source ZIPs and editable exports. A Google Docs pointer is metadata, not prompt content.

The imported catalog currently contains **64 records** covering:

- 28 source dossiers / product editions, including Deal Closer, Emotional Edge, Master Edge, Self-Employed Edge, Day Trader Edge, Marketing Edge, Emergent Edge, Creative Finance, Creative Financing Edge, Affiliate Kernel, Decision OS, Brokers Transaction, AcquireFlow, Proof or Kill, roofing, municipal, county, home services, FundFlow, BookForge and related systems.
- Additional prompt libraries and vertical editions, including the two Lovable libraries, Creative Finance Broker Edition, and 13 MailaPDF/MailMyPDF platform and vertical build prompts.
- Recovery backlog entries for AI Wealth Optimization, OptiTax, Light Asset Creation, DSR Service Businesses, Prompt Pack Infrastructure Suite, IP Mint, NovaForge, Prompt Forge, AI IP Holding Company assets and the individual packs in Prompt Packs Collection.

The catalog is stored locally at `~/.mycomind/prompt-packs/catalog.json`. The 13 MailaPDF source prompts are registered as source files and retrieved through bounded, allowlisted source reads; they are treated as product-build blueprints, not executable instructions. The importer copies build specifications, extracts the 28 current dossier PDFs to searchable text, and preserves the recovered editable Prompt-Systems source tree plus the 13-file MailaPDF/MailMyPDF build-prompt library. The local source store is outside the Git repository; proprietary prompt text is not added to the public repository.

## Installed capability surface

- **55 specialist skills** installed under `~/.mycomind/workspace/agent/skills/<skill>/SKILL.md` and mirrored under `~/.agents/skills/mycomind-*/SKILL.md` for Codex.
- **Installed skill set:** Deal Closer, Emotional Edge, Master Edge, Self-Employed Edge, Day Trader Edge, Marketing Edge, Emergent Edge, Creative Financing Edge, Creative Finance, Affiliate Kernel, Decision OS, Brokers Transaction, Creative Finance Broker Edition, AcquireFlow, Proof or Kill, AI Roofing, Municipal Building Department, County Code Enforcement, Home Services, Prompt Pack Creator & Seller Success, Lovable Advanced Feature Library, Lovable Workflow Platform Library, Deathbed Regret Predictor, FundFlow, Ruthless Problem Solver, BookForge AI, MailaPDF Core, Notice Respond, Appeal Mail, Immigration Mail, Dispute Mail, Small Business, Records Requests, Code Enforcement, Benefits Appeal, Private Office, Insurance Claims, FairProcessMaps and MailaPDF Platform.
- **Catalog status:** 22 recovered, 16 source-bounded, 1 partial, 3 review-required and 22 reconstructed records. The 22 reconstructed specs are newly authored local replacements; their original Google Docs bodies remain pointer-only. Six reconstructed records are held from skill installation because of regulated scope, unresolved identity or parent-catalog status.
- **Source availability:** 48 packs have a registered build/reconstruction/review spec, 29 have dossier text, and no registered spec/dossier files are missing from the imported catalog. The 22 reconstructed specifications are local derived documents; their original Google Docs prompt bodies remain unrecovered.
- **34 source-derived build-spec Markdown files** plus 24 newly authored reconstruction/companion/review specifications are stored locally.
- **28 dossier text extractions** available for bounded retrieval.
- **64 catalog records** with explicit recovery state, provenance notes, workflow outline, safety boundaries and skill/engine references.
- **23 MCP tools** exposed by the built-in `MycoMind Prompt Pack Library` plugin:
  - `mycomind_capability_references`
  - `mycomind_capability_search`
  - `mycomind_prompt_packs_list`
  - `mycomind_prompt_pack_inspect`
  - `mycomind_prompt_pack_read_spec`
  - `mycomind_prompt_pack_read_dossier`
  - `mycomind_prompt_pack_read_source`
  - `mycomind_prompt_pack_search_source`
  - `mycomind_prompt_pack_evaluate_gate`
  - `mycomind_problem_priority_score`
  - `mycomind_proof_or_kill_verdict`
  - `mycomind_creative_finance_amortization`
  - `mycomind_fundflow_opportunity_score`
  - `mycomind_business_capacity`
  - `mycomind_true_rate_calculator`
  - `mycomind_offer_margin_calculator`
  - `mycomind_pipeline_forecast`
  - `mycomind_cash_forecast`
  - `mycomind_acquireflow_sde_normalize`
  - `mycomind_acquireflow_triage`

AcquireFlow now has two source-derived deterministic engines: SDE normalization and evidence-backed five-factor deal triage.

The 16 newly installed reconstructed skills are Light Asset Creation, Prompt Pack Infrastructure, Prompt Forge, Niche Validation, Lead Generation, Lovable Prototype Mastery, Multi-Channel Outreach, High-Ticket Sales, Delivery Handover, Recurring Revenue, Analytics Optimization, AI Co-Founder Launch, AI Profit Engine, Prompt Pack Niche Research, Lovable Website Flipping and Extreme-Value Single-Input Packs. Six reconstructed specs remain uninstalled: AI Wealth Optimization, OptiTax, DSR Service Businesses (acronym unresolved), IP Mint, the Prompt Packs Collection parent and AI IP Holding Company assets. NovaForge now has nine unique recovered source texts (ten PDFs including one exact duplicate) but remains blocked pending resolution of conflicting token/payout doctrines and qualified legal review.

FundFlow remains partial: its original Proposal Project Manager and Donor Cultivation Tracker prompts are still missing. Newly authored replacements are documented separately at FUNDFLOW-MISSING-MODULES-RECONSTRUCTION-v1.0.md and are not attributed to the original prompts.

The 13 MailaPDF entries are source-grounded product-build skills. Their existing-runtime reuse map is preserved locally at `~/.mycomind/prompt-packs/index/MAILAPDF-RUNTIME-MAP.md` and is also included in each skill: Notice Respond, Records Requests, immigration RFE, SSA reconsideration, insurance appeals and Private Office already have partial or specialized workflow components; other verticals are mapped to shared engines or explicitly marked as needing dedicated workflows. They guide architecture translation and reuse of existing MycoMind document/workflow engines; they are not claims that those vertical applications are implemented or deployed.

## Engine layer

`packages/prompt-pack-engine` is the reusable, provider-independent engine package. It currently contains:

1. Catalog validation and multi-term search, including explicit reconstructed status and separate original-source recovery status.
2. A generic workflow gate that checks prerequisites, evidence references and required human approval.
3. The Ruthless Problem Solver's source-defined arithmetic-mean priority score (urgency, severity, cost of inaction and leverage potential; each 1–10).
4. Proof or Kill's three-state HOLD / PIVOT / KILL verdict logic. Missing proof defaults to HOLD / NEEDS-EVIDENCE; no irreversible action is executed.
5. A fixed-rate amortization/payment and remaining-balance calculator for Creative Finance. Assumptions are explicit; fees, taxes, insurance and legal terms are not inferred.
6. FundFlow's recovered five-factor (1–3 each) scorecard, with required evidence per factor, human-confirmed inputs, configurable 6/7 thresholds and hard-kill review. It never predicts funding success.
7. Self-Employed Edge's billable capacity and true floor-rate calculator, using integer-cent arithmetic for money inputs.
8. Shared offer gross-margin, weighted pipeline and dated cash-flow calculators, with explicit input assumptions and no inferred values.
9. AcquireFlow SDE normalization: includes only verified, evidence-backed add-backs/subtractions, excludes already-included items, and flags add-backs above 40% of net profit for review.
10. AcquireFlow five-factor deal triage: 1–3 scores with evidence refs, configurable score/multiple thresholds, and human-review states; the 4.0x multiple is an illustrative source example, not a universal rule.
11. Niche opportunity scoring: six owner-confirmed 1–5 factors, mandatory evidence refs and a research/pilot review status; no demand or revenue prediction.
12. Campaign metrics: descriptive CTR, CPC, conversion, CAC and ROAS calculations with null denominators and attribution caveats.
13. Prompt-pack quality audit: ten checks for IDs, provenance, license, schemas, prerequisites, safety, examples, tests, versioning and owner review; never activates a capability.

14. Reconstructed prompt-pack lifecycle: original source recovery status is stored separately from the availability of a newly authored specification. Reconstructed skills can be used as derived workflows only; six held records remain blocked.

These are deterministic calculations or gates. The model handles interpretation, synthesis and drafting; it must not invent numeric results or override gates. The 22 reconstructed documents live only in the private local library and are never represented as recovered prompt text.

## Source integrity and safety

- Original source folders, ZIPs, exports and dossiers were not modified.
- Source copies and extracted text live under the user's private `~/.mycomind` data home.
- No prompt body is reconstructed from a `.gdoc` pointer or filename.
- `source_bounded`, `partial` and `review_required` are real catalog states, not marketing labels.
- Marketing Edge's Creator phase is marked as a new replacement, not the missing original; the earlier Researcher version remains historical and Scaler prompt 29 remains flagged.
- Day Trader Edge remains process/journal software only: no trade calls, order execution, personalized position sizing or profit claims.
- Creative Financing Edge remains incomplete across Layers 3–5 and identity/legal-IP review is open.
- FundFlow exposes only the one recovered prompt; its other referenced prompts remain missing.
- Proof or Kill uses private proof, configurable constraints and a non-coercive verdict. Missing evidence does not automatically trigger KILL.
- Emotional Edge is limited to consent-respecting communication and emotional self-regulation; no covert profiling or coercion.
- Municipal/county workflows support evidence organization and drafting; authorized officials retain enforcement decisions.
- No paid services, billing, external outreach, publishing, filing, trades or transactions were activated.

## How MycoMind uses the library

1. MycoMind's native task-context loader searches the persistent skill directory and injects only the highest-relevance matches (up to six bounded skill files) for the current task. It does not load all 26 skills into every prompt.
2. Codex can independently discover the mirrored copies under its user skill directory.
3. The shared local MCP gateway exposes the Prompt Pack Library plugin to project and ordinary conversation workspaces.
4. The agent searches the catalog, inspects source status, and retrieves only relevant specification/dossier chunks.
5. A skill directs the agent through the source workflow, records provenance and unknowns, and calls deterministic engines where available.
6. Consequential actions remain under existing MycoMind permissions and owner approval gates.

The plugin is registered as a built-in in `apps/server/src/plugin-manager.ts`; the provider is `apps/server/src/providers/mycomind-prompt-packs-mcp.ts`.

## Remaining work

- Reconcile the full prompt-level IDs and exact prompt text into a versioned registry, including duplicate/legacy editions and source hashes.
- Add domain-specific workflow adapters for the 13 MailaPDF vertical build skills, mapped onto existing document-platform engines and the shared workflow runtime; do not duplicate the platform core.
- Add deterministic engines per system only where the build specification defines formulas, gates or schemas precisely; do not create generic scores for domains that have no validated formula. Recover original exports for the 22 reconstructed packs and reconcile them against the newly authored local specs.
- Add persisted workflow sessions, prompt-run history, input/output schemas, evidence links and approval records.
- Build a compact in-app Skills & Capabilities manager for discover/install/update/disable/version status without adding a permanent dashboard panel.
- Add exportable, portable capability bundles for the future independent Mac installable product. Keep private source content separate from public runtime code.
- Recover pointer-only source documents and review the three `review_required` packs before activating them.

## Verification boundary

The importer reported 26 installed skills, 28 dossier text extractions, no missing registered build specs, no missing registered dossiers, and no extraction errors. Focused engine tests passed 8/8. The prompt-pack engine suite passed (13/13) after adding FundFlow, capacity, true-rate, margin, pipeline and cash-flow engines; and `git diff --check` passed. The full monorepo typecheck was stopped to avoid compounding several concurrent CPU-heavy builds already running on the Mac; rerun it when the machine is idle. A separate full plugin-manager run had one pre-existing shared-gateway test time out at its 45-second limit; the new prompt-pack provider test itself passed in that run. No commit, push or deployment has been performed.

Compatibility continuation (2026-12-23): native retrieval from the persistent MycoMind skill directory was added and tested; the installer now preserves every existing skill file rather than overwriting a skill merely because it contains a generated marker. The focused workspace/document-tool suite passed 14/14, and the monorepo TypeScript check passed after the approval-gate source fix. Full production build and full monorepo suite were not rerun. No commit, push or deployment was performed.
