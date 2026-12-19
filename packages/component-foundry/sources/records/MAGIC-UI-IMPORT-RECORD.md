# Magic UI source and intake record

- Upstream: https://github.com/magicuidesign/magicui
- Pinned shallow checkout: d1a2d1c35cf3d0ff37737e3aa1fbfa2b9f68e383
- License: MIT. Exact upstream license retained at ../../licenses/MAGIC-UI-LICENSE.md.
- Scope: selected open-source registry components only; no Pro assets or paid templates.
- Selected sandbox intake: Animated Grid Pattern, Animated Beam, Border Beam, Magic Card, Number Ticker, Terminal, Dock, Marquee, Orbiting Circles, Flickering Grid, Glyph Matrix, Neon Gradient Card, Aurora Text, Animated Circular Progress Bar. Globe retained as a candidate only because the current cobe API types do not match the upstream component.
- Adaptation: source files copied into ../../sandbox/src/components/magicui/ without changing upstream implementation. Imports use the sandbox's existing @/lib/utils alias.
- Added dependency: motion. Required Aurora, Marquee and Orbit animation tokens/keyframes were added to the sandbox stylesheet; CSS loops have reduced-motion handling. Globe was not copied or installed because the current cobe API types do not match the upstream component.
- Validation: TypeScript check and Vite production build passed. Browser interaction and accessibility review remain pending.
- Attribution: retain this record and MIT license with all copies or substantial portions.
