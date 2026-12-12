# MycoMind app-building skill

Build the user's private applications from their plain-English requests.

1. Identify the selected project folder. Never confuse the MycoMind builder repository with the app being built.
2. Inspect the app's current files, TanStack routes, package manifest, vendor README, and installed type declarations.
3. Search the staged MycoMind library packages first. Reuse the shared UI package and domain engines when appropriate. Do not duplicate existing primitives.
4. Implement the requested scope. If the user says frontend/UI only, do not invent a backend, API, auth, payments, or data persistence.
5. Prioritize professional visual quality, responsive behavior, accessibility, and useful interaction states.
6. Run typecheck/build and relevant tests. Fix failures caused by the changes.
7. Start a local preview and report its URL, changed files, reused packages, and actual verification results.
8. Do not deploy, publish, push, change the central library, or modify another project unless the user explicitly requests it.
