# Harper — Local Audit

- Source: https://github.com/Automattic/harper
- Existing checkout revision: ac59226
- Root license: Apache-2.0.
- Role: local grammar checker and writing feedback engine, built in Rust with language bindings and editor integrations.
- Relevance: strong candidate for fast, private proofreading during manuscript import and chapter editing.

## Local status

- Repository was already present; it was not cloned or modified by this audit.
- Rust 1.97.1 and Cargo 1.97.1 are available on this Mac.
- Workspace includes harper-core and harper-wasm; targeted tests are not yet run.

## Integration guidance

Use harper-core or harper-wasm as a separate proofreading pass and retain the user's original text. Grammar suggestions should be reviewable and reversible; do not silently rewrite the manuscript. Pair it with the separate AI editing workflow for structure, style, and expansion.
