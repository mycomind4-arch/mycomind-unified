# Local Audit Note

This is an upstream source checkout saved for evaluation, not a deployed service.

The upstream `deployment/.env` file was removed from this local copy because it contained numerous non-empty configuration and secret-like values. Generate local development secrets and configure provider credentials only when you intentionally deploy it. Do not commit local `.env` files.

Browserable's upstream setup describes Docker Compose, a database/cache/object-storage stack, an LLM provider key, and a remote-browser provider key. Treat it as an experimental candidate until a local-only, no-paid-provider path is proven.
