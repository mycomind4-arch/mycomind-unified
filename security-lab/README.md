# MyCoMind Security Workbench — isolated validation lab

This lab is deliberately limited to two local HTTP(S) fixtures. It is not a production deployment and must never be exposed publicly.

## Isolation

- Both services bind only to host loopback (127.0.0.1).
- Both containers attach only to the Docker internal assessment network.
- No published port binds to a LAN or public interface.
- Containers drop Linux capabilities, run as the unprivileged Node user, use read-only root filesystems, and have CPU, memory, and PID limits.
- No exploit, brute-force, destructive, or state-changing test is required.

## Targets

| Fixture | Host ports | Expected behavior |
|---|---|---|
| Vulnerable | 18080/tcp, 18443/tcp | Missing HTTP security headers, legacy banner, TLS 1.0/1.1 |
| Known-good | 18081/tcp, 18444/tcp | Redirects HTTP to HTTPS, modern TLS minimum, security headers |

The certificates are generated locally and are intentionally not publicly trusted. This is a known fixture limitation shared by both targets; do not count it as a differential false positive.

## Lifecycle

From this directory:

- docker compose config validates the lab definition.
- docker compose build builds the local fixture image.
- docker compose up -d starts the two targets.
- docker compose ps verifies the services.
- docker compose down stops and removes the containers and network.

Do not start assessment scans until the Security Workbench has persisted authorization for the exact loopback targets, approved test window, and scan limits. Active scanning must be separately approved through the Workbench.

## Ground truth

expected-findings.json is the source of truth for seeded findings and control expectations. Assessment results must be compared to this file; scanner output must never be rewritten to match the expected result.

## Current status

Two containers are running from the local fixture image. Docker inspection verified loopback-only published ports, an internal-only bridge network, dropped capabilities, read-only roots, and per-container CPU/memory/PID limits. HTTP/TLS service health and scanner behavior remain unverified pending persisted owner authorization. Source scan, tool inventory, test results and partial Lynis evidence are archived under `evidence/`.
