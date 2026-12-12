# MyComind Component Foundry

A curated, license-aware intake and adaptation workspace for reusable React components and application blocks.

## Current state

- **ReUI imported:** 13 free primitives and 2 free example blocks, plus their shared dependencies.
- **ReUI sandbox source:** 100 source files; TypeScript check and Vite production build passed.
- **Specialist integrations installed:** assistant-ui 0.15.38, Tremor 3.18.7 and Plate 53.5.8 in a separate React 18 workspace.
- **Integration smoke test:** TypeScript import check passed; npm audit reported zero vulnerabilities.
- **Local preview:** ReUI Vite app running at `http://localhost:4178/` on the Mac.
- **Stable UI package:** left untouched; its tests passed 25/25 during this session.
- **No publishing or deployment:** nothing has been published to npm or deployed.

## Run the ReUI sandbox

From `sandbox/`:

```sh
npm install
npm run dev
npm run build
```

The sandbox showcases the advanced data grid and advanced filter example. It is isolated from the stable MyComind UI package.

## Specialist integrations

From `integrations/`:

```sh
npm install
npm run typecheck
```

- `@assistant-ui/react` — advanced AI conversation UI.
- `@tremor/react` — charts and dashboard components; isolated under React 18 due to its peer dependency.
- `platejs` — rich-text editor framework and plugins.

No model provider, paid API, hosted runtime or cloud account is configured.

## Design principles
- Keep the stable `@mycomind/ui-components` package independent.
- Import only components that fill a verified gap.
- Preserve upstream copyright and license notices for copied code.
- Record the exact upstream repository, commit/ref, source path, license, dependencies, modifications and tests for every imported component.
- Separate upstream source snapshots from MyComind-authored wrappers and adaptations.
- Prefer copy-and-own registry items and dependency-light components.
- Do not import paid/pro-only assets or assume a repository's entire catalog is free.

## Existing overlap
The stable `@mycomind/ui-components` package already has primitives, fields, navigation, data table, overlays, toasts, workflow progress/timeline, AI chat primitives, file dropzone, document workspace and review notes. Do not duplicate these without a measurable improvement.

## Important integration boundary
`registry/registry.json` is an internal source inventory only. It is not yet a hosted shadcn-compatible registry and Lovable cannot install from it directly. The next infrastructure step is to build and host the actual MyComind registry/API.

## Next
1. Finish browser-level interaction checks on imported ReUI examples.
2. Compare ReUI Data Grid and Filters against MyComind's existing DataTable and filter patterns.
3. Build MyComind wrappers and promote only useful, tested components into the stable package.
4. Create a hosted shadcn-compatible registry/API so Lovable and other builders can consume approved components.
