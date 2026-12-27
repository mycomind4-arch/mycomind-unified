# REA and Skydive source staging

Staged locally on 2026-12-26 for evaluation and later integration. These are research checkouts, not installed or wired into MyCoMind.

## Source checkouts

| Project | Local path | Upstream | Pinned checkout | License | Treatment |
|---|---|---|---|---|---|
| REA — Reverse Engineer Anything | `third_party/research-checkouts/rea` | https://github.com/morluto/rea | `7055e9ba3ca57471f6218c3b239921e98d5a3a2b` | MIT | Research checkout; submodules intentionally not initialized |
| openSkydive | `third_party/research-checkouts/openSkydive` | https://github.com/ThinkFlowLab/openSkydive | `aebbb8bfa3df700e635a6a9fbc0bc65882646840` | Apache-2.0 | Research checkout; desktop-agent/MCP implementation to evaluate |
| Skydive network analyzer | `third_party/research-checkouts/skydive-network` | https://github.com/skydive-project/skydive | `a4452f21475423ba507db191901357fec8ac98fe` | Apache-2.0 | Research checkout; legacy infrastructure candidate, compatibility audit required |

All three checkouts use shallow clones. Their Git remotes and exact commits are preserved locally. The source trees are intentionally excluded from the parent repository because they total hundreds of megabytes and remain upstream-owned projects. This manifest is the tracked provenance record.

## OpenAI Skydive

OpenAI Skydive is a closed ChatGPT desktop product, not a public source repository. No OpenAI Skydive source code was downloaded or copied. Product/architecture reference: https://openai.com/index/meet-skydive/

Use openSkydive as the inspectable open-source desktop-control implementation to evaluate against the OpenAI product. Do not describe openSkydive as OpenAI's code or as affiliated with OpenAI.

## Initial compatibility and maturity findings

- This development Mac is `x86_64` running macOS `13.7.8`.
- openSkydive's published macOS installer targets Apple silicon and macOS 14 or later. Its build notes describe a limited universal Intel build; that path must be evaluated separately and must not be assumed to provide the same bundled agent/screen-stream capabilities.
- REA requires a supported Node.js version; the checked-out package declares Node `^22.23.4 || ^24.22.1 || >=26.12.1`. REA also declares five submodules (Binwalk, Ghidra NativeAOT, JADX headless MCP, Unblob and Wakaru). They remain uninitialized pending a dependency and license review. Native analysis providers such as Hopper, Ghidra or IDA are separate prerequisites; no toolchains were installed.
- Network Skydive is a Go-based distributed topology and flow analyzer with agents, a central analyzer, a graph model, REST API and Gremlin queries. The checked-out source is from July 2024; the latest tagged release visible during staging is v0.28.0 (2021). Treat it as a legacy candidate until Go/Elasticsearch compatibility, security posture, active maintenance and macOS/Linux deployment requirements are audited.
- No package dependencies were installed, no imported code was executed, no desktop permissions were granted, no network capture was started and no infrastructure was deployed.

## Integration direction

1. Audit REA's MCP contracts, setup behavior, tool permissions, supported targets and evidence format. Prefer an isolated MyCoMind adapter over running REA's setup against user-wide agent configuration.
2. Audit openSkydive's desktop capture, accessibility, input drivers, MCP interface, voice pipeline, safety controls and Intel Mac limitations. Reuse only behind MycoCommander's permission and approval boundary.
3. Audit network Skydive's probes, flow capture, API, graph history, dependencies and deployment model. Keep passive/read-only collection as the default; packet capture and privileged probes require explicit opt-in.
4. Produce a compatibility matrix, dependency/license inventory, threat model, resource estimates and integration tests before installing toolchains or connecting these engines to production.
5. Preserve upstream license and attribution files if any source is copied or redistributed. Review transitive dependencies and embedded assets separately; repository-level license labels are not a substitute for package-level review.

## Staging status

- [x] Shallow source checkout for REA
- [x] Shallow source checkout for openSkydive
- [x] Shallow source checkout for network Skydive
- [x] Exact commit and repository provenance recorded
- [x] OpenAI Skydive product reference recorded; no source claimed
- [ ] REA submodules reviewed and initialized if needed
- [ ] Toolchain and dependency audit
- [ ] MyCoMind adapters and integration tests
- [ ] Runtime installation or deployment (requires separate approval)
