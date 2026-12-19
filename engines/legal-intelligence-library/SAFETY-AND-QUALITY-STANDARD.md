# Legal Safety and Quality Standard

## Intended role
Components organize information, retrieve sources, extract text, calculate from explicit rules, and draft material for human review. They must not represent themselves as lawyers or imply generated output is a substitute for advice from a qualified attorney.

## Required answer provenance
Any output that states a legal rule or conclusion should carry:
- exact source identifier;
- issuing authority and source type;
- jurisdiction;
- citation or pinpoint reference, where available;
- effective date or applicable version;
- retrieval and verification timestamps;
- short explanation of how the source supports the statement.

If any required item is missing, label the result unverified or incomplete.

## Authority hierarchy
Do not flatten all sources into a single confidence score. Preserve source type and authority:
1. Constitutions, statutes, and duly promulgated regulations, as applicable.
2. Binding court decisions and procedural rules, within their jurisdiction and scope.
3. Official agency materials and decisions, with their legal status clearly identified.
4. Persuasive authority and secondary sources.
5. Commentary, articles, forums, and model-generated material.

The hierarchy varies by issue and jurisdiction. Do not infer binding effect merely from a source being official.

## Deadline safety
A deadline is not valid merely because a date was computed. Store:
- triggering event and date;
- governing rule and exact version;
- jurisdiction and tribunal or agency;
- counting convention;
- weekend and holiday treatment;
- service method and any extensions;
- calculation trace;
- review status and reviewer.

If a required fact or rule is uncertain, return needs_review, not a guessed date. Warn the user to verify deadlines with the tribunal, agency, or qualified counsel.

## Privacy and security
- Use fictional or public data in tests and demonstrations.
- Minimize collected personal information.
- Do not send confidential documents to an external AI service without explicit authorization and a documented data-handling review.
- Keep secrets out of source control.
- Apply access controls, audit logging, retention limits, and secure deletion in applications handling real cases.

## Output labels
Use explicit labels such as:
- verified_source: source identity and relevant passage checked;
- source_found_not_reviewed: source located but not evaluated;
- unverified_interpretation: generated interpretation awaiting review;
- needs_human_review: missing facts, conflicting authority, or high consequence;
- not_legal_advice: informational assistance only.

Never label an AI-generated conclusion as verified merely because it includes a citation.
