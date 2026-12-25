# Systems & Cybersecurity Capability Pack

**Version:** 0.1.0
**State:** Five skills installed; Gitleaks and Trivy acquired locally; native tool integration still pending.
**Created:** 2026-12-24

This is the first acquisition slice for the MycoMind Systems & Cybersecurity specialist. It extends the existing MycoMind skill retrieval and MCP gateway; it does not create another agent runtime.

## Installed skills
1. Systems Administration & Network Engineering
2. Defensive Security & Incident Response
3. Authorized Security Assessment
4. Local Computer, Browser & Filesystem Operations
5. Security Architecture: Cloud & Applications

Canonical copies live in `~/.mycomind/workspace/agent/skills/`; Codex-discoverable mirrors live in `~/.agents/skills/`. The MycoMind skill directory is the runtime source of truth.

## What is already available
- Native approved-root filesystem tools: list roots/directories, read/search, create/edit, copy/move within granted roots.
- Native controlled-browser tools: navigate, inspect, follow links, fill fields, safe key navigation, back and screenshot.
- Existing agent workspace and skill retrieval; the skills are loaded by task relevance, not all injected into every prompt.

## Known operational gaps
- No dedicated native host-terminal/process tool in the MCP gateway.
- No native SSH client or network configuration tool.
- Browser private-LAN access is blocked by design.
- Browser form submission and consequential actions are blocked.
- No network scanner, packet capture, EDR/SIEM, malware sandbox or forensic acquisition adapter has been certified.
- The skills are knowledge/procedure packages, not proof that listed third-party tools are installed.

## Acquisition rules
Reuse existing MycoMind tools first. For each external tool, inspect its current source, exact license, dependencies, install scripts, runtime requirements, sandbox/network needs, maintenance, tests and security posture. Keep tools as separately managed processes where their licenses require it. Do not run active scans without a specific owner-approved scope. Never weaken approval, filesystem, sandbox or verifier controls.

See `CAPABILITY-MANIFEST.json`, `KNOWLEDGE-SOURCES.md` and `TOOL-ACQUISITION-REGISTER.md`.

Initial scan evidence and binary provenance are recorded in `INSTALLED-TOOLS.json` and `TOOL-ACQUISITION-REGISTER.md`.
