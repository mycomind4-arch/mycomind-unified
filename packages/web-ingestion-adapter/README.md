# Web Ingestion Adapter

Zero-dependency Node.js client and launcher for Firecrawl Local.

## Usage

    import { FirecrawlLocalClient, startFirecrawlLocal } from "@mycomind/web-ingestion-adapter";

    const child = startFirecrawlLocal();
    const firecrawl = new FirecrawlLocalClient();
    await firecrawl.waitUntilReady();
    const page = await firecrawl.scrape("https://example.org");
    console.log(page.markdown);

Start the local binary separately if preferred:

    FIRECRAWL_CLOUD=off firecrawl-local serve --host 127.0.0.1 --port 3002

The launcher binds to loopback and forces cloud fallback off. The adapter only accepts a loopback Firecrawl API base URL. Firecrawl Local's public-only serve defaults remain in place; do not enable private-network access for untrusted browsing. Local scraping/crawling/mapping are separate from cloud-only search and data-provider features.

## Tests

    npm test

Tests use a fake Fetch implementation; no network requests, API keys, or paid service are used.
