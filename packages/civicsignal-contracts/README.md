# CivicSignal Contracts

Version: 0.1.0  
Package: `@mycomind/civicsignal-contracts`  
Status: initial contract draft; source adapters require integration verification.

This package defines the shared data boundary between Advanced Search, Ruthless Investigator, MycoMind evidence infrastructure, and CivicSignal's government-data connectors.

## Included

- Canonical Source, Document, Evidence, Claim, Hypothesis, Contradiction, and Investigation types.
- An Advanced Search observation adapter that preserves provider provenance without misclassifying a search result as verified evidence.
- Ruthless Investigator adapters for its current source, evidence, claim, and hypothesis declarations.
- Explicit source lineage, source attribution, direct evidence-to-claim links, and claim-to-evidence relationships.
- Preservation of upstream claim classifications, hypothesis type, expected-evidence tracking, agent assessments, and iteration history.
- A contradiction-candidate constructor that always begins at `POTENTIAL`.

## Important semantics

- A provider score is not a truth score.
- Source-quality dimensions are preserved as supplied assessments, not converted into a global credibility ranking.
- A source's declared `independentConfirmation` remains a lineage assertion; it is not independently verified by this package.
- Automated contradiction detection cannot confirm a contradiction. Human/analyst review and supporting material are required.
- Search observations are discovery records, not evidence until a specific source-backed statement or document passage is captured.
- Original upstream classifications are retained in `sourceTypeOriginal`; the adapter does not guess whether a record is governmental, judicial, regulatory, or otherwise.

## Source mappings

| Input | Canonical output |
|---|---|
| Advanced Search `SearchObservation` | `DiscoveryRecord` |
| Ruthless `InvestigationSource` | `Source` |
| Ruthless `Evidence` | `Evidence` |
| Ruthless `Claim` | `Claim` |
| Ruthless `Hypothesis` | `Hypothesis` |

The adapters preserve upstream classifications and review metadata instead of silently dropping those fields. Timestamps from Ruthless Investigator are normalized from epoch seconds or milliseconds to ISO 8601.

The mapping types are copied from the current declarations in:
- `advanced-search/src/core/types.ts`
- `ruthlessinvestigator/server/investigation/types.ts`

## Development

```sh
npm install
npm test
npm run typecheck
```

This package is private to the MycoMind shared library. It does not change either source repository and does not yet include database persistence, API transport, authentication, or Cloudflare adapters.
