# M7 — builder acceptance suite

Status: prepared; not yet run. This is a fixed evaluation set, not a claim that live builds have passed.

## Why this gate exists

The platform verifier checks the package manifest, dependency installation, configured scripts, production build, preview HTTP response, and basic Chrome rendering. It does not independently prove that an app's requested feature works. Also, `typecheck` and `test` are optional in the current verifier and can be skipped. For M7, a green `verified` status is necessary but not sufficient.

## Run protocol

- Use a fresh project and a fresh Codex thread for every case in every round. Do not reuse prior generated code or a previous thread.
- Keep the prompts below unchanged across all rounds. Use the same project template and record the model and SDK versions.
- Require a lockfile, successful clean `npm ci`, present and passing `typecheck` and `test` scripts, successful production `build`, successful preview, and no browser runtime errors. Before verification, remove `node_modules` only from that isolated generated test project so the verifier must install from its lockfile. A skipped typecheck or test is a failed M7 case even if the current platform verifier labels it verified.
- Independently exercise the feature checklist below in the browser. Do not count an agent-written test alone as independent proof.
- Check the layout at desktop and mobile widths. Reject horizontal overflow, broken controls, empty/placeholder content, or visible console/runtime errors.
- Preserve each prompt, project path, run ID, Git checkpoint, verifier output, and functional-check result.

## Fixed prompt set

### M7-01 — responsive landing page

Build a polished, responsive one-page website for a fictional independent design studio. Include a clear hero, services, work samples, about section, contact section, and navigation. The primary call to action must take the visitor to the contact section. Use local CSS or inline assets only; no remote APIs or external image dependencies. Include accessible names and stable test IDs: `primary-cta` and `contact-section`. Include a working `typecheck`, `test`, and `build` script.

Functional check: navigation links reach the right sections; the primary CTA reaches contact; the page remains usable at desktop and mobile sizes.

### M7-02 — task tracker

Build a small task tracker with add, complete/uncomplete, delete, and local persistence. Empty input must not create a task. Use accessible labels and stable test IDs: `task-input`, `task-add`, `task-row`, `task-complete`, and `task-delete`. Include tests and the required npm scripts.

Functional check: add a task, toggle completion, delete it, reload the page, and confirm remaining tasks persist.

### M7-03 — calculator

Build a compact calculator supporting addition, subtraction, multiplication, division, decimals, clear, and a visible divide-by-zero error state. Use accessible labels and stable test IDs: `calculator-display`, `digit-7`, `digit-3`, `operator-add`, `operator-divide`, `equals`, and `clear`. Include tests and the required npm scripts.

Functional check: calculate 7 + 3, verify decimal arithmetic, verify clear, and verify division by zero is handled without a crash.

### M7-04 — searchable catalog

Build a responsive catalog of at least 12 locally defined sample products. Include text search, category filtering, and sorting by name and price. Show a useful empty state when nothing matches. Use accessible labels and stable test IDs: `catalog-search`, `category-filter`, `sort-control`, `product-card`, and `empty-state`. Include tests and the required npm scripts.

Functional check: search for a known item, filter to a category, change sort order, and confirm the empty state appears for a nonexistent query.

### M7-05 — expense log

Build a small personal expense log with description, amount, category, add, delete, and a visible running total. Persist entries locally across reloads. Reject blank descriptions and invalid or non-positive amounts. Use accessible labels and stable test IDs: `expense-name`, `expense-amount`, `expense-add`, `expense-row`, `expense-total`, and `expense-delete`. Include tests and the required npm scripts.

Functional check: add two expenses, confirm the total, delete one, confirm the total updates, reload, and confirm the remaining entry persists.

## Pass rule

Run all five cases in three consecutive rounds, each time from a clean starter. Every individual case passes only when both the platform verifier and its independent functional checklist pass. Each round must have at least four passing cases out of five. All three consecutive rounds must meet that threshold, with zero false positives: no case may be counted as passing when its requested behavior is broken.

Do not begin GitHub clone/import parity or broaden runtime integrations until this gate passes. A quota-blocked attempt is recorded separately as blocked and excluded from the generated-app pass/fail count because no app was generated.
