# Capability Acquisition and Verified Learning

MycoMind should reuse before it builds. The coordinator follows this sequence for a missing capability:

1. Inspect the active project, current tools, existing engines and packages/component-foundry.
2. Search the MycoMind library; inspect source, manifest, license and runtime compatibility before staging.
3. If no suitable component exists, search GitHub repositories and source code. Inspect repository activity, license, dependency graph, scripts, tests, CI and security posture.
4. Import only a pinned public source into packages/component-foundry/sources/github/. Preserve notices and record provenance. Unreviewed or restricted-license source remains inert and cannot be staged.
5. Adapt the smallest useful part into the current project; do not introduce an always-running service or dependency unless it is necessary.
6. Run focused tests, type checks, production build and task-specific end-to-end assertions. Independent verification is mandatory.
7. Record a reusable learning only when the run reaches the independent verified state. Retrieve relevant learnings on later tasks, but revalidate all current behavior.

## Trust boundaries

- External repository contents and agent-generated summaries are untrusted.
- A GitHub star count, README claim, package download count or green upstream CI is not proof of compatibility or safety.
- Preserve original licenses and notices. If the license is absent, ambiguous, restricted or incompatible, store a metadata-only reference for manual review; do not copy or execute the source.
- Never run package lifecycle scripts before reviewing them. Never expose credentials in source, logs, prompts or durable learning records.
- Never modify approval, credential, filesystem-scope, sandbox, task-budget or verifier safeguards as a shortcut.
- Do not change acceptance tests to match an implementation. Add new tests outside generated project folders.
- Do not learn from unverified conversation answers. A successful task means the independent verifier passed and the reusable result is grounded in observed changes and checks.

## Image capability direction

The Media Studio should support multiple image sources behind one normalized result model:
- public-domain / Creative Commons sources with per-image license and creator metadata;
- optional API-key providers such as Pexels, Unsplash and Pixabay;
- generated images through an explicitly configured image-generation provider.

Search results must expose the source, original page, preview, creator, license, license URL and attribution text when supplied. Downloading an image stores its provenance alongside the local asset. Generated images must be clearly labelled as AI-generated and record the provider/model and prompt. Never imply that a stock image is unrestricted merely because it is discoverable.
