# Tool Acquisition Register

**Rule:** candidates below are not installed or certified merely because they appear here. Verify current repository, release, license, dependencies, installation scripts, supported platforms, maintenance and sandbox behavior before acquisition. Keep independently licensed tools as external processes; do not vendor without a compatible license review.

## First-wave candidates

| Area | Candidate tools | Proposed purpose | Current status |
|---|---|---|---|
| Network inventory | Nmap, arp-scan, dnsx, httpx | Scoped host/service inventory and DNS/HTTP checks | Not installed/certified; scope and license review required |
| Packet analysis | Wireshark, TShark, tcpdump | Packet capture and protocol troubleshooting | tcpdump present at /usr/sbin/tcpdump but not integrated/certified; Wireshark/TShark not found; capture permission and privacy controls required |
| Network detection | Zeek, Suricata | Network telemetry and IDS/NSM | Not installed/certified; resource footprint and deployment design required |
| Web testing | OWASP ZAP, Nuclei, testssl.sh | Non-destructive web/TLS checks and scoped templates | Not installed/certified; active test approval and rate limits required |
| Code and dependency security | Semgrep, Trivy, Gitleaks, Grype | SAST, dependency/image scans and secret detection | Gitleaks 8.30.1 and Trivy 0.77.0 installed locally; initial offline pilot completed; native agent integration pending |
| Configuration audit | Lynis, Checkov, Prowler | Host, IaC and cloud configuration assessment | Not installed/certified; permissions and data access review required |
| Vulnerability management | Greenbone/OpenVAS | Managed vulnerability assessment | Not installed/certified; heavier service and resource impact; defer until needed |
| Endpoint/log investigation | Wazuh, osquery, Velociraptor | Endpoint telemetry and incident triage | Not installed/certified; service architecture and privacy review required |
| Identity/AD lab assessment | BloodHound CE, Impacket, NetExec, Certipy | Authorized directory security review in a dedicated lab | Not installed/certified; isolated lab and per-project license review required |
| Controlled adversary simulation | Atomic Red Team, MITRE Caldera | Defensive detection validation in isolated test environments | Not installed/certified; owner-approved lab only |

## Historical candidates requiring extra review
Metasploit, sqlmap, ffuf, feroxbuster, katana, subfinder, naabu, Amass, Hashcat, John the Ripper, Hydra and Mythic appeared in the original owner research. Do not install them as a bundle. Assess individual necessity, license, abuse potential, dependencies and isolation requirements. Credential attack tooling is excluded from first-wave installation.

## Acquisition sequence
1. Start with repo-local passive checks: Gitleaks, Trivy filesystem/config scanning, Semgrep and Checkov after reviewing their current official releases and licenses.
2. Add local host/network read-only diagnostics only after native terminal scope and audit logging exist.
3. Add packet capture only with explicit interface and capture-duration approval.
4. Add active scanners only after scope/ROE enforcement, rate limits, stop conditions and independent result verification are implemented.
5. Add EDR/SIEM and lab adversary simulation only after resource, privacy, isolation and retention designs are approved.

No installation or active scan was performed in this acquisition slice.


## Acquired tools — 2026-12-24

- **Gitleaks 8.30.1 (MIT):** official release archive installed at `~/.mycomind/tools/bin/gitleaks`; SHA-256 verified against the upstream release checksum file. Upstream currently describes the project as feature-complete with security fixes going forward.
- **Trivy 0.77.0 (Apache-2.0):** official release archive installed at `~/.mycomind/tools/bin/trivy`; SHA-256 verified against the upstream release checksum file.
- Both binaries are isolated under `~/.mycomind/tools/bin`; no Homebrew formula was installed, no Go toolchain was upgraded, and the global PATH was not changed. License files and release archives are preserved under `~/.mycomind/tools/`.

### Initial local-only scan results

- Gitleaks scanned the MycoMind working tree (not Git history), with full redaction and generated/dependency directories excluded. It reported four candidates: three are in tracked test/fixture files; one is in `tools/searxng/settings.yml`, which is untracked and explicitly ignored by `tools/searxng/.gitignore`. No secret values were emitted. Review the fixtures before adding any allowlist.
- Trivy scanned the local tree offline using only `misconfig` and `secret` scanners; no vulnerability database was downloaded. It reported zero secret findings and two Dockerfile configuration findings: DS-0026 LOW (missing HEALTHCHECK in the optional document-malware-scanner service) and DS-0002 HIGH (root user in the preserved third-party Manus runtime). The latter is legacy/reference code and was not modified.
- These are first-pass scanner findings, not a complete security audit. The binaries are installed locally but are not yet exposed as native MycoMind MCP tools.
