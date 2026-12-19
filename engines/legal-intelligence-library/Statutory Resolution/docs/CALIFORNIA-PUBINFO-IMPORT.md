# California PUBINFO local import

California Legislative Information publishes a public PUBINFO data export. The export contains a LAW_SECTION_TBL table plus separate LOB files containing the section XML. The legacy instructions describe loading these into MySQL; this library's reader can inspect the ZIP directly and does not require MySQL.

## Get the archive

1. Open https://downloads.leginfo.legislature.ca.gov/
2. Download the current session archive (the current directory listing identifies it by session year, e.g. pubinfo_2025.zip for the 2025–2026 session).
3. Keep the ZIP intact; the reader accesses LAW_SECTION_TBL.dat and the referenced LAW_SECTION_TBL_*.lob members directly.

The current-session archive is large (about 1.2 GB in the directory listing). The library does not download it automatically.

## Use it

    from statutory_resolver import StatutoryResolver

    result = StatutoryResolver().resolve(
        "Cal. Civ. Code § 1714",
        california_archive_path="/path/to/pubinfo_2025.zip",
    )

The result contains candidate_versions. Each record preserves LAW_CODE, SECTION_NUM, EFFECTIVE_DATE, LAW_SECTION_VERSION_ID, OP_STATUS, OP_CHAPTER, OP_SECTION, HISTORY, ACTIVE_FLG, and extracted content_text.

## Version handling

- If multiple rows match, all are returned; the reader does not choose one.
- If as_of is supplied, the status is historical_version_candidates_not_verified. The importer does not certify that the archive contains every historical version or determine which text legally governed on that date.
- Compare effective dates and history metadata with chaptered legislation and official code version information.
- PUBINFO daily exports and full session archives have different coverage. Do not combine them without understanding the publisher's update instructions.

## Data-source documentation

- PUBINFO directory: https://downloads.leginfo.legislature.ca.gov/
- Publisher's format/readme: https://downloads.leginfo.legislature.ca.gov/pubinfo_Readme.pdf

The import code was designed from the publisher's table schema and load instructions. The large current-session archive has not been downloaded or validated end-to-end in this development run; tests use a small synthetic ZIP fixture.
