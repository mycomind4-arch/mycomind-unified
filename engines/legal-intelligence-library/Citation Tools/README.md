# Citation Tools — Eyecite Adapter

Optional adapter for the open-source Eyecite citation parser.

## Install
The adapter itself uses only the Python standard library. To enable real extraction, install the tested optional dependency in an isolated environment:

    python3 -m venv .venv
    .venv/bin/python -m pip install -e '.[eyecite]'
    .venv/bin/python -m unittest discover -s tests -v

The tested upstream version is pinned to Eyecite 2.7.8. requirements.lock records the resolved environment used for local verification.

## Use
Add the src directory to PYTHONPATH, then:

    from citation_extractor import EyeciteAdapter
    citations = EyeciteAdapter().extract(document_text)

Each record includes normalized text, citation type, character span, extracted groups and metadata, nearby context, and the explicit review status extracted_not_verified.

## Critical limitation
Eyecite extracts citation candidates and provides parsing/aggregation utilities. A parsed citation is not proof that the cited authority exists, is correctly cited, remains valid, is binding in the relevant jurisdiction, or supports the proposition in the document. Those checks require a separate source resolver, authority/treatment analysis, and human review.

## Upstream
- Repository: https://github.com/freelawproject/eyecite
- Tested version: 2.7.8
- License: BSD-2-Clause; preserve the upstream license and copyright notice.
- Official API: https://freelawproject.github.io/eyecite/
