# MycoMind consumer integration

## Shared source of truth

The maintained package lives at:

`/Users/macdizzle/Standalone Engines/Reusable Libraries/Newsletter Engine`

Package: `@mycomind/newsletter-components`  
Version: `0.1.0`  
React peer range: `>=18.2.0`  
License: MIT

## MycoMind (original installation)

The protected original installation at `~/Standalone` is a read-only reference and was not modified. Its agent/build environment can use the shared library package by staging or linking this folder into a project workspace, then importing:

```tsx
import "@mycomind/newsletter-components/styles.css";
import { CampaignComposer, SubscriberTable, SegmentBuilder } from "@mycomind/newsletter-components";
```

Keep the package as a local dependency until the shared library registry publishes an immutable package version. Do not copy it into the protected application source or change its databases/runtime data.

## MycoMind XX1

A synchronized local copy is maintained at `~/mycomind XX1/packages/newsletter-components`. The XX1 root package declares a local dependency and its build pipeline compiles this package before the web app. Generated React/Vite projects receive the local `file:../../../packages/newsletter-components` dependency from the default starter template.

## Update procedure

1. Make changes in this shared library package.
2. Run `npm run typecheck && npm test && npm run build` here.
3. Copy only this package's `src`, `dist`, tests, package manifest, license and notices to XX1.
4. Run XX1 `npm run test:components`, `npm run typecheck` and `npm run build`.
5. Keep the Ghost source commit and full license notice synchronized if `email-size.ts` changes.
6. Do not modify `~/Standalone` as part of this workflow.

The two package copies are synchronized for this integration pass. This is a controlled file-copy workflow, not yet an automated registry publish/sync pipeline.


The same package is synchronized into the original MycoMind library at `~/Standalone/library/Reusable Libraries/Newsletter Engine`. This is a library-only addition for discovery/staging; no original application source, database, credentials or running process was changed.
