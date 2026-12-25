# Systems & Cybersecurity Capability Pack

**Version:** 0.2.0
**State:** Five specialist skills installed; Gitleaks, Trivy, Nmap and Wireshark/TShark installed; Security Workbench integrated into the MycoMind API, MCP gateway and sidebar.

This is the first operational acquisition slice for the MycoMind Systems & Cybersecurity specialist. It extends the existing MycoMind agent runtime and does not create a separate agent platform.

## Installed skills
1. Systems Administration & Network Engineering
2. Defensive Security & Incident Response
3. Authorized Security Assessment
4. Local Computer, Browser & Filesystem Operations
5. Security Architecture: Cloud & Applications

Canonical copies live in `~/.mycomind/workspace/agent/skills/`; Codex-discoverable mirrors live in `~/.agents/skills/`.

## Operational capabilities now integrated
- Read-only macOS host inventory: OS, hardware, interfaces, routes and listening TCP sockets.
- Local Gitleaks and Trivy scans, with scan paths restricted to `~/Projects` and `~/.mycomind/workspace/projects`; secret output is redacted.
- Passive public-site inspection: DNS, pinned HTTP request resolution, TLS certificate details, status and security headers.
- Bounded Nmap TCP connect scan of one exact host, top 100 ports, capped rate and host timeout; no exploit scripts or brute force.
- TShark packet capture interface, limited to one selected interface and at most 15 seconds, with local PCAPNG output. The binary works and lists interfaces; actual capture currently needs the Wireshark ChmodBPF helper to grant access to macOS BPF devices.
- Dedicated visible Chromium Security Browser with a separate profile, public-only navigation, private/reserved destination blocking, page text inspection, request/response metadata, safe response headers, TLS details, screenshot, safe link following, non-sensitive field filling and navigation keys.

Grype and Nuclei are installed as local binaries but are not yet native adapters; Grype has no downloaded vulnerability database and Nuclei has no downloaded templates. Lynis and testssl.sh are installed from their official release tags; their native adapters remain pending.

The Security Browser does not use normal Chrome cookies, passwords, extensions or profile storage. Query strings are stripped from logged URLs. It does not submit forms or expose authorization headers, cookies or response bodies.

## Installed toolchain
- Gitleaks 8.30.1
- Trivy 0.77.0
- Nmap 7.993
- Wireshark/TShark 4.6.11
- Grype 0.124.0
- Nuclei 3.11.1
- Lynis 3.1.7
- testssl.sh 3.2.4

All binaries and app resources are kept under `~/.mycomind/tools/`; the global PATH and Homebrew installation were not changed. See `INSTALLED-TOOLS.json` for release provenance and verified hashes.

## Remaining gaps
- General host terminal/process control and scoped SSH are not yet native Security Workbench tools.
- TShark capture permissions remain pending installation of the official ChmodBPF helper.
- Semgrep and mitmproxy are not installed; their initial Python/Rust build path was too resource-intensive for this Intel Mac, so a prebuilt-compatible path is needed.
- No vulnerability database scan, EDR/SIEM, Zeek/Suricata, malware sandbox, forensic acquisition or cloud posture adapter is installed.
- The Security Browser is public-web only; local/private targets are handled separately by exact-host Nmap scans.

## Operating principles
Keep routine inspection read-only. Scans are bounded and scoped to the specific target. Packet capture is interface- and duration-limited. The workbench does not expose host configuration changes, production changes, destructive operations, exploit scripts or credential brute force.

See `CAPABILITY-MANIFEST.json`, `INSTALLED-TOOLS.json`, `KNOWLEDGE-SOURCES.md` and `TOOL-ACQUISITION-REGISTER.md`.
