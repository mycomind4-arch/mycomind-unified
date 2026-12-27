# GitHub source intake

This directory holds pinned public-repository source snapshots and import records for MyCoMind.

- Pin a release/tag to an exact commit before review.
- Preserve upstream LICENSE, NOTICE and attribution files.
- Keep source snapshots isolated from production packages; never execute intake code before review.
- Record dependency/runtime requirements, telemetry/network behavior, security boundaries and test evidence in each `IMPORT-RECORD.md`.
- Promote only the smallest adapted component into a MyCoMind-owned package after compatibility and regression tests pass.
- Candidate entries in `../../registry/registry.json` are not approved integrations.
