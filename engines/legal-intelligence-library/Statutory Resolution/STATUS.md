# Status — Statutory Resolution v0.1

- Citation parser supports U.S. Code, CFR, and selected California code names/abbreviations, including nested subsection strings.
- U.S. Code: default official OLRC locator; optional include_text=True reads the current release point, downloads the title-specific USLM ZIP, and streams the requested section from XML.
- Live U.S. Code smoke test downloaded the Title 42 current release ZIP (18.2 MB compressed; 113.8 MB XML) and extracted 42 U.S.C. § 405.
- U.S. Code current release point detected from the official OLRC page: Public Law 119-149, current through November 23, 2026. Historical release-point lookup is not implemented.
- CFR: retrieves the relevant official GovInfo eCFR bulk XML title file; does not call the eCFR versioner full-text endpoint.
- Live CFR smoke test downloaded Title 20 XML (14.7 MB) and extracted 20 C.F.R. § 404.1505.
- The actual relevant Title 20 volume's AMDDATE was October 30, 2026; HTTP Last-Modified was November 20, 2026. These are separate metadata fields.
- If requested_as_of is later than the content currency date, the result status is marked stale for the requested date.
- California: official LegInfo locator by default; optional local PUBINFO ZIP importer reads LAW_SECTION_TBL.dat and referenced .lob XML without MySQL.
- PUBINFO importer preserves all matching records, effective-date/history fields, and ambiguous versions. It does not certify historical completeness or choose the operative version.
- The PUBINFO schema was inspected from the official 15.7 KB loader archive. The current-session data archive is large (about 1.2 GB); it was not downloaded.
- Tests use fake transports and small extracts from actual official source XML plus synthetic PUBINFO archive fixtures. No live network request is made by the test suite.
- 16 tests passing.
- All results require human review. No legal applicability, effective date, or deadline is inferred.
