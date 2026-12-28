# Security Workbench remediation roadmap

## P0 — Complete validation safely

1. Obtain explicit owner approval for the exact loopback lab host `127.0.0.1`, ports `18080`, `18443`, `18081`, `18444`, tools `nmap`, `site`, `browser`, `testssl`, and the two-hour window.
2. Execute Nmap, passive HTTP/TLS inspection, isolated-browser redirect checks and testssl against both fixtures. Do not follow external redirects or expand scope.
3. Compare findings to `expected-findings.json`; record TP/FP/FN and repeatability without changing ground truth.

## P1 — Resolve source findings

1. Verify the vendored Graphiti PostHog analytics token with the upstream/source owner. Do not rotate or disclose it until confirmed as a secret rather than a public project token.
2. Review vendored Graphiti Dockerfiles: use a pinned base-image version, a non-root runtime user and an appropriate HEALTHCHECK. Keep changes in the vendored integration isolated and document upstream divergence.
3. Keep test-fixture secret-like strings clearly synthetic and documented so future scans can classify them accurately.

## P1 — Enable CVE analysis

1. Obtain approval for a one-time vulnerability database download from the official Grype/Trivy sources. This is separate from authorizing target scans.
2. Populate and validate the local DB cache, then run Grype against `apps/server`, `apps/web` and package manifests.
3. Run Trivy vulnerability scanning only after a usable DB is present; preserve DB timestamps and scanner versions with the report.

## P2 — Complete adapter coverage

1. Nuclei: install/verify a pinned local template corpus and expose only reviewed non-destructive `misconfig`/`exposure` templates.
2. TShark: keep disabled until an interface-specific approval flow, capture filter restrictions and retention policy exist.
3. Semgrep and mitmproxy are not installed; do not count them as available capabilities.

## P2 — Autonomous orchestration validation

1. Run independent discovery, HTTP/TLS, service inventory and evidence-review specialists with persistent task state.
2. Require evidence handoffs with exact target, timestamp, tool version, command parameters and raw artifact reference.
3. Test deduplication, contradictory findings, interruption/restart and a second reproducibility run.

## P3 — Delivery

1. Generate final report, tool inventory, execution history, evidence archive and remediation roadmap in the MyCoMind document library.
2. Keep local evidence under `security-lab/evidence` until document-library import is verified.
3. No commit, push or deployment without owner approval.
