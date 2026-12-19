# Authority Resolution — Status

- Version: 0.1.0
- Provider: CourtListener REST API v4 citation lookup
- Local implementation: complete
- Test status: 9/9 passing
- Network integration: not yet live-tested
- Credential: requires COURTLISTENER_API_TOKEN
- Dependencies: Python standard library only
- Privacy: whole-text lookup is blocked unless allow_external_submission=True
- Scope: US court citations; statutes and administrative authorities are outside this adapter
- Treatment: good-law status is always explicitly not_checked

## Test coverage
- Single citation lookup and response normalization
- API token required before transport invocation
- Whole-text privacy gate
- Explicitly authorized whole-text request
- Documented 64,000-character limit
- Ambiguous match preservation
- Not-found status
- Empty response
- HTTPS-only endpoint

## Known limitations
- No statutory citation resolver.
- No state/federal jurisdictional binding analysis.
- No subsequent history or negative-treatment analysis.
- A database match does not establish precedential value or proposition support.
- No live API integration has been run from this Mac yet.
