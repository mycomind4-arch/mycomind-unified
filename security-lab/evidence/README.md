# Security Assessment Evidence Archive

- `assessment-report.md` — current formal assessment report and acceptance status.
- `assessment-progress.md` — chronological progress and current blockers.
- `remediation-roadmap.md` — prioritized remediation and next steps.
- `tool-inventory.json` — installed, integrated, version-verified and execution-tested distinctions.
- `tool-status.json` — live Security Workbench status snapshot.
- `test-results.json` — TypeScript and focused regression results.
- `execution-history.json` — persisted tool execution and blocked-attempt events.
- `authorization-records.json` — current approved target records (empty until owner approval).
- `approved-filesystem-roots.json` — MyCoMind-approved local filesystem roots.
- `expected-findings.json` — seeded lab ground truth.
- `lab-compose.yaml`, `lab-fixture-server.mjs`, `lab-Dockerfile` — exact lab source/configuration used for deployment.
- `lab-runtime.json` / `docker-compose-ps.txt` / `docker-network.json` — Docker isolation and container state.
- `security-assessment-evidence.zip` — compressed copy of this evidence folder (created after the index is finalized).
- `server-source-scan.json`, `web-source-scan.json`, `packages-source-scan.json` — redacted source scan outputs.
- `source-scan-classification.json` — manual false-positive and finding classification.
- `grype-dependency-scan.json` — Grype DB availability result; no CVE scan performed.
- `host-audit.json`, `host-audit*.log`, `host-audit*-report.dat` — partial Lynis audit attempts.

No credential values are stored in scanner summaries. No target network scan has been executed yet.

## Public repository privacy boundary

The repository tracks redacted assessment summaries and isolated lab evidence only. Raw host-audit logs/reports, account paths, host identifiers, interface addresses, MAC addresses, and process inventories are retained locally and excluded from the public repository. Their omission does not change the assessment status or imply that a complete host audit was achieved.
