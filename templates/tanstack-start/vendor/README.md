# Vendored MyComind packages

This repository pins local package snapshots as npm tarballs so clean installs and CI do not depend on developer-specific paths or private registries.

| Package | Version | Source of truth |
|---|---:|---|
| `@mycomind/ui-components` | 0.4.0 | `../../UI Components` |
| `@mycomind/pdf-engine` | 0.1.0 | `../../../PDF Engine` |
| `@mycomind/backend-foundation` | 0.1.0 | `../../../Platform Foundations/packages/backend-foundation` |
| `@mycomind/forms-engine` | 0.1.0 | `../../../Platform Foundations/packages/forms-engine` |
| `@mycomind/search-knowledge-engine` | 0.1.0 | `../../../Platform Foundations/packages/search-knowledge-engine` |
| `@mycomind/notification-engine` | 0.1.0 | `../../../Platform Foundations/packages/notification-engine` |
| `@mycomind/observability-engine` | 0.1.0 | `../../../Platform Foundations/packages/observability-engine` |
| `@mailmypdf/core` | 0.1.0 | `../../../Document Platform/packages/core` |
| `@mailmypdf/documents` | 0.1.0 | `../../../Document Platform/packages/documents` |
| `@mailmypdf/document-intelligence` | 0.1.0 | `../../../Document Platform/packages/document-intelligence` |
| `@mailmypdf/intelligence` | 0.1.0 | `../../../Document Platform/packages/intelligence` |
| `@mailmypdf/identity-capacity` | 0.1.0 | `../../../Document Platform/packages/identity-capacity` |
| `@mailmypdf/jurisdiction-rules` | 0.1.0 | `../../../Document Platform/packages/jurisdiction-rules` |
| `@mailmypdf/packet-builder` | 0.1.0 | `../../../Document Platform/packages/packet-builder` |
| `@mycomind/workflow-engine` | 0.1.0 | `../../../Workflow Engine` |
| `@mycomind/legal-evidence-components` | 0.1.0 | `../Legal Evidence Components` |

The staged tarballs include compiled JavaScript and TypeScript declarations. Internal `workspace:*` dependencies are rewritten to matching package versions in the staged package manifests. Workflow Engine keeps its original `dist/src` output layout. Legal Evidence Components includes its stylesheet asset.

## Refresh workflow

1. Run tests, typecheck, and build in the source package.
2. Copy the fresh `dist` output and package metadata into its staging directory.
3. Adjust package entry points to the compiled `dist` files and replace internal workspace dependencies with explicit versions.
4. Run `npm pack` into this folder.
5. Update the starter's exact `file:vendor/*.tgz` dependency and run `npm install` to refresh the lockfile.
6. Run `npm ci && npm run verify` before committing source snapshots and lockfile together.

Do not hand-edit compiled files inside tarballs. Foundation and Document Platform packages are private and were not published to a registry. Preserve their private distribution scope. Review ownership/licensing before any redistribution.
