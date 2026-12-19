# Kibo UI source and intake record

- Upstream: https://github.com/shadcnblocks/kibo
- Pinned shallow checkout: 3d63cdb15b79d972e3dc38a10997987672f9b263
- License: MIT. Exact upstream license retained at ../../licenses/KIBO-UI-LICENSE.md.
- Scope: selected standalone components, not the complete Kibo application or its workspace.
- Selected sandbox intake: Contribution Graph.
- Additional candidates retained in source checkout for later evaluation: Code Block, Video Player, Glimpse, Status, Ticker, Reel and Color Picker.
- Adaptation: Contribution Graph copied into ../../sandbox/src/components/kibo/; its date-fns and local utility imports are compatible with the existing sandbox.
- Validation: TypeScript check and Vite production build passed. Browser interaction and accessibility review remain pending.
- Attribution: retain this record and MIT license with all copies or substantial portions.
