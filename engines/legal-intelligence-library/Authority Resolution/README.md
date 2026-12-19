# Authority Resolution v0.1

Provider adapter that resolves US case-law citation candidates against CourtListener's citation lookup API.

## Scope
- Resolves case citations supported by CourtListener's citation database.
- Preserves multiple matches as ambiguous; never silently selects one.
- Returns normalized citations, match metadata, source URL, lookup outcome, and review status.
- Marks good-law/treatment status as not checked.
- Requires explicit authorization before transmitting document text to an external service.

## Setup
Create a virtual environment and install only the standard-library package:

    python3 -m venv .venv
    .venv/bin/python -m pip install -e .
    export COURTLISTENER_API_TOKEN="your-token"

Do not commit API tokens. CourtListener API credentials are separate from the Eyecite local parser.

## Usage
Single citation lookup (transmits only that citation):

    from courtlistener_resolver import CourtListenerResolver
    resolver = CourtListenerResolver()
    result = resolver.lookup_citation("531 U.S. 98")

Whole-text lookup requires an explicit privacy decision:

    results = resolver.lookup_text(public_opinion_text, allow_external_submission=True)

Do not enable external submission for confidential client documents unless the user or data controller has authorized the disclosure and the application has completed its privacy review.

## Outcome meanings
- matched: CourtListener returned one or more matching case clusters.
- ambiguous: more than one candidate; human disambiguation required.
- not_found: no matching case cluster in the service.
- invalid_or_unsupported: citation syntax or reporter not supported.
- throttled: service refused this citation/request due to limits.
- unknown: unrecognized response state.

A match means the citation was found in CourtListener's database. It does not establish that the case is binding in the relevant court, remains good law, has not been limited or overruled, or supports a proposition in a brief.

## API constraints
- HTTPS only.
- CourtListener v4 citation lookup endpoint.
- 64,000-character maximum text request.
- At most 250 citations are looked up per request; later citations may be marked throttled.
- Service request throttling also applies.
- CourtListener states submitted text is not retained after processing, but submission is still an external disclosure.

## Tests
Run: python3 -m unittest discover -s tests -v

Tests use a fake transport and make no network requests.

## Upstream documentation
- https://wiki.free.law/c/courtlistener/help/api/rest/v4/citation-lookup
- https://wiki.free.law/c/courtlistener/help/api/rest/v4/citations
