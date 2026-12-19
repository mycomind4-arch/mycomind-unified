# Source Registry v0.1

A dependency-free registry for tracking legal source metadata and verification freshness.

## Why this comes first
Every downstream feature needs to know what a source is, where it applies, who issued it, which version was consulted, and when it was last checked. This registry stores provenance. It does not decide what the law means and does not certify that a source supports a proposition.

## Record fields
Required: source_id, title, jurisdiction, authority_type, publisher, canonical_url, status, retrieved_at, last_verified_at.

Optional: citation, effective_from, effective_to, version_label, notes, verified_by.

Authority types: constitution, statute, regulation, court_rule, court_opinion, agency_decision, agency_guidance, secondary, dataset, other.

Status values: active, historical, superseded, withdrawn, unverified.

## Use
From this directory run:

    python3 -m unittest discover -s tests -v

The module is standard-library-only. Copy src/legal_source_registry.py into a package or add this source directory to your Python path.

## Important limitation
A current URL and recent verification timestamp do not prove that the source is authoritative or that it supports a particular legal statement. Citation resolution, proposition checking, and human review are separate steps.
