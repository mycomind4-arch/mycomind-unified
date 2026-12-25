# Tool Acquisition Register

**Rule:** candidates are not installed or certified merely because they appear here. Verify current source, release, license, dependencies, installation scripts, supported platforms, maintenance and sandbox behavior. Keep independently licensed tools as external processes.

## First-wave candidates

| Area | Candidate tools | Current status |
|---|---|---|
| Network inventory | Nmap, arp-scan, dnsx, httpx | Nmap 7.993 installed and integrated. One exact host per scan; top 100 TCP ports, 25 packets/sec cap, 90-second host timeout. arp-scan/dnsx/httpx deferred. |
| Packet analysis | Wireshark, TShark, tcpdump | Wireshark/TShark 4.6.11 installed and integrated; TShark interface enumeration works. Capture is currently blocked by `/dev/bpf*` permissions. Official ChmodBPF helper staged; install awaits device confirmation. tcpdump exists at `/usr/sbin/tcpdump` but is not integrated. |
| Network detection | Zeek, Suricata | Not installed; resource footprint and deployment design required. |
| Web testing | OWASP ZAP, Nuclei, testssl.sh | Not installed; evaluate prebuilt releases and keep active templates bounded. |
| Code and dependency security | Semgrep, Trivy, Gitleaks, Grype | Gitleaks 8.30.1 and Trivy 0.77.0 installed and integrated. Semgrep installation was stopped after its Python/Rust dependency attempted a long local cryptography build; seek a prebuilt-compatible route. Grype 0.124.0 installed (checksum verified); native adapter and vulnerability database setup pending. |
| Configuration audit | Lynis, Checkov, Prowler | Not installed; permissions and data-access review required. |
| Vulnerability management | Greenbone/OpenVAS | Not installed; heavier service and resource impact; defer until needed. |
| Endpoint/log investigation | Wazuh, osquery, Velociraptor | Not installed; service architecture and privacy review required. |
| Identity/AD lab assessment | BloodHound CE, Impacket, NetExec, Certipy | Not installed; isolated lab and per-project license review required. |
| Controlled adversary simulation | Atomic Red Team, MITRE Caldera | Not installed; isolated defensive validation lab only. |
| Intercepting proxy | mitmproxy, OWASP ZAP proxy | Not installed; Security Browser currently uses Chromium DevTools Protocol for request/response metadata, safe response headers and TLS details. |

## Integrated MycoMind tools
The Security Workbench is exposed through the local API and project MCP gateway. It includes status, host inventory, local code/secret/config scanning, passive public-site inspection, bounded Nmap scanning, short TShark capture, and the isolated Security Browser with inspect/navigation/screenshot controls.

## Acquisition sequence
1. Completed: integrate Gitleaks/Trivy and passive local checks.
2. Completed: install Nmap and add bounded exact-host TCP scanning.
3. Completed: install Wireshark/TShark and add short packet-capture workflow; pending ChmodBPF permission helper.
4. Next: add prebuilt Semgrep/Grype/Nuclei or ZAP integrations after compatibility and resource review.
5. Later: add EDR/SIEM, forensic acquisition, malware analysis and lab simulation only after local resource, privacy, isolation and retention design.

## Installed tools — 2026-12-25

- **Gitleaks 8.30.1 (MIT):** official upstream release archive, SHA-256 verified; `~/.mycomind/tools/bin/gitleaks`.
- **Trivy 0.77.0 (Apache-2.0):** official upstream release archive, SHA-256 verified; `~/.mycomind/tools/bin/trivy`.
- **Nmap 7.993 (NPSL):** official macOS DMG, SHA-256 verified; application resources copied under `~/.mycomind/tools/nmap/`, binary linked at `~/.mycomind/tools/bin/nmap`. The integration passes the relocated Nmap data directory explicitly.
- **Wireshark/TShark 4.6.11 (GPL-2.0-or-later):** official macOS DMG, SHA-256 verified; app copied to `~/.mycomind/tools/Wireshark.app/`, TShark linked at `~/.mycomind/tools/bin/tshark`.
- No Homebrew formula build, global PATH change, paid service, or external service was added.

## Verification evidence
- Security status detects Gitleaks, Trivy, Nmap and TShark and reports their versions.
- Read-only host inventory returned OS, interface, route and listening-socket data.
- Passive `https://example.com` inspection returned HTTP 200 and a valid TLS 1.3 certificate; the HTTP request was pinned to the previously resolved public IP.
- Gitleaks and Trivy scanned `docs/systems-cybersecurity` locally and returned zero findings.
- Isolated Security Browser opened `https://example.com`, extracted page text and recorded request/response events plus safe response-header/TLS metadata; the temporary test session was closed.
- Nmap completed a loopback TCP connect scan after explicitly setting its relocated data directory.
- TShark 4.6.11 version and interface enumeration succeeded. A one-second loopback capture correctly failed because macOS denied access to `/dev/bpf0`; the official ChmodBPF package is staged but not installed yet.
- No vulnerability database was downloaded and no external active scan was performed.

## Historical scan findings
The prior full-tree Gitleaks pilot reported four redacted candidates (three tracked test fixtures and one ignored local SearXNG config). The prior Trivy offline pilot reported zero secrets and two Dockerfile misconfigurations (LOW missing healthcheck in the optional malware scanner service; HIGH root user in preserved third-party Manus runtime). These historical findings still require manual triage; the current docs-only scan returned zero findings.


## Additional acquisitions — 2026-12-25

- **Grype 0.124.0 (Apache-2.0):** official upstream macOS amd64 archive downloaded; SHA-256 matched the release checksum file; binary installed at `~/.mycomind/tools/bin/grype`. Native adapter and vulnerability database remain pending; no database downloaded.
- **Nuclei 3.11.1 (MIT):** official upstream macOS amd64 archive downloaded; SHA-256 matched the release checksum file; binary installed at `~/.mycomind/tools/bin/nuclei`. Templates and a curated, rate-limited native adapter remain pending; no external scan performed.


## Host and TLS audit utilities — 2026-12-25

- **Lynis 3.1.7 (GPL-3.0-or-later):** official release tag checked out at expected commit `2e99f92`; installed under `~/.mycomind/tools/lynis`. A first local audit attempt did not finish; no full audit result is claimed.
- **testssl.sh 3.2.4 (GPL-2.0-or-later):** official release tag checked out at expected commit `97763a4`; installed under `~/.mycomind/tools/testssl.sh`. Version check completed; no extended external TLS test suite was run.
