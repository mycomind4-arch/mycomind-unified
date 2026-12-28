# MyCoMind Unified — Security Assessment Report

**Assessment status: IN PROGRESS — acceptance criteria not yet met**
**Assessment date:** 2026-12-27
**Repository baseline:** `main` at `c0fa9e6`; existing uncommitted work was preserved.
**Execution policy:** no commit, push or deployment performed.

## 1. Executive summary

The Security Workbench has been extended with persisted target authorization, exact-port enforcement, an isolated local lab, execution-event recording, source scanning, Grype and testssl adapters, and a non-privileged Lynis host-audit adapter. TypeScript validation passed and 56 focused regression tests passed across four test files.

The lab containers are running on an internal-only Docker network and expose only loopback-bound ports. Source scans completed for server, web and shared-package directories. The source scans found four vendored upstream Dockerfile misconfigurations and one PostHog analytics-token candidate requiring owner verification, alongside benign test/example false positives.

**No target network scan has been executed.** The persisted authorization table is empty. Unauthorized Nmap and testssl requests were both rejected before target traffic and recorded as blocked events. CVE scanning is also incomplete because neither Grype nor Trivy has a usable local vulnerability database.

## 2. Scope and safety controls

| Item | Approved lab definition |
|---|---|
| Host | `127.0.0.1` only |
| Vulnerable HTTP / TLS | `18080` / `18443` |
| Known-good HTTP / TLS | `18081` / `18444` |
| Allowed network tools after approval | Nmap, passive site inspection, isolated browser, testssl.sh |
| Authorization window | Two hours from explicit approval |
| Nmap limits | Exact approved ports, TCP connect, maximum 10 packets/sec, 90-second host timeout |
| Redirect / DNS policy | IPv4 literal only; hostnames and DNS resolution blocked; each browser request must match authorized host, port and tool |
| Packet capture | Disabled pending separate interface-specific approval |
| Destructive tests / exploit scripts | Prohibited |

The authorization UI requires an explicit checkbox and approval action. The server persists the target, ports, tools, active-scan approval, start/expiry window and limits in SQLite. Revocation is supported. Network execution attempts are recorded, including blocked attempts.

## 3. Lab deployment verification

Two Docker containers were started from the local fixture image. Docker inspection verified:

- `mycomind-security-assessment` has `internal=true`.
- Vulnerable fixture ports bind only to `127.0.0.1:18080` and `127.0.0.1:18443`.
- Known-good fixture ports bind only to `127.0.0.1:18081` and `127.0.0.1:18444`.
- Both containers use read-only root filesystems, drop all Linux capabilities, enable `no-new-privileges`, and have 256 MB memory limits, 0.5 CPU limits and PID limits.

Container configuration and process state were inspected. HTTP/TLS service health and application-level findings remain unverified until the owner authorizes target requests.

## 4. Engineering and regression validation

- `npm run typecheck`: **passed** after the latest TypeScript changes.
- Focused Vitest regression set: **56 passed, 0 failed** across `security-authorization.test.ts`, `app.test.ts`, `agent-team-bridge.test.ts` and `capability-exchange.test.ts`.
- Authorization unit coverage includes absent approval, explicit approval phrase, host and port restrictions, tool restrictions, active-scan permission, revocation, expiry and blocked-event logging.
- Specialist selection ranking defect was corrected: description relevance now carries more weight so a task-specific regulatory researcher outranks a generic book-research auditor.
- Whole-repository Gitleaks/Trivy scan exceeded the API timeout and was stopped. No successful result is attributed to that attempt. The application and package source directories were scanned separately instead.

This is focused validation, not a claim that the entire repository test suite passed.

## 5. Source assessment findings

### 5.1 Gitleaks

| Target | Candidates | Classification |
|---|---:|---|
| `apps/server/src` | 1 | Synthetic credential-like value in a redaction unit test |
| `apps/web/src` | 0 | — |
| `packages` | 4 | Three benign comment/example/test identifiers; one vendored PostHog token candidate requiring owner verification |

No credential values are included in the evidence summaries. The PostHog candidate is in vendored Graphiti telemetry code and may be a public client analytics project token; it is not labelled a confirmed secret.

### 5.2 Trivy misconfiguration and secret scanning

| Target | Findings |
|---|---:|
| `apps/server/src` | 0 |
| `apps/web/src` | 0 |
| `packages` | 4 |

The four findings are in vendored Graphiti Dockerfiles: two HIGH root-user configurations, one MEDIUM mutable `latest` image tag, and one LOW missing health check. They are source-template findings, not proof that a MyCoMind production container runs those images.

### 5.3 CVE vulnerability analysis

**Not performed.** Grype 0.124.0 is installed and its local adapter was exercised, but its vulnerability database is missing/invalid. The adapter refuses to download or update it. Trivy 0.77.0 completed misconfiguration/secret scans, but its vulnerability DB is unavailable. No CVE count or zero-vulnerability claim is made.

## 6. Local host audit

Lynis 3.1.7 is integrated in non-privileged pentest mode. Two attempts produced partial reports: one was interrupted during server reload; the second reached the two-minute timeout and reported one warning and twelve suggestions. The adapter timeout has been increased to four minutes, but a complete host audit has not yet been demonstrated. No root-only coverage is claimed.

## 7. Tool inventory status

See `tool-inventory.json` and `tool-status.json` for versions and the installed/integrated/tested distinctions. Current important gaps:

- Nmap: integrated; authorization gate verified; active scan not yet approved or executed.
- testssl.sh: integrated; authorization gate verified; scan not yet approved or executed.
- Grype: integrated; blocked by missing local DB.
- Lynis: integrated; partial audit only.
- Nuclei: binary installed, but no local template corpus was found; no adapter or scan.
- TShark: binary installed, but capture is disabled pending separate interface-specific approval.
- Semgrep and mitmproxy: not installed.

## 8. Accuracy and orchestration metrics

The lab's seeded findings have not yet been compared with scanner output because no target scan has been authorized. Therefore true positives, false positives, false negatives, coverage and reproducibility are **not yet measurable**. The source-scan classifications above are not substitutes for lab accuracy metrics.

Independent specialist handoffs, evidence reconciliation, contradiction resolution, interruption recovery and a second end-to-end lab run have also not yet been demonstrated.

## 9. Acceptance status

| Acceptance criterion | Status |
|---|---|
| Existing engineering audit and tool inventory | Partial — focused validation complete; full repository suite not run |
| Isolated lab created and container isolation inspected | Passed for configuration; service health pending |
| Persistent authorization and scope enforcement | Implemented and unit-tested; no owner approval record yet |
| Asset/service/TLS/HTTP lab assessment | Pending owner approval |
| CVE vulnerability assessment | Blocked by missing vulnerability database |
| Autonomous specialist orchestration and recovery | Not yet validated end-to-end |
| Accuracy against seeded weaknesses | Not yet measurable |
| Evidence/report/remediation artifacts | Saved under `security-lab/evidence` within the existing MyCoMind-approved read-write local project root; no separate document-library service was identified |
| No commit/push/deploy without approval | Complied |

## 10. Next required approvals

1. Explicitly approve active scans of `127.0.0.1` ports `18080`, `18443`, `18081`, `18444` for Nmap and testssl, with passive HTTP/TLS inspection and the isolated browser, for a two-hour window.
2. Separately approve downloading the official Grype/Trivy vulnerability database if CVE analysis is required. This is not target-scan authorization.

Until these gates are satisfied, the mission remains incomplete.
