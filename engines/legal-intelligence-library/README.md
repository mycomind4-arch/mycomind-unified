# Legal Intelligence Library

A reusable, source-grounded legal technology foundation for future applications.

## Purpose
Build reusable components for legal research, document understanding, procedural workflows, evidence organization, and document assembly. This is infrastructure for AppealDesk, Gov-Reply, Fair Process Maps, MailMyPDF, and future products.

This is not a law firm, attorney substitute, or source of guaranteed legal advice. Applications must distinguish primary authority from commentary and AI-generated interpretation.

## Structure
- Source Registry — authoritative source metadata, jurisdiction, effective dates, verification history, and freshness.
- Citation Tools — local citation parsing and normalization.
- Authority Resolution — privacy-gated CourtListener case-citation lookup and ambiguity handling.
- Good Law & Treatment — later-citing-opinion retrieval and evidence-linked candidate treatment signals; does not certify good law.
- Document Assembly — guided interviews, field validation, and document generation.
- Case & Evidence — parties, events, evidence items, exhibits, provenance, and timelines.
- Deadlines & Procedure — jurisdiction-specific rules and explainable deadline calculations.
- Contract Intelligence — clause extraction, comparison, obligation tracking, and review.
- Jurisdiction Packs — separately versioned source collections and procedural knowledge.
- Research & Benchmarks — open-source evaluations, test corpora, licenses, and integration notes.

## Current implementation status

**Automated test baseline: 78 passing across six core packages and the Social Security pack/engine.** CourtListener tests are mocked; the statutory engine has been smoke-tested against official GovInfo and OLRC XML.
| Component | Status |
|---|---|
| Folder structure | Created |
| Source Registry v0.1 | Implemented; 9 tests passing |
| Citation Tools v0.1 | Eyecite 2.7.8 in isolated local venv; 6 tests passing including real parser integration |
| Authority Resolution v0.1 | CourtListener adapter; 9 tests passing with mocked transport |
| Good Law & Treatment v0.1 | Forward citation graph + opinion text heuristics; 12 mocked tests passing; no live request |
| Social Security Disability Evaluation v0.1 | Adult SSDI/SSI evidence-readiness engine; 7 tests passing; no eligibility determinations or automated deadline rules |
| Statutory Resolution v0.1 | Optional current-release U.S. Code XML retrieval; CFR extraction from GovInfo bulk XML; optional local California PUBINFO ZIP import; 16 tests passing plus live U.S. Code and CFR smoke tests |
| Deadlines & Procedure v0.1 | Sourced deterministic calendar/business-day arithmetic; no legal rules bundled; 13 tests passing |
| Official source starter set | 9 source portals/pages cataloged and structurally validated; not a complete law collection |
| Good-law/treatment research | Candidate treatment signal research implemented; authoritative good-law determination not implemented |
| Statutory resolution | v0.1 implemented; current U.S. Code and CFR retrieval verified; California local archive ingestion implemented; historical version selection remains incomplete |
| Deadline engine | Core arithmetic implemented; jurisdiction-specific rules and verified holiday calendars not bundled |
| Evidence graph | Planned; reuse existing Evidence Graph Engine after audit |
| Document assembly | Planned; reuse PDF Engine and existing document platform where appropriate |

## Non-negotiable quality rules
1. Every legal proposition shown as law must link to an identifiable source.
2. Record jurisdiction, issuing authority, effective period, retrieval date, and verification date.
3. Preserve historical versions; never silently replace the law that applied at an earlier date.
4. Distinguish statutes, regulations, court rules, opinions, agency guidance, and secondary commentary.
5. Citation extraction is not citation validation; validation requires resolving the cited authority and checking the relevant proposition.
6. Deadline calculations must expose the triggering event, rule, calendar assumptions, holidays, and calculation steps.
7. Never invent a filing deadline, legal authority, quote, case holding, or procedural requirement.
8. Human review is required for consequential legal conclusions and filings.
9. Keep private or sensitive case documents out of public test fixtures and third-party demos.
10. Check license obligations before adopting or redistributing code or datasets.

## Development approach
Build small, independently testable packages with documented interfaces. Prefer Python or TypeScript standard-library implementations where practical. Avoid paid APIs and hosted dependencies by default. Keep optional integrations behind adapters.

## First milestone
Six core packages have test coverage; the Social Security jurisdiction pack adds a separate 6-test integrity suite and 7-test evaluation engine. Next: create source-verified jurisdiction packs (starting with Social Security and California) before adding any real-world deadline rules.
