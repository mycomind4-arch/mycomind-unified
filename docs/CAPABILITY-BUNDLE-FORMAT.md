# MycoMind capability bundles

Format: mycomind-capability-bundle schema version 1
Implementation: scripts/capability-bundle.mjs
Storage: local-only under ~/.mycomind/capabilities

Capability bundles are portable directory bundles (manifest.json plus payload/). They contain a deterministic file index with byte sizes and SHA-256 hashes, a source/provenance record, capability kind, schema version and activation state. The format is inspectable and does not require a hosted registry or paid service.

## Commands

Run from the repository root:

- npm run capability -- export-skill <skill-id> <bundle-dir>
- npm run capability -- export-engine <package-dir> <bundle-dir>
- npm run capability -- inspect <bundle-dir>
- npm run capability -- install <bundle-dir>
- npm run capability -- enable <skill-id> --reviewed
- npm run capability -- disable <skill-id>

Run npm run test:capability-bundles for isolated lifecycle acceptance tests.

## Install and activation semantics

- Export accepts persistent skill folders under ~/.mycomind/workspace/agent/skills and package folders under this repository's packages/ directory.
- Import validates the format, file paths, file count/size limits, SHA-256 hashes, exact payload file inventory, required skill structure or engine package identity, and rejects symlinks.
- Existing owner files and bundles are never overwritten.
- Imported skills are first stored under ~/.mycomind/capabilities/installed/ with status installed_unreviewed. They are not visible to the task skill loader until the owner explicitly runs enable <id> --reviewed.
- Enabling a skill moves it into the active persistent skill directory and records active_owner_reviewed. Disabling moves it to the disabled store and removes it from task retrieval without deleting its content.
- Imported engines are stored under the inactive capability store. They are never installed into node_modules, added to workspace dependencies, imported, built, or executed by this workflow. Runtime activation remains a later, separately reviewed operation.
- The local registry records installed kind, status, source, path, bundle hash and timestamps. It is a local inventory, not a remote synchronization service.

## Trust and limitations

A valid hash proves bundle integrity relative to its manifest, not that the source is safe or trustworthy. Review source provenance, source completeness, license/NOTICE files, dependencies, scripts, and security before activating or integrating a capability. The importer does not execute package scripts or imported code. Skill activation is an explicit owner operation; the --reviewed switch is not a substitute for substantive review. External MCP actions, automated installation from remote URLs, dependency installation, package activation, uninstall/rollback of engine runtime changes, and agent-initiated trust promotion are not provided by this first slice.
