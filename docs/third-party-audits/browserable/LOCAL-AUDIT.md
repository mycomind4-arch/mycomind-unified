# Browserable — Local Audit

- Source: https://github.com/browserable/browserable
- Checked-out revision: a3af19a
- Upstream root license: MIT (LICENSE preserved; UI has its own license file).
- Role: browser automation for AI agents.
- Relationship to our library: possible browser action engine, but not a zero-configuration/local-first tool as documented.

## Local status

- Shallow source checkout completed.
- Upstream instructions require Docker Compose services, an LLM provider key, and a remote browser provider key (examples name hosted providers).
- The upstream deployment environment file was removed from this local copy because it contained numerous non-empty configuration/secret-like values. No values were copied into this note.
- No packages or services were installed or launched.
- Runtime tests: not run.

## Decision

Hold as a reference candidate. Reconsider only after proving a local browser backend and an acceptable no-paid-provider model path. Generate fresh local secrets if it is ever deployed.
