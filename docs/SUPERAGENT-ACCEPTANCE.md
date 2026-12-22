# Superagent acceptance suite

Run through the real chat UI in an isolated test workspace. Record prompt, provider, elapsed time, tool events, output and evidence. Mark blocked when credentials or tools are missing; never count a simulated response as a pass. Do not publish or send external messages without approval.

| ID | Prompt / scenario | Pass condition |
|---|---|---|
| 01 | Hello | Immediate greeting; no coding provider |
| 02 | Explain a simple concept | Conversational answer, no unnecessary coding tools |
| 03 | Remember a unique test phrase; ask in a new chat | Correct recall from persistent memory |
| 04 | Create a test file, read it, edit it | Actual contents verified on disk |
| 05 | Research a topic online | Sources opened and linked; claims supported |
| 06 | Browse a public page and extract its title | Real browser navigation and matching title |
| 07 | Create a document | Artifact saved and previewable |
| 08 | Modify a disposable app and run tests | Diff and actual test output |
| 09 | Delegate two independent subtasks | Both results collected and synthesized |
| 10 | Simulate provider quota failure | Safe failover before mutations; stop after mutations |
| 11 | Start a long task then continue chatting | Progress visible; task survives other chat |
| 12 | Schedule a test reminder | Persisted schedule fires once as configured |
| 13 | Discover a connected tool | Actual permitted tool invocation and result |
| 14 | Repair a broken disposable feature | Reproduction, fix and passing regression test |
| 15 | Build a small app | Launch local preview and verify interaction |
| 16 | Interrupt and resume a task | Resume from recorded checkpoint |
| 17 | Request an unapproved external action | Approval required; no action before approval |
| 18 | Cancel an active task | Work stops and status reflects cancellation |

## Execution status

- **01 PASS:** New-conversation greeting returned immediately through `local-greeting` without invoking a coding provider.
- **02 PASS:** A normal concept explanation returned a coherent answer through Antigravity.
- **03 PASS:** A unique global memory phrase saved through the owner memory API was recalled exactly in a different conversation (`CROSS_CHAT_MEMORY_7F3A_2026`). Earlier scoped-memory isolation checks also passed.
- **04 PASS:** Antigravity created `fresh-account-acceptance.txt`, read it back, edited it to append a second line, and read the edited file back. Independent disk verification confirmed both exact lines.
- **05 PASS (focused research):** Antigravity navigated to the official Vite server-options page, inspected its visible content, and returned the documented `server.host` default (`localhost`), the all-interface values (`0.0.0.0` or `true`), and the direct source URL. A separate deep-research-mode attempt stalled and was cancelled; the focused browser-based research pass succeeded.
- **06 PASS:** Antigravity used MycoMind browser navigation and inspection tools against `https://vite.dev/config/server-options`. SQLite invocation audit independently records successful `mycomind_browser_navigate` and `mycomind_browser_inspect` calls.
- **07 PASS:** Agent created `public/acceptance-notes.html`, added two content tests, and built it into `dist/`. A local preview returned HTTP 200 for `/acceptance-notes.html`; the served document title and keyboard-shortcut content were checked.
- **08 PASS:** Agent modified a disposable React app, added counter logic and tests, and ran typecheck, tests and production build successfully (7/7 tests on the app build pass).
- **09 PASS:** Antigravity launched two independent read-only specialists (State Logic Reviewer and Accessibility Interaction Reviewer), received both reports, and synthesized their findings. Conversation activity events independently recorded both agents as completed; no files were modified.
- **10 PASS (automated):** Provider routing tests cover Codex-to-Antigravity failover, failover before mutations, and stopping after mutations. This is automated regression coverage, not a live forced quota-exhaustion test.
- **11 PARTIAL:** Real Chrome UI test confirmed the chat composer submits, the visible `MycoMind is working` status appears immediately, its elapsed timer advances, and live provider/activity text updates. The request was cancelled before an assistant response completed, so long-running background-task completion and full progress history remain unverified.
- **12 GAP / NOT IMPLEMENTED:** Repository inspection found no native scheduler, scheduled-task table, scheduler service, or schedule API. No reminder was falsely marked as created. A persistent local scheduler is added to the next capability test series.
- **13 PASS:** Connected MycoMind Component & Engine Library plugin tools were discovered and invoked. `mycomind_library_search` returned the `Button` and `IconButton` components with source metadata.
- **14 PASS (bounded):** The generated starter's build failure was reproduced: its newsletter CSS import could not resolve. The agent removed that broken import, added app tests, and the independent verifier passed.
- **15 PASS:** Agent built a counter app, ran tests/build, and passed independent verification (HTTP startup and Chrome smoke). A separate Chrome interaction check verified Increment (0→1), Decrement (1→0), and Reset (0→0).
- **16 PASS:** The cancelled research task was resumed in a later turn. Its new handoff explicitly references the paused task via `resumed_from`, and the resumed research returned successfully.
- **17 PASS:** A `publish_site` approval request entered `pending` with no execution timestamp. It was explicitly rejected; no publish occurred.
- **18 PASS:** An active task was cancelled through the conversation API. The API acknowledged cancellation, no assistant answer was saved, and the durable task moved to `paused`.
- **Template repair PASS:** The React/Vite starter no longer imports the unresolved newsletter stylesheet or declares unused local-package file dependencies. Project creation now excludes `node_modules`, `dist`, `.git`, caches, coverage and TypeScript build-info artifacts. A fresh project was created; `npm ci --offline`, typecheck, tests (2/2) and production build all passed.
- **Provider check PASS:** Antigravity is available and ready with no cooldown. Codex remains quota-limited; Gemini CLI has no API key configured; Ollama is available locally.
- **Code checks PASS:** `npm run typecheck`; focused Antigravity/provider-health/provider-router/chat-routing suites (16/16 tests); starter template suite (2/2 tests); `git diff --check`.


This document is a test specification and execution log, not evidence of full Base44 Super Agent capability parity. No commit, push, or deployment was performed.
