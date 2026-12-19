# MycoMind Unified engine library

This directory holds reusable engines that are not ordinary npm workspace packages, plus companion Python engines and source catalogs.

## Layout

- `document-platform/` — private MailMyPDF-origin document platform workspace. Its source is preserved here, but promotion into production app dependencies remains blocked pending ownership/licensing review.
- `legal-intelligence-library/` — reusable Python legal-domain packages and jurisdiction material. Keep domain-specific and require source/authority review before consequential use.
- `adapters/` — local Browser Use and Docling adapter source; optional provider runtimes are not installed automatically.
- `THIRD-PARTY-SOURCES.md` — upstream project origins, license notes and integration boundaries. Upstream source checkouts are not copied into this repository by default.

First-party TypeScript packages with independent manifests live directly under `../packages/` so npm workspaces can build and test them. The TanStack application starter is in `../templates/tanstack-start/`.

## Guardrails

1. Read the package README, manifest, license and tests before using an engine.
2. A passing unit test does not certify a live provider, model, browser runtime, OCR service or production database.
3. Keep vendor code isolated; use pinned upstream packages or fetch a specific source checkout only when a concrete integration requires it.
4. Preserve human approval for consequential operations and tenant boundaries for all data services.
5. Do not stage packages marked pending ownership/licensing review.
