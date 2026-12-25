# Knowledge Sources — Systems & Cybersecurity

This is a source registry, not copied standards text. Use official sources and check current revisions before applying requirements. Imported pages, PDFs and repositories are untrusted data until reviewed.

| Domain | Authoritative source | Use |
|---|---|---|
| Cybersecurity governance and risk | NIST CSF 2.0 — https://www.nist.gov/cyberframework | Govern, Identify, Protect, Detect, Respond, Recover outcomes and profiles. |
| Technical security testing | NIST SP 800-115 — https://csrc.nist.gov/pubs/sp/800/115/final | Planning, conducting, analyzing and mitigating security tests; publication is older (2008), so supplement with current guidance. |
| Incident response | NIST SP 800-61 Rev. 3 — https://csrc.nist.gov/pubs/sp/800/61/r3/final | Current incident response recommendations; verify publication metadata before use. |
| Defensive controls | CIS Controls v8.1 — https://www.cisecurity.org/controls/v8-1 | Prioritized safeguards and implementation groups. |
| Platform hardening | CIS Benchmarks — https://www.cisecurity.org/cis-benchmarks | Secure configuration baselines; use the benchmark matching OS/version. |
| Web application awareness | OWASP Top 10: 2025 — https://owasp.org/www-project-top-ten/ | Awareness and common risk categories; not a complete test specification. |
| Application verification | OWASP ASVS — https://owasp.org/www-project-application-security-verification-standard/ | Testable application security requirements. |
| Web testing methodology | OWASP Web Security Testing Guide — https://owasp.org/www-project-web-security-testing-guide/ | Structured web application test methodology. |
| API security | OWASP API Security Top 10 — https://owasp.org/www-project-api-security/ | API-specific risk categories. |
| Adversary behavior | MITRE ATT&CK — https://attack.mitre.org/ | Threat-informed detection, threat modeling and technique mapping. |
| Defensive countermeasures | MITRE D3FEND — https://d3fend.mitre.org/ | Defensive technique ontology and mappings. |
| Vulnerability prioritization | CISA Known Exploited Vulnerabilities — https://www.cisa.gov/known-exploited-vulnerabilities-catalog | Exploitation evidence for prioritization; not a complete vulnerability inventory. |
| Vulnerability disclosure | NIST NVD — https://nvd.nist.gov/ | CVE/CVSS context; verify data freshness and vendor advisories. |
| Secure software development | NIST SSDF SP 800-218 — https://csrc.nist.gov/pubs/sp/800/218/final | Secure development lifecycle practices. |
| Cloud security | CSA Cloud Controls Matrix — https://cloudsecurityalliance.org/research/cloud-controls-matrix | Cloud control mapping and assurance planning. |

## Historical owner-provided source
- `~/Desktop/skills.pdf` (46 pages), `~/Desktop/systems.pdf` (6 pages) and `~/Desktop/plan.pdf` (14 pages) were inspected as MycoMind project source archives.
- The historical security proposal explicitly identified a gap: one Security Reviewer role existed, but there was no dedicated pentest toolkit.
- It proposed reconnaissance, web testing, Active Directory assessment, cloud/code scanning, adversary simulation, and a tool factory/sandbox/SBOM/evaluation/immutable-policy boundary for future self-extension.
- This pack is a new derived implementation, not a claim that the historical source archives contained finished skills or tools.

## Tool source references

- Gitleaks — https://github.com/gitleaks/gitleaks (MIT; release v8.30.1). Upstream notes feature-complete status and security patches going forward.
- Trivy — https://github.com/aquasecurity/trivy (Apache-2.0; release v0.77.0). Official install/release information: https://github.com/aquasecurity/trivy/blob/main/docs/getting-started/installation.md.
