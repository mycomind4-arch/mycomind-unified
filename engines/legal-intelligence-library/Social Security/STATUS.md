# Social Security Pack — Status

- Version: 0.2
- Last reviewed: 2026-12-05
- State: source map, workflow inventory, and adult disability evidence-readiness engine implemented; deadline candidates are not calculator-ready.
- Inventory: 32 official sources, 4 workflows, 6 deadline/receipt candidates, 1 adult evaluation engine.
- Tests: 6 pack-integrity tests plus 7 disability-evaluation tests passing (stdlib unittest).

## Completed
- Official SSA public appeals pages and form pages cataloged.
- Official SSA-hosted CFR text added for Title II and SSI reconsideration, hearing, notice-receipt, payment-continuation, and medical-cessation provisions.
- POMS sections cataloged for reconsideration, iAppeals, medical CDR cessation, statutory benefit continuation, overpayment reconsideration, and response timeliness.
- Authority types separated: regulation, agency public guidance/form, and internal operating guidance.
- Workflows defined for initial disability application, medical reconsideration, medical cessation/CDR, and overpayment.
- Six candidate time-limit/receipt concepts recorded with sources and explicit unresolved validation requirements.
- Integrity tests verify unique source IDs, resolvable source references, POMS classification, distinct workflows, and that no candidate is calculator-ready.

## Important deadline findings
- General reconsideration and ALJ hearing requests are generally subject to 60-day periods measured from receipt of notice under the respective Title II/Title XVI regulations.
- The 5-day deemed-receipt rule is a separate rule element under 20 CFR §§ 404.901 and 416.1401.
- Medical-cessation continued-benefit elections are separate from the general appeal request period: Title II § 404.1597a and SSI § 416.996 describe a 10-day period after receipt. The current indexed SSA-792 form instructions describe receipt by SSA within 15 calendar days from the notice date. The pack preserves these formulations separately rather than assuming one formula.
- SSI nonmedical payment continuation under § 416.1336 is another distinct rule with a 10-day condition and a 60-day appeal period.
- POMS HA 01205.080 describes additional 3-business-day handling for OHO central-print documents; this is scope-specific and must not be applied to every SSA notice.

## Not yet completed
- Reconcile overpayment reconsideration with exact current Title II and Title XVI provisions and recovery consequences.
- Verify current revision/effective dates and historical versions of every operative regulation and form.
- Validate filing-date rules by channel and notice delivery method.
- Add the Appeals Council and federal court stages, reopening, good cause, representatives, evidence submission, and hearing procedures.
- Add insured-status, adult disability evaluation (20 CFR §§ 404.1520 and 416.920), medical listings, RFC, and California DDS/local-office source maps.
- Convert only independently reviewed rules into Deadlines & Procedure rule objects and add edge-case tests.

## Release gate
No deadline in this pack may calculate an actual due date until its candidate is promoted to a verified rule, independently reviewed, tested, and linked to the correct notice type, program, trigger, receipt presumption, filing channel, and effective date.


## Disability Evaluation Engine v0.1
- Added dependency-free evidence-readiness engine for adult SSDI, SSI, and concurrent claims.
- Keeps SSDI insured-status verification separate from SSI income/resource screening.
- Maps evidence to all five adult sequential-evaluation steps and related RFC/vocational review.
- Returns only evidence inventory readiness; it never decides eligibility or disability.
- Added seven unit tests; all pass.
- Added six official SSA/POMS source records for evaluation, listings overview, insured status, DLI/DFI, and SSI screening.

## Remaining evaluation gaps
- No calculation of quarters of coverage, DLI, SGA, countable SSI income/resources, or medical-vocational guidelines.
- No automated listing criteria comparison, RFC inference, or vocational determination.
- Need detailed evidence provenance objects, provider record request tracking, and period-specific rule/version snapshots.
