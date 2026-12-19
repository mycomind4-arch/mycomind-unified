# Statutory Resolution v0.1

Parse common U.S. Code, CFR, and California code citations and resolve them against official government sources.

## Provider coverage

| Citation | Behavior | Historical support |
|---|---|---|
| U.S. Code | Official OLRC locator by default; optional current-release XML retrieval with include_text=True | Current release point only; no historical release resolver yet |
| CFR | Retrieves one section from official GovInfo eCFR bulk XML | Title-level AMDDATE; not point-in-time |
| California codes | Official LegInfo locator by default; optional local PUBINFO ZIP import without MySQL | Candidate versions and effective-date metadata; historical selection not certified |

## Example

    from statutory_resolver import StatutoryResolver
    result = StatutoryResolver().resolve("20 C.F.R. § 404.1505", as_of="2026-12-05")

The U.S. Code provider can optionally read the current release point from the OLRC download page, download the selected title's USLM ZIP, and stream-extract a requested section. Use include_text=True; this can download a large title archive (Title 42's XML is over 100 MB uncompressed). The default is locator-only to avoid unexpected large downloads. The CFR provider downloads the relevant official GovInfo title XML and extracts the requested section. It reads the XML's internal AMDDATE as the content currency marker and separately records HTTP Last-Modified as file metadata. It does not call the eCFR versioner full-text endpoint because eCFR robots.txt disallows automated crawling of that path. California returns an official locator by default. If a user supplies a locally downloaded PUBINFO ZIP, the importer reads LAW_SECTION_TBL.dat and its referenced .lob XML content directly, without requiring MySQL. It preserves multiple matching versions rather than guessing which is operative.

## Safety and legal accuracy
- Every result requires human review.
- A citation parse is not proof the cited provision exists, is current, or applies.
- GovInfo eCFR bulk snapshots may lag the live eCFR and do not provide point-in-time historical retrieval. A mismatch between requested date and the title AMDDATE is surfaced, not hidden.
- eCFR text does not independently resolve all Federal Register amendments, corrections, delayed effective dates, or legal effect.
- U.S. Code current-release text is not a historical edition; when a requested date differs from the release-point currency date, the engine warns and does not claim point-in-time validity.
- California PUBINFO exports contain section content and version/history metadata, but the importer does not certify that an archive is complete or select the legally operative version. Check session laws and chapter history.
- No deadline, legal conclusion, or operative date is inferred.
- HTTPS and official-host allowlisting are enforced.
- Tests use local fixtures and fake transports; no network requests are made by tests.

## Official source documentation
- U.S. Code downloads: https://uscode.house.gov/download.html
- U.S. Code XML and USLM schema: https://uscode.house.gov/download.html
- eCFR API documentation: https://www.ecfr.gov/developers/documentation/api/v1
- GovInfo eCFR bulk data: https://www.govinfo.gov/bulkdata/ECFR
- California Legislative Information: https://leginfo.legislature.ca.gov/faces/codes.xhtml
- California public data exports: https://downloads.leginfo.legislature.ca.gov/
- California PUBINFO format guide: https://downloads.leginfo.legislature.ca.gov/pubinfo_Readme.pdf

## Tests

    python3 -m unittest discover -s tests -v
