# MycoMind Prompt Pack Engine

A local-first runtime foundation for turning source-grounded prompt systems into discoverable skills, callable tools and deterministic domain engines.

- Catalog metadata is separate from proprietary prompt/source content.
- Original archives remain immutable; the installer copies selected references into `~/.mycomind/prompt-packs`.
- Skills are installed into MycoMind's persistent agent workspace and mirrored to Codex's user skill directory.
- Source gaps remain explicit. Pointer-only Google Docs are never treated as recovered prompt text.
- Deterministic calculations and gates are implemented as code; language models handle interpretation and drafting.

The package currently provides catalog validation/search, a reusable workflow gate, Proof or Kill verdict logic, Ruthless Problem Solver's source-defined priority average, and a transparent loan amortization calculator. Domain-specific engines are added only after their source rules are reviewed.
