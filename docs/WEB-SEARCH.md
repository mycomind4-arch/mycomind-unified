# Web Search

## AI conversation search
Ordinary MycoMind conversations use the Codex runtime's **live web-search tool**. The agent can decide when current or external evidence is needed, rewrite a question into focused searches, run follow-up searches, compare sources and synthesize a cited answer in the conversation. This does not require Docker or a local SearXNG instance. Web search is enabled independently from shell network access; the agent's command sandbox remains configured with network access disabled. Search results and page content are treated as untrusted input.

## Deep Research mode
The New chat composer includes an explicit Deep Research mode. It uses the same Codex conversation agent and native live web search, but applies a longer bounded runtime and a multi-stage research protocol: scope the question, plan workstreams, search iteratively, inspect and compare sources, seek counter-evidence, assess source quality, and produce a structured report with claim-level citations, uncertainty and limitations. Research is streamed through the existing conversation activity feed and can be cancelled. The current implementation does not yet provide a separately editable pre-run plan, durable standalone report library, or export workflow; those are follow-on capabilities, not claims of the current build.

## Dedicated search workspace
Open Web Search in the workspace sidebar. This page displays raw search results for browsing, including images and videos. It is a separate capability from AI conversation search. It combines Wikipedia and Crossref reference results with a local SearXNG aggregator when available.
Open Web Search in the workspace sidebar. Searches Wikipedia and Crossref in parallel, deduplicates URLs and combines rankings. These are reference and scholarly sources, not a general web index. Provider failures are displayed.

For general web search, connect a local SearXNG instance with JSON output enabled. Set MYCOMIND_SEARXNG_URL to its loopback base URL (for example http://127.0.0.1:8888) in the server environment before starting MycoMind. SearXNG queries its configured upstream engines; queries are sent to those services. Availability depends on upstream rate limits and configuration. No paid service is required by MycoMind.

The search endpoint is read-only. Results are links, not independently verified facts. Ranking uses reciprocal rank fusion; it does not establish superiority over Google.

## Start the local general-web aggregator
Start Docker Desktop, then from the repository root run:
```sh
bash tools/searxng/start.sh
```
The script creates a private random secret and starts SearXNG on 127.0.0.1:8888. MycoMind discovers that address automatically. The first run downloads the SearXNG image. Stop it with `docker compose -f tools/searxng/compose.yaml down`. Docker and upstream search engines are optional; the reference providers work independently. General web search requires the aggregator to be running. Upstream engines may rate-limit or block requests.

## Image and video search
Use the Images and Videos tabs. Search requests ask SearXNG to disable SafeSearch (safesearch=0). Upstream engines may enforce their own filters, require sign-in, or block requests; results cannot be guaranteed unfiltered. Wikimedia Commons is also queried as a public media source. Its results are limited to its own collection. Media previews load from the source when displayed; clicking opens the source page. No paid API is required.
