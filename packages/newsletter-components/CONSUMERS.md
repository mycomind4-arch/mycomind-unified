# MycoMind consumer integration

## Shared source of truth

The maintained package lives in this repository at `packages/newsletter-components/`.

Package: `@mycomind/newsletter-components`  
Version: `0.1.0`  
React peer range: `>=18.2.0`  
License: MIT

## MycoMind Unified

Generated projects can use the package through a local `file:` dependency and import:

```tsx
import "@mycomind/newsletter-components/styles.css";
import { CampaignComposer, SubscriberTable, SegmentBuilder } from "@mycomind/newsletter-components";
```

Keep the package as a local dependency until the shared library registry publishes an immutable package version. Do not copy it into the protected application source or change its databases/runtime data.

## Generated projects

Use the package through a local `file:` dependency when the project needs newsletter functionality. Keep it optional for projects that do not.

## Update procedure

1. Update this package in the Unified repository.
2. Run `npm run typecheck && npm test && npm run build`.
3. Update the root lockfile only when dependencies change.
4. Keep the Ghost source commit and full license notice synchronized if `email-size.ts` changes.

This package is maintained in one canonical location; no cross-repository copy step is required.
