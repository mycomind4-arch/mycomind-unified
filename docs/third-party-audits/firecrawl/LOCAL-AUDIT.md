# Firecrawl Local — Local Audit

- Upstream: https://github.com/firecrawl/firecrawl/tree/main/apps/local
- Checked out: 2026-12-05
- Revision: 60e708c (shallow sparse checkout)
- Crate: `firecrawl-local` 0.1.1
- License: AGPL-3.0; upstream root LICENSE preserved.
- Checkout: approximately 2.0 MB, including `apps/local` and its required local path dependency `apps/api/native/crates/firecrawl-core`.

## What is reusable

- Single local binary for website scrape, crawl and URL mapping.
- Converts pages into Markdown and can process PDFs and Office documents locally.
- Can expose a local Firecrawl v2-compatible API on port 3002.
- Can operate as an MCP server for local agent workflows.
- Uses the machine's Chrome/Chromium for JavaScript-heavy pages.

## Important operating boundary

- Local scraping/crawling/mapping can run without a database, queue, or paid API.
- The documented default can fall back to Firecrawl Cloud for pages that fail locally. Set `FIRECRAWL_CLOUD=off` to prevent cloud fallback and keep scraping local.
- Search, Alexandria, and some advanced agent/interact features are Cloud capabilities, not part of the fully local engine.
- Respect site terms, privacy requirements and robots.txt.

## Local verification

- Cargo metadata: PASS (`cargo metadata --no-deps --format-version 1`).
- Rust/Cargo and Xcode Command Line Tools are installed.
- Build and runtime tests: NOT RUN; no Rust dependencies were downloaded and no binary was built.
- No Firecrawl account, API key, paid service or cloud request was used.

## License and product caution

AGPL-3.0 is materially different from MIT/Apache-2.0. Keep this engine isolated as a separate third-party program. Do not copy its implementation into a product or combine it into a distributed/hosted product without reviewing the AGPL obligations for that deployment. The separate SDKs may have different licenses; inspect their individual package licenses before reuse.

## Decision

KEEP as a high-value isolated web-ingestion candidate. Before any product integration, verify the no-cloud mode, local API binding/security defaults, and AGPL implications. Prefer a separately managed local process rather than merging source into our own engine packages.
