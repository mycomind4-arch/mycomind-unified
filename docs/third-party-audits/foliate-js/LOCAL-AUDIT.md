# Foliate-JS — Local Audit

- Source: https://github.com/johnfactotum/foliate-js
- Existing checkout revision: 78914ae
- License: MIT.
- Role: pure-JavaScript ebook rendering library for EPUB, MOBI, KF8/AZW3, FB2, CBZ, and experimental PDF rendering.
- Relevance: potential reader/preview layer for importing unfinished books and placing artwork in context.

## Local status

- Repository was already present; it was not cloned or modified by this audit.
- Repository includes browser tests and a Rollup build script.
- Upstream README explicitly warns that the library itself is not stable and its API may change.
- Build/test status: not run.

## Integration guidance

Use only as a preview/reader component behind an adapter. Do not make it the canonical manuscript format or rely on its current API without pinning a revision and wrapping the unstable interface.
