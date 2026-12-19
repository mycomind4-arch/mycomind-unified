# Build and Validation Notes

## ReUI sandbox
- Runtime: React 19.3.1, Vite 7.3.8, Tailwind CSS 4.3.5, TypeScript 5.9.3.
- shadcn CLI: 4.23.0 for ReUI registry resolution.
- Registry style: `base-nova` (Base UI).
- `npm run build`: passed (TypeScript + Vite production build).
- Production chunks after lazy-loading examples:
  - App entry: approximately 353 kB uncompressed.
  - Data-grid example: approximately 219 kB.
  - Filter example: approximately 325 kB.
  - Styles: approximately 143 kB.
- Vite emits non-fatal warnings that the upstream module-level `"use no memo"` directives are ignored by Rollup. Build still completes. If React Compiler is introduced later, verify compiler integration separately.
- Local dev server: `http://localhost:4178/`, HTTP 200 confirmed.
- App and example module requests return HTTP 200.
- Full real-browser interaction and accessibility tests remain pending.

## Specialist integrations
- Runtime: React 18.3.1.
- Direct packages: assistant-ui 0.15.38, Tremor 3.18.7, Plate 53.5.8.
- npm install: passed, zero reported vulnerabilities.
- `npm run typecheck`: passed.
- This is an import smoke test only; no app rendering or model-provider integration yet.

## Existing stable MyComind UI package
- Left unchanged.
- Current test suite during this audit: 25 passing tests.


## Visual/technical intake — 2026-12-10
- Added selected Magic UI, Motion Primitives and Kibo UI source files to separate sandbox namespaces.
- Added motion to the sandbox package only. Globe was deferred after a cobe API type mismatch.
- Added a Technical UI showcase view while preserving the existing ReUI Data Grid and Advanced Filters views. Added required Magic UI Aurora/Marquee/Orbit keyframes and user-preference reduced-motion handling.
- Pinned upstream commits and retained exact MIT license files.
- TypeScript check: passed after one React 19/Motion 15 compatibility adaptation to Animated Number.
- Vite production build: passed; 4,162 modules transformed. The technical showcase chunk is 189.39 kB (66.33 kB gzip); CSS is 172.80 kB (27.63 kB gzip).
- Vite dev preview: HTTP 200 on localhost:4178; component module requests checked separately.
- Existing ReUI Rollup warnings about ignored "use no memo" directives remain non-fatal.
- Full browser interaction and accessibility review: pending.
- Stable @mycomind/ui-components package remains untouched.

- Adapted Motion Primitives Animated Number typing for React 19 / Motion 15; upstream snapshot remains unchanged.

## Visual/interaction audit — 2026-12-10
- Inspected the live Technical UI showcase through the connected browser; rendered content and control structure confirmed.
- Identified and corrected misleading synthetic KPI/status copy.
- Added accessibility refinements: Marquee duplicate content hidden from assistive technology; Animated Background selected state uses aria-pressed; Text Scramble respects reduced-motion, cleans up its interval and exposes stable screen-reader text; decorative canvases/SVG hidden from assistive technology; progress ring exposes progressbar semantics; canvas, beam, dock, progress and text-loop animations respect reduced-motion preferences.
- Re-ran production build after changes: TypeScript passed; Vite transformed 4,162 modules and built successfully. Existing non-fatal ReUI Rollup warnings about ignored use no memo directives remain.
- Audit report: VISUAL-INTERACTION-AUDIT.md. All 23/23 components are now mounted in the browser showcase; the rendered page text/structure was confirmed through the connected browser. Browser inspection was read-only; keyboard/pointer/touch automation and screen-reader audit remain outstanding. No components promoted.
