# OpenDataLoader PDF — Local Audit

- Source: https://github.com/opendataloader-project/opendataloader-pdf
- Checked-out revision: 87bb1a5
- Upstream root license: Apache-2.0 (LICENSE, NOTICE, and THIRD_PARTY notices preserved).
- Role: PDF structure/layout extraction and tagged-PDF accessibility workflows.
- Relationship to our library: optional PDF extraction/accessibility backend; compare with PDF Engine before integrating.

## Local status

- Shallow source checkout completed (about 67 MB).
- Repository documents Java 11+ as a requirement. This Mac currently has no Java runtime.
- Node 22.22.3 satisfies the repo's stated Node >=22.13 baseline, but the repo specifies pnpm 11.21.0 while the current local pnpm is older.
- Full tests/build: not run because the Java runtime and required package-manager version are unavailable.

## Integration cautions

Keep the Java core isolated behind an adapter. Preserve NOTICE and all files under THIRD_PARTY. Confirm what the open-source core includes versus any enterprise-only accessibility/export features.
