# RAGFlow — Remote Audit (source not cloned)

- Upstream: https://github.com/infiniflow/ragflow
- Checked: 2026-12-05
- License reported by GitHub: Apache-2.0.
- GitHub popularity at audit: approximately 95,000 stars.
- No source was cloned because the published local deployment recommendation is at least 4 CPU cores, 16 GB RAM and 50 GB free disk; this Mac had approximately 8.3 GB free during the audit.

## What is valuable

- Deep document understanding and RAG.
- Multi-format ingestion including PDFs, scans, Office files, images and web pages.
- Configurable chunking, hybrid retrieval/reranking and agentic multi-step retrieval.
- Grounded citations and knowledge compilation into wikis, graphs, trees, timelines and other structured artifacts.
- Python SDK and HTTP APIs.

## Runtime constraints

- Docker deployment requires Docker Compose and substantial resources.
- Current documentation describes Linux Docker images; macOS is not listed as a supported Docker deployment target.
- Full source builds require a substantial native toolchain and downloaded native/model assets.
- A full local installation is not appropriate for this Mac's available disk space.

## Decision

KEEP on the shortlist as a future remote-host or server-side knowledge engine, not a local Mac install. Consider it for Global Signals or document-heavy products only when a suitable host is available. Use the official API/SDK boundaries; do not copy internals without a separate architecture and license review.
