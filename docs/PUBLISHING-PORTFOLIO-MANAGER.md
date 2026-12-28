# Publishing & Portfolio Manager

MyCoMind seeds a persistent Publishing & Portfolio Manager and five specialist collaborators:

- Developmental Editor
- Copy Editor & Proofreader
- Research & Fact-Checking Auditor
- Book Production Specialist
- Book Portfolio Curator

## Workflow

Discover and inventory source assets → triage the catalogue → developmental edit → copy edit → fact-check → produce and preflight print/ebook files → update the portfolio → independently validate → request owner approval for external release.

Book and portfolio requests are classified as a bounded publishing task (up to five concurrent specialists, a 30-minute run budget, high reasoning). The existing provider-native specialist runtime performs delegation; MyCoMind must not claim a specialist was spawned unless runtime activity confirms it.

## Guardrails

- Preserve originals and Git history; use separate working copies and checkpoints.
- Use registered project workspaces and explicitly approved filesystem roots.
- Do not invent content, sources, covers, testimonials, ISBNs, metadata or publication status.
- The Book Studio readiness report is preliminary; it is not retailer compliance certification.
- Do not upload to retailers, purchase services, commercially publish, or deploy the portfolio without explicit owner approval.
- Report every unverified production check and missing asset.

## Book Studio integration

Book Studio still owns the source library in browser IndexedDB. A local sync bridge now mirrors the library to MyCoMind SQLite for agent read access. The agent can list the catalogue and retrieve full manuscript JSON through the local read API. The mirror is read-only to agents: they must create separate working copies and production artifacts in the active approved project workspace, preserving the original Book Studio books. Browser sync runs after hydration, after edits, and periodically; Book Studio remains usable if the API is unavailable.
