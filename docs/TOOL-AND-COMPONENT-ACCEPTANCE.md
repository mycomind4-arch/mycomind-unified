# Tool usage and component-library acceptance suite

Purpose: prove MycoMind can discover, select, invoke, combine, adapt and independently verify reusable tools and library components. Discovery alone is not execution; an import alone is not functional reuse.

## Rules
- Use fresh disposable projects under `workspace/projects/` for staging and generated-app tests.
- Exercise real MCP servers and actual component source; do not mock tool results or substitute lookalike components.
- Inspect runtime compatibility and licensing before staging. Never stage pending-review or restricted items.
- Verify low-risk direct calls and medium/high-risk approval gates separately. No side effects before owner approval.
- Typecheck and production-build generated projects, then exercise rendered controls in Chrome.
- Preserve existing user files and projects; remove only explicitly created fixtures.
- PASS requires real invocation and independent evidence. Record provider/credential blocks as BLOCKED, never PASS.

## Tool capability tests

| ID | Capability | End-to-end acceptance criteria | Status |
|---|---|---|---|
| T01 | Original tool inventory | Discover all 149 original tool schemas, 29 categories, risk metadata and argument schemas. | PASS — 149 schemas; 68 low / 63 medium / 18 high. |
| T02 | Low-risk direct tool execution | Invoke a harmless read-only original tool and independently verify its result. | PASS — current_time, find_files and grep against a disposable file. |
| T03 | Approval-gated execution | Request a medium/high-risk action; prove pending state has no side effect; verify exact-argument execution and replay protection. | PASS — direct append_file blocked; request remained pending; no file created. |
| T04 | Connected MCP tools | Connect a disposable stdio MCP server, discover/invoke its tool, disconnect, and prove it is no longer callable. | PASS — see Capability Suite 2, test 08. |
| T05 | Library search | Search by component name, capability and category; verify package, import, maturity and runtime compatibility. | PASS — live MCP search and 113 catalog entries. |
| T06 | Library inspection | Inspect manifest, license, component source, dependencies and status before reuse. | PASS — UI and legal-evidence package manifests/licenses inspected. |
| T07 | Bounded source reading | Read actual source/license through MCP; reject traversal, secrets, oversized and binary files. | PASS — actual Button source read; parent traversal rejected. |
| T08 | Component staging | Stage a component package into a disposable project; verify source, manifest and license; confirm staging does not execute code. | PASS — 94 UI files and 18 evidence files; licenses preserved; executed=false. |
| T09 | Staging safety | Duplicate staging does not overwrite; invalid paths and restricted/pending-review items are refused. | PASS — repeat stage idempotent; invalid item and traversal rejected. |
| T10 | Media and filesystem tools | Use real media and filesystem tools on a disposable fixture; verify bytes, metadata and cleanup. | PASS — see Capability Suite 2, tests 19 and 24. |
| T11 | Active project context in Antigravity MCP | Run the self-registered MCP gateway during a managed project run; verify the trusted active project ID is resolved, staging is confined to that project, and audit records use project scope. | PASS — Antigravity now passes the managed project ID; gateway validates it against SQLite and project root before using it. |

## Component reuse and build tests

| ID | Capability | End-to-end acceptance criteria | Status |
|---|---|---|---|
| C01 | Primitive reuse | Reuse actual Button, Card and StatCard exports from the staged UI package; no substitute implementation. | PASS — real exports rendered from staged UI package. |
| C02 | Cross-package composition | Combine UI primitives with EvidenceExhibitCard and EvidenceTimeline from the legal-evidence package. | PASS — real components from two separately staged packages. |
| C03 | Generated project integration | Resolve local package imports/styles; pass TypeScript typecheck and production build in a clean React/Vite project. | PASS — generated fixture typecheck and production build. |
| C04 | Browser interaction | Render composed components in Chrome; click a real library Button, verify state change, and verify evidence content/timeline. | PASS — Chrome click updated React state twice; evidence and timeline rendered. |
| C05 | Visual/accessibility sanity | Verify accessible names/roles, visible content, no browser errors, and no desktop/mobile horizontal overflow. | PASS — no JS errors or desktop/mobile horizontal overflow. |
| C06 | Package regression | Run UI, legal-evidence and newsletter package tests; record results independently. | PASS — all three package test commands and repo typecheck exited 0. |
| C07 | Library-first build decision | Ask MycoMind to build a multi-part interface; verify it searches/inspects first, reuses compatible components, composes them, and creates only missing glue. | PASS — live Antigravity run; 10 tests, typecheck, production build and independent verifier passed. |
| C08 | Compatibility fallback | Request an advanced data grid; verify incompatible source references are not treated as drop-in packages and a compatible first-party fallback is inspected and staged. | PASS — rejected React 19/Tailwind v4 source-reference as a drop-in; selected React 18.2+ DataTable from the first-party UI package. |
| C09 | Requirement-aware verification | Submit a build request against an unchanged starter; verify the independent verifier does not mark the scaffold as satisfying the request. | PASS — task-aware preflight rejects starter placeholders and checks source for prompt-specific evidence before build/browser health checks. Regression covers both the helper and full verifier path. |

## Execution log

No test is passed until its invocation, output and independent check are recorded here.

## Execution log

- **T01 PASS:** Original MycoMind Tools catalog returned 149 schemas: 68 low-risk, 63 medium-risk and 18 high-risk.
- **T02 PASS:** Invoked `current_time`, `find_files` and `grep` through the actual Original Tools MCP server. A unique marker in a disposable file was independently confirmed by the tool outputs and by reading the file.
- **T03 PASS:** A direct medium-risk `append_file` call was rejected. The explicit approval request remained `pending_approval`; the target file did not exist afterward. The test deliberately left it pending and did not approve it.
- **T04 PASS:** Reuses the real stdio MCP connect/discover/invoke/disconnect test from Capability Suite 2 test 08.
- **T05–T09 PASS:** The actual Component & Engine Library MCP server returned 113 catalog entries; searched Button; inspected the UI package manifest and MIT license; read `src/components/primitives.tsx`; rejected `../package.json`; staged the UI and legal-evidence packages; verified 94 and 18 files respectively, preserved licenses, `executed:false`, duplicate staging idempotency, and invalid item rejection. A staging filter that previously excluded design-token CSS files by matching any filename containing "token" was narrowed; the staged package now includes its real token stylesheet and builds correctly.
- **T10 PASS:** Reuses the actual filesystem and media end-to-end checks in Capability Suite 2 tests 19 and 24.
- **T11 PASS:** Added project-scoped MCP context propagation for Antigravity. The adapter passes the active managed project ID; the self-registered gateway validates the project record and real path before adopting it. A live gateway test staged 94 files into the correct project without executing imported code.
- **C01–C05 PASS:** A disposable React/Vite project staged both packages, imported the actual UI and legal-evidence exports, passed TypeScript typecheck and Vite production build, and rendered in headless Chrome. A real Button click updated React state twice. Evidence exhibit and timeline content rendered; no browser exceptions or desktop/mobile horizontal overflow. The repeatable runner is `scripts/component-composition-acceptance.mjs`.
- **C06 PASS:** UI, legal-evidence and newsletter component package test commands all exited 0; repository typecheck exited 0.
- **C07 PASS:** A real Antigravity project run searched, inspected, read and staged both packages; installed dependencies offline; built the dashboard with the actual components; added filter and rendering tests; passed typecheck, 10/10 project tests, production build and independent verification. A separate Chrome test against the production preview verified status filtering (3 → 1 → 3), text search (3 → 1), component rendering and responsive overflow behavior.
- **C08 PASS:** The live library catalog identified Advanced Data Grid as a React 19/Tailwind v4 source reference, not a drop-in. The runner refused to stage/import that candidate as a compatible package, searched for DataTable, confirmed the React 18.2+ first-party package and license, read its real source, and staged the fallback without executing it. This verifies catalog-guided fallback selection and compatibility handling at the library-tool layer; the final app build remains separately covered by C03–C07.
- **C09 PASS (regression fixed):** `verifyProject` now receives the task prompt and runs a task-outcome preflight before dependency/build/browser checks. It rejects known starter-template placeholders and requires prompt-specific terms in application source for create/build/implement requests. Five regression cases cover no-op starter rejection through the full verifier, relevant dashboard evidence, unrelated source, and maintenance-only prompts. This is a deterministic baseline guard, not yet a substitute for structured acceptance criteria or semantic UI assertions for every task type.

### Reproducible runners

- `npm run test:acceptance:tools` — T01–T03.
- `npm run test:acceptance:components` — T05–T09 and C03–C05.
- `./node_modules/.bin/vitest run apps/server/src/verification-manager.test.ts` — C09 task-outcome and no-op regression.
- T11 is an integration check against the running MycoMind API; C07 is a live agent project run.
