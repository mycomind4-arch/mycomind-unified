# MyComind Advanced UI Components

Reusable, accessible React components and interface patterns for MyComind applications.

## Package

- Name: `@mycomind/ui-components`
- Version: `0.4.0`
- License: MIT
- Runtime: React 18.2+
- Styling: CSS custom properties; no mandatory styling framework, icon set, or hosted service.

## Component families

### Foundation and forms
Button, IconButton, Badge, Card, Skeleton, EmptyState, Alert, TextField, TextAreaField, Checkbox, Switch, Dialog.

### Application navigation
AppShell, Sidebar, NavItem, Tabs.

### Data, dashboards and filtering
DataTable, StatCard, Progress, Sparkline, BarChart, SearchInput, FilterBar.

### Workflow and feedback
StepProgress, Timeline, ToastProvider, useToast.

### Advanced interaction
DropdownMenu, Tooltip, Popover, Drawer, CommandPalette.

### AI interfaces
ChatMessageList, ChatComposer, AgentActivity, ApprovalCard. These are presentation and interaction primitives; connect them to your own model/API and approval policies.

### Document interfaces
FileDropzone, DocumentWorkspace, DocumentPageList, ReviewNote. The dropzone reports selected files and size errors; upload transport, malware scanning, OCR and persistence remain application responsibilities.

## Install / use

Install React as a peer dependency, then install this package from the local package or workspace. Import the stylesheet once in the application:

```ts
import "@mycomind/ui-components/styles.css";
import { AppShell, DataTable, CommandPalette, ChatComposer, DocumentWorkspace, BarChart } from "@mycomind/ui-components";
```

The package intentionally does not impose routing, authentication, data fetching, analytics, billing, an icon set, a model provider, or a document backend.

## Development

```sh
npm install
npm test
npm run typecheck
npm run build
npm pack --dry-run
```

## Engineering standards

1. Semantic HTML and keyboard access by default.
2. Explicit labels and accessible names for controls.
3. Controlled and uncontrolled patterns where appropriate.
4. No hidden network calls, telemetry, tracking or paid services.
5. Components remain composable and do not own product business rules.
6. Each new family includes tests, examples and usage documentation.
7. Third-party code is isolated and license-reviewed before inclusion.
8. Keep visual tokens themeable and avoid hard-coded product identity.
9. Document upload components never claim to scan, store, or transmit files unless the host application explicitly implements those functions.
10. AI approval components only display user choices; the host application must enforce authorization and audit logging.

## Roadmap

- [x] Application shell, sidebar, navigation and tabs
- [x] Data table, KPI card and progress indicator
- [x] Toast notifications and workflow timeline/stepper
- [x] Dropdown, tooltip, popover, drawer and command palette
- [x] AI chat, agent activity and human approval patterns
- [x] Document workspace, page list, upload selection and review notes
- [x] Lightweight charts, sparklines, search and filter controls
- [ ] Focus trapping and full keyboard navigation audit for all overlays
- [ ] Virtualized large data tables and message lists
- [ ] Rich document annotations and PDF engine integration
- [ ] Storybook or equivalent visual component catalog

## Current release

0.4.0 adds lightweight data visualization and reusable search/filter controls. This remains a local package; no GitHub publication or deployment has been performed.


## MycoMind workspace shell

The package now includes `WorkspaceShell`, a black-glass application frame with a collapsible icon rail, grouped navigation, active-route treatment, optional badges, and header/footer slots.

```tsx
import "@mycomind/ui-components/styles.css";
import { WorkspaceShell } from "@mycomind/ui-components";

<WorkspaceShell
  brand="MYCOMIND"
  sections={[
    { id: "workspace", label: "Workspace", items: [
      { id: "chat", label: "New chat", href: "/", active: true, icon: "✧" },
      { id: "projects", label: "Projects", href: "/projects", icon: "▦" },
    ] },
    { id: "manage", label: "Manage", items: [
      { id: "integrations", label: "Integrations", href: "/integrations", icon: "⌘" },
    ] },
  ]}
>
  <div>Your application workspace</div>
</WorkspaceShell>
```

The shell does not own routes, settings persistence, provider connections or application data. The host application may control `collapsed` and `onCollapsedChange`, or use `defaultCollapsed` for local component state. See `docs/MYCOMIND-UI-DESIGN-SYSTEM.md` in the Unified repository for the shared visual and adoption rules.
