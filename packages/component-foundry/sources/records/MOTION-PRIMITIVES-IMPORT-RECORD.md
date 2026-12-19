# Motion Primitives source and intake record

- Upstream: https://github.com/ibelick/motion-primitives
- Pinned shallow checkout: 120f64f6ca60348e251f929e9c81f11ccbe45eda
- License: MIT. Exact upstream license retained at ../../licenses/MOTION-PRIMITIVES-LICENSE.md.
- Scope: selected core motion components; no website application or documentation shell copied into the sandbox.
- Selected sandbox intake: Animated Background, Animated Number, Border Trail, Spotlight, Text Effect, Text Scramble, Tilt and Text Loop.
- Adaptation: source files copied into ../../sandbox/src/components/motion-primitives/; local @/lib/utils alias is retained. The copied Animated Number file includes a small React 19/Motion 15 polymorphic-element typing adaptation; the upstream checkout remains unchanged.
- Added dependency: shared motion package.
- Upstream notes this project is beta. API stability and reduced-motion behavior require review before promotion.
- Validation: TypeScript check and Vite production build passed. Browser interaction and accessibility review remain pending.
- Attribution: retain this record and MIT license with all copies or substantial portions.
