# Good Law & Treatment Research v0.1

Evidence-first research into later opinions citing a target case. This package does **not** certify that a case is good law.

## What it does
1. Accepts a CourtListener public opinion ID (or opinion resource URL).
2. Queries the CourtListener v4 `opinions-cited` graph for forward citations.
3. Retrieves the citing opinions and their cluster metadata.
4. Scans retrieved opinion text for candidate treatment language (overruled, abrogated, vacated, reversed, disapproved, limited, questioned, followed, reaffirmed, adopted).
5. Returns matched passages, case metadata, direct source links when supplied, coverage counts, retrieval errors, and explicit limitations.

Only the public opinion identifier is sent. This package does not submit user documents or confidential text.

## Important: not a citator
A citation count, citation edge, or phrase match cannot establish good-law status. Phrase matches may be quotations, dicta, negative treatment of a different authority, or context-dependent. The absence of a match is not proof of validity. Every result is labeled `needs_human_review` and `good_law_status: not_determined`.

Possible statuses:
- `potential_negative_treatment_found`
- `no_negative_signal_found_in_checked_sources`
- `insufficient_coverage`

No `good_law_confirmed` status exists.

## Setup
Standard library only:

    python3 -m venv .venv
    .venv/bin/python -m pip install -e .
    export COURTLISTENER_API_TOKEN="your-token"

Keep credentials out of source control. The API token is required before any request.

## Usage

    from courtlistener_treatment import CourtListenerTreatmentResearch
    researcher = CourtListenerTreatmentResearch()
    report = researcher.research(2812209, max_opinions=100, max_pages=5)

The example ID is for demonstration only. Use a target opinion ID confirmed by Authority Resolution or CourtListener.

## Privacy and limits
- Sends only a numeric public opinion identifier and API requests for public case records.
- Does not send case facts, document text, names of private parties supplied by the user, or search prompts.
- HTTPS only; refuses off-domain pagination URLs.
- Caps retrieval at 500 opinions and 20 graph pages per run.
- No live request is made by automated tests.
- API availability, authentication, throttling, data completeness, and source coverage can affect results.

## Tests

    python3 -m unittest discover -s tests -v

Tests use a fake transport and local fixtures only.

## Upstream documentation
- Citation graph: https://wiki.free.law/c/courtlistener/help/api/rest/v4/citations
- Case law / opinions and clusters: https://wiki.free.law/c/courtlistener/help/api/rest/v4/case-law
