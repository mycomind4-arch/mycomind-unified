# MycoMind Component Foundry

This is the curated source catalog and component intake area inside MycoMind Unified.

- `../mycomind-ui-components` is the stable, MycoMind-authored React component package (MIT).
- `../legal-evidence-components` is the stable, MycoMind-authored legal/evidence presentation package (MIT).
- `reui/` and `ui/` are selected ReUI source files (MIT, Keenthemes). They are source references, not a standalone package or a drop-in import.
- `docs/COMPONENT-CATALOG.md` and `docs/PROMOTION-MAP.md` describe the available components, overlap and intended promotion order.
- `library-index.json` is the current 44-entry curated library index, including first-party packages, adapters and reviewed source references. The library MCP resolves source paths from the Unified repository root; no `~/Standalone` library path is required.

Use the stable MycoMind UI package first. Import ReUI only when it fills a real gap. ReUI currently has React 19 / Tailwind v4 / Base UI and other dependency requirements; inspect the component's imports and package manifest before adapting it. The browser interaction and accessibility audits were not complete in the source audit.

No specialist React 18 packages (assistant-ui, Tremor, Plate) are automatically installed into the React 19 generated-app starter. Keep those isolated until their peer compatibility and runtime integration are explicitly verified.

All source remains local. Do not publish this folder as a hosted registry; it is not a registry API.
