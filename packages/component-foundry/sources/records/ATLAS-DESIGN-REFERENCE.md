# Atlas design-system reference record

- Upstream: https://github.com/pacifio/ui
- Pinned shallow checkout: bac5e272b2da5bb9a391fbc95a0bcbf5fc8cd003
- License: MIT. Exact upstream license retained at ../../licenses/ATLAS-LICENSE.md.
- Type: framework-agnostic design language and reference CSS, not an interactive React component library.
- Scope studied: skills/atlas/SKILL.md, skills/atlas/colors_and_type.css, design tokens, component vocabulary, responsive patterns, motion guidance and three-pane workspace references.
- Upstream describes 180+ tokens, 50+ CSS class patterns and 36 component reference pages. Its interactions are styling-only and must be wired to host application behavior.
- Foundry status: candidate/reference only. No Atlas stylesheet or tokens have been applied to MyComind or the sandbox.
- Adaptation direction: evaluate its compact black surfaces, border hierarchy, typography scale, focus treatment and multi-surface patterns as an optional design preset. Preserve MyComind's existing brand direction and translate tokens rather than overlaying the full stylesheet.
- Caveats: the reference stylesheet imports external fonts; review external asset loading, accessibility, responsive behavior and theme contrast before adoption.
- Attribution: retain this record and MIT license if any substantial source is copied.
