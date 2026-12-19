# Open-Source Legal Repository Review

Initial research shortlist. This is a desk review, not a local installation, security audit, or production-readiness certification. Recheck current licenses, dependencies, activity, and data terms before adoption.

## Priority 1 — Eyecite
- Repository: https://github.com/freelawproject/eyecite
- License: BSD-2-Clause.
- Function: extracts, aggregates, annotates, and cleans US legal citations.
- Why it matters: first candidate for Citation Tools; an optional adapter has been started locally.
- Limitation: citation extraction and text-level resolution do not establish that an authority is still good law or supports a proposition.
- Proposed action: pin a release, integrate in an isolated environment, and test against a curated corpus of synthetic and public citations.
- Sources: https://github.com/freelawproject/eyecite and https://free.law/projects/eyecite/

## Priority 2 — Docassemble
- Repository: https://github.com/jhpyle/docassemble
- License: MIT for docassemble itself; dependencies and bundled images/containers have separate license obligations.
- Function: guided interviews, branching questions, and document assembly to PDF, RTF, and DOCX.
- Why it matters: potential reference implementation for guided intake and form assembly in AppealDesk and Gov-Reply.
- Limitation: substantial platform, not a lightweight drop-in component. Review interview code execution, dependency licenses, deployment footprint, and security posture.
- Proposed action: study interview model and examples first; do not install the entire platform until a concrete use case justifies it.
- Sources: https://docassemble.org/ and https://docassemble.org/docs/license.html

## Priority 3 — OpenContracts
- Repository: https://github.com/Open-Source-Legal/OpenContracts
- License: MIT, per the repository license file.
- Function: document corpuses, annotation, structured extraction, pluggable parsing/embedding, semantic and full-text search, and MCP access.
- Why it matters: potentially useful for legal document collections, contract analysis, annotation, and source-linked knowledge graphs.
- Limitation: full platform has a substantial stack. Evaluate data handling, permissions, telemetry settings, and deployment burden. Avoid duplicating features blindly.
- Proposed action: inspect data model, annotation format, API boundaries, and parser pipeline; compare with our PDF Engine and Evidence Graph Engine.
- Sources: https://github.com/Open-Source-Legal/OpenContracts and https://open-source-legal.github.io/OpenContracts/

## Priority 4 — CourtListener
- Repository: https://github.com/freelawproject/courtlistener
- License: AGPL-3.0, per LICENSE.txt.
- Function: large court-data platform covering opinions and additional court-related datasets and services.
- Why it matters: possible research-data source and API integration for US case law.
- Limitation: AGPL obligations are materially different from permissive licenses. Do not copy, embed, or deploy its code in a proprietary network service without a deliberate license review. Treat API/data terms separately from software licensing.
- Proposed action: evaluate API access and data terms as an external source adapter before considering code reuse.
- Sources: https://github.com/freelawproject/courtlistener and https://github.com/freelawproject/courtlistener/blob/main/LICENSE.txt

## Adoption rules
1. Prefer BSD, MIT, and Apache-2.0 components where they fit, but preserve notices and inspect dependencies.
2. AGPL and GPL projects require deliberate architecture and license review before integration.
3. Code license does not automatically license case data, court records, datasets, model weights, or contributed annotations.
4. Pin the exact commit or release used and preserve its license text.
5. Test integrations locally before they become dependencies of multiple products.
6. Do not label a repository production-ready based on stars, README claims, or a successful install.
