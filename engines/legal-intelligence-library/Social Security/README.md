# Social Security Jurisdiction Pack

Version 0.1 — source map and workflow inventory; not production-ready legal rules.

This pack supports Social Security disability and SSI application, reconsideration, continuing-disability-review cessation, and overpayment workflows. It is designed to integrate with the parent library's Source Registry, Citation Tools, Statutory Resolution, and Deadlines & Procedure packages.

## Authority handling

1. **Statutes and regulations** control where applicable. The eCFR is authoritative but unofficial; confirm controlling text and effective date against official Federal Register/CFR records when needed.
2. **POMS** is SSA internal operating guidance. It helps explain SSA processing but is not a statute or regulation and must never be represented as binding law.
3. **SSA public webpages and forms** are official agency instructions and operational resources. Record page/form revision and retrieval date; do not silently promote explanatory text into a legal rule.
4. Secondary sources are not rule authorities in v0.1.

## Included
- `sources.json`: official source register with authority labels and review notes.
- `workflows.json`: initial workflow map for application, medical reconsideration, cessation, and overpayment.
- `deadline_candidates.json`: sourced candidate time limits, deliberately marked **not calculator-ready** pending CFR/POMS reconciliation.
- `FORMS.md`: relevant forms and official destinations.
- `STATUS.md`: scope, validation status, gaps, and next work.

## Safety boundary

This is a research and workflow component, not a legal decision engine. It must not decide eligibility, insured status, disability, medical-vocational criteria, good cause, representative authority, or whether a deadline has legally been extended. Never calculate a filing deadline from a notice date alone without capturing notice type, date of receipt, program/title, filing method, and any extension or special election issue.

## Integration
- Source Registry: normalize records and track last verified date.
- Citation Tools: parse CFR/POMS citations and preserve pinpoints.
- Statutory Resolution: resolve 20 CFR Parts 404 and 416.
- Deadlines & Procedure: do not load any candidate until promoted to a verified rule with complete trigger, computation, exception, and effective-date semantics.

Sources reviewed on 2026-12-05. This is a retrieval/review date, not a claim that each source was amended that day. Recheck before production use.
