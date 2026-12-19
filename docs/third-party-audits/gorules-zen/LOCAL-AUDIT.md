# GoRules ZEN — Fair Process fit assessment

- Repository: https://github.com/gorules/zen
- Upstream revision: 62cd15985841c5e92cf3a7fda5feda3ba6f31421
- License: MIT (upstream LICENSE preserved)
- Source checkout: complete shallow clone

## What it offers
A Rust-based, cross-platform business rules engine with Node.js bindings,
decision tables, graph-based decision models, policy documents, typed inputs,
and deterministic evaluation. The Node binding package is @gorules/zen-engine.

## Fair Process assessment
**Do not replace the existing Fair Process policy evaluator with ZEN.** The
existing policy engine is already designed around citation-bearing rules,
versioned jurisdictional packs, provisional activation, and neutral statuses
such as Observed, NotLocated, InsufficientEvidence, AwaitingTrigger, and
Satisfied. That legal-safety boundary is more important than adding a generic
rules DSL.

ZEN may be useful later for non-legal operational decisions, workflow routing,
or simulation. Any legal/procedural rule would still need source citations,
jurisdiction, effective dates, human review, and Fair Process's neutral output
vocabulary around it.

## Runtime caution
The Node package is a native Rust/N-API binding with optional platform binaries.
It also publishes a browser/WASM entry. Cloudflare Workers compatibility must
be proven before deployment; a successful Node.js test is not a Workers test.

## Decision
Saved as a third-party source reference. No code extracted and no Fair Process
dependencies changed.
