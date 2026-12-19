# Status — Good Law & Treatment Research v0.1

- Implemented CourtListener forward-citation graph retrieval.
- Retrieves citing opinion text and cluster metadata.
- Extracts candidate treatment passages with transparent keyword heuristics.
- Preserves source links, date, court, precedential-status metadata, citation depth, and coverage limits.
- HTTPS-only, token-gated, same-host URL validation.
- Sends only public opinion IDs; no case documents or user text.
- Tests use fake transport; no live network call made.
- Does not determine binding effect or certify good law.
- Next: improve phrase-context handling, add jurisdiction-aware court hierarchy, add opinion-history coverage, and evaluate false positives/negatives against a labeled corpus.
