# Legal Intelligence Library Catalog

| Package | Purpose | Status |
|---|---|---|
| Source Registry | Source metadata, version dates, verification freshness | v0.1; 9 tests passing |
| Citation Tools | Parse and normalize US legal citation candidates | v0.1; Eyecite 2.7.8; 6 tests passing including runtime integration |
| Authority Resolution | Resolve US case citations and preserve ambiguous candidates | v0.1; CourtListener adapter; 9 mocked tests passing |
| Good Law & Treatment | Find later citing opinions and surface candidate treatment passages | v0.1; 12 mocked tests passing; heuristic only, no good-law certification |
| Statutory Resolution | Parse U.S. Code, CFR, and California code citations; resolve official sources | v0.1; 16 tests; live OLRC Title 42 and GovInfo Title 20 smoke tests; optional local PUBINFO ZIP importer |
| Deadlines & Procedure | Deterministic date arithmetic from explicitly sourced rule objects | v0.1; 13 tests; no jurisdiction rules bundled |
| Disability Evaluation Engine | Adult SSDI/SSI evidence inventory, separate technical screens, five-step review checklist | v0.1; 7 tests passing; no eligibility verdicts |
| Document Assembly | Guided interviews and output validation | Planned; Docassemble studied |
| Case & Evidence | Parties, events, exhibits, provenance, timeline | Planned; audit existing Evidence Graph Engine |
| Contract Intelligence | Clause extraction, comparison, obligations | Planned; OpenContracts shortlisted |
| US Federal pack | Federal authority/source inventory | Starter source portals cataloged |
| California pack | California authority/source inventory | Starter source portals cataloged |
| Social Security pack | SSA rules, forms, appeals, evidence and adult disability review | v0.2; 32 official sources, 4 workflows, 6 deadline candidates; 6 integrity + 7 evaluation tests passing; deadlines not calculator-ready |
| IRS pack | IRS notices, administrative disputes and deadlines | Starter source cataloged |
| Immigration pack | USCIS forms, notices and procedures | Starter source cataloged |

## Deadline engine policy
The deadline calculator performs date arithmetic only from an explicit source-cited rule object. No federal, California, SSA, IRS, immigration, or court deadline rules are bundled. No holiday calendar is assumed.

## Reuse candidates to audit
- Existing PDF Engine — document rendering/extraction foundation.
- Existing Document Platform — document structure and workflows.
- Existing Evidence Graph Engine — possible case/evidence foundation.
- Existing Workflow Engine — reusable workflow orchestration.

Do not duplicate these until their interfaces, tests, licenses, and suitability have been checked.

## Open-source shortlist
See Research & Benchmarks/OPEN-SOURCE-REPOSITORY-REVIEW.md for repository review and licensing notes.

## Source data
The initial source portal/page list is in Source Registry/examples/official-source-starter-set.json. The entries are discovery starting points, not a comprehensive or legally verified corpus.

## Verification note
**Automated test baseline: 78 passing across six core packages and the Social Security pack/engine.** CourtListener tests are mocked. Statutory tests use fixtures; separate live smoke tests retrieved official OLRC Title 42 and GovInfo Title 20 XML.
- Statutory Resolution uses the current OLRC release point for optional U.S. Code text and GovInfo bulk XML for CFR text. The relevant CFR volume's internal AMDDATE is recorded separately from HTTP Last-Modified. California returns an official locator by default and can ingest a user-supplied local PUBINFO ZIP without MySQL; it preserves versions and does not certify historical applicability.
- Good Law & Treatment tests use fake CourtListener responses. No live API request has been made. The package sends only a public opinion ID when used live and always returns `good_law_status: not_determined`.
- Authority Resolution tests use a mocked CourtListener response. No live API request has been made; live lookup requires a CourtListener API token and deliberate data-submission authorization.
- Citation Tools uses a local virtual environment. After relocating this library, rebuild the environment from its manifest rather than relying on copied virtual-environment paths.
