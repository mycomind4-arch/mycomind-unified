# MycoMind UI Design System

**Status:** Shared shell implemented in the canonical package and adopted by MycoMind Unified
**Date:** 2026-12-20
**Scope:** MycoMind Unified, MycoMind portfolio, Signal and future first-party workspaces

## Design intent

Use a restrained, high-technology workspace interface: black surfaces, subtle glass treatment, precise typography, quiet purple/blue accents, compact grouped navigation and a spacious central work area. The interface should feel like a serious instrument, not a generic SaaS dashboard.

The compact collapsible sidebar and its menu organization are the preferred shared navigation pattern across MycoMind. This is a system-level direction, not a one-off Signal skin.

## Global shell

- A left navigation rail that can expand to a labeled sidebar or collapse to an icon rail.
- A stable brand area at the top, with a small accessible collapse/expand control.
- Menu groups with short uppercase section labels.
- Compact icon-and-label items with restrained hover states and a clear active indicator.
- Optional badges for counts or connection state; do not use badges decoratively.
- A low-profile footer for secondary settings/account/workspace controls.
- A central workspace with a quiet, translucent header and generous content area.
- Contextual panels (preview, source inspector, agent activity, research evidence) appear only when useful.
- On narrow screens, navigation becomes a compact, scrollable menu rather than squeezing the desktop rail.

## Shared navigation information architecture

The exact menu remains application-owned. The reusable shell supplies layout and interaction, not hard-coded routes.

Suggested MycoMind-wide groups:

### Workspace
- New chat
- Projects
- Library
- Recent conversations

### Build
- Project builder
- Components / engines
- Adaptive workspace

### Connect
- Integrations
- Models
- MCP tools

### Govern
- Approvals
- Activity / task history
- Settings

Signal can add its own contextual group when active:

### Research
- Search
- Investigations
- Collections
- History

### Sources
- Web indexes
- Archives
- Academic and specialist sources
- Custom APIs / MCP providers

The Signal source selector is separate from global navigation: it is a per-search control surface for enabling/disabling installed providers. Do not overload the application-wide sidebar with every source toggle.

## Visual tokens

- Canvas: near-black (#08090e).
- Sidebar: deep black with a slight vertical tonal shift (#0b0c13).
- Raised surface: #121522.
- Primary text: soft white (#f0eef8).
- Secondary text: muted lavender-gray (#918da2).
- Borders: low-contrast lavender-white (rgba(190,174,255,.13)).
- Accent: restrained lavender (#a78bfa), with blue/cyan reserved for meaningful secondary states.
- Active navigation: subtle lavender surface and a thin accent rail, not a large glowing button.
- Radius: compact 6–10px for navigation and controls; larger radii only for substantial work surfaces.
- Motion: short, low-amplitude transitions; respect reduced-motion preferences.

## Component architecture

Canonical reusable package: `@mycomind/ui-components` in `MyCoMind-Unified/packages/mycomind-ui-components`.

The first shared primitive is `WorkspaceShell`:
- Accepts application-owned navigation sections and items.
- Supports controlled or uncontrolled collapsed state.
- Supports route links and action buttons.
- Supports optional badges, icons, header and footer slots.
- Provides accessible labels, active-route semantics and keyboard focus indicators.
- Does not own routing, persistence, permissions, integrations, data fetching or product logic.

Existing `AppShell`, `Sidebar`, `NavItem` and `Tabs` remain supported for backward compatibility. Migrate deliberately; do not break existing consumers.

## Adoption rules

1. Build and verify the canonical component in Unified first.
2. Use the canonical package in MycoMind Unified rather than copying component source into app folders.
3. For separate applications, consume a versioned local package or reviewed package artifact; do not silently introduce a runtime dependency on the whole Unified application.
4. Migrate the portfolio after a visual and route audit. Preserve its existing Project Atlas content and page-specific navigation.
5. Migrate Signal using the same shell, while keeping its source toggles contextual to search.
6. Keep each product's navigation labels and routes application-owned.
7. Never replace a working UI wholesale based on a mockup; migrate one surface at a time and run visual, keyboard, responsive and route tests.

## Acceptance criteria

- Sidebar expands/collapses without losing current route or workspace content.
- Controlled and uncontrolled collapse states both work.
- Navigation is grouped, accessible and keyboard reachable.
- Active links expose `aria-current=page`.
- Collapsed items retain accessible names and tooltips.
- Mobile layout remains usable without horizontal page overflow.
- Reduced-motion preference is respected.
- The package builds, typechecks and its component tests pass.
- Existing MycoMind and portfolio routes/content remain unchanged until separately migrated and verified.

## Explicit non-goals

- No hard-coded product routes in the shared component.
- No global state persistence in the component; the host application decides whether and where to persist the collapsed preference.
- No automatic source selection or provider execution in the shell.
- No new hosted services, paid dependencies, telemetry or accounts.
- No wholesale redesign of every application in this first implementation.


## MycoMind Unified adoption — 2026-12-20

The main MycoMind application now uses the shared `WorkspaceShell` rather than its former bespoke outer sidebar. Existing product behavior remains application-owned and is passed into the shared shell as navigation sections and callbacks.

Current menu groups:
- Workspace: New chat, Library.
- Build: Book Studio, Marketing, Soundscape Studio.
- Connect: Plugins & integrations.
- Govern: Approvals.
- Projects: New project, Import project, and live project list.
- Recent conversations: live conversation list.
- Footer: Settings and local workspace status.

The existing auto-expand-on-hover sidebar preference is preserved through sidebar pointer callbacks. The existing chat composer, local-only status, project file editor, verification, rollback, live preview, adaptive workspace sidecar, and modal workflows remain in the application content area.

The shared package is now a declared local workspace dependency and its stylesheet is imported by the web entry point. The application-specific overrides keep the app's full-height layout and existing composer geometry while using the shared shell's grouped navigation and collapse behavior.

Verification on 2026-12-20:
- UI component suite: 7 test files, 32 tests passed.
- Monorepo TypeScript typecheck: passed.
- Full production build: passed; Vite reports existing large-chunk advisory for PDF/Book Studio assets.
- Headless Chrome visual review completed using the installed Google Chrome binary (no browser installation). Expanded and collapsed states rendered; the expected grouped navigation appeared; Library, Plugins and Settings navigation worked; collapse interaction worked; no page-level JavaScript errors were observed. Screenshots were captured under /tmp for local review.

Portfolio adoption remains a separate next step. It must preserve Project Atlas, OS-system navigation and all existing portfolio routes.


## Portfolio consumer release — 2026-12-20

The portfolio consumes the canonical package through a versioned local tarball, `@mycomind/ui-components@0.5.0`, stored in its `vendor/` directory. This avoids brittle absolute filesystem imports and keeps Cloudflare builds reproducible from the portfolio repository alone.

The portfolio root layout now uses the same shared shell. It has Workspace, Discover and Workbench navigation groups, with OS Systems, Finished & monetized, Books & products, Foundations, PDF Workbench, Legal Workbench and Ruthless Problem Solver destinations. The previous floating nav rail was removed; the existing Project Atlas command palette remains.

The OS catalog and individual OS detail pages retain their own contextual OS navigation. This is intentional: the global shell provides ecosystem navigation while the OS sidebar exposes each individual prompt-pack system.

Portfolio implementation notes live in `MyCoMind-Portfolio/docs/MYCOMIND-UI-SHELL-ADOPTION.md`. Updating the canonical package requires a version bump, rebuild, new tarball, portfolio dependency/lockfile update, and consumer build/E2E verification.
