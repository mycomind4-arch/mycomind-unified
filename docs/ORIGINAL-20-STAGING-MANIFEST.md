# Original 20 — Verified Staging Manifest

**Verified:** 2026-12-26
**Repository:** `/Users/macdizzle/Projects/MyCoMind-Unified`
**Policy:** Source-only research checkouts; no dependencies installed and no services launched.

## Selected repositories staged

| Repository | Upstream | Commit | Sparse source checkout | Size | Root license screening |
|---|---|---:|---|---:|---|
| OpenHands | https://github.com/All-Hands-AI/OpenHands | `85ee922` | `src/`, `config/`, `docs/` | 23 MB | MIT |
| Stagehand | https://github.com/browserbase/stagehand | `5ef2e6f` | `packages/`, `rules/` | 103 MB | MIT |
| Docling | https://github.com/docling-project/docling | `97a0c7a` | `docling/`, `tests/`, `docs/` | 359 MB | MIT |
| Onyx | https://github.com/onyx-dot-app/onyx | `b384c53` | `backend/`, `integrations/`, `documentation/` | 180 MB | MIT outside excluded EE directory |
| Langfuse | https://github.com/langfuse/langfuse | `c2cd4f9` | `packages/`, `web/`, `worker/` | 112 MB | MIT outside excluded EE paths |
| LiteLLM | https://github.com/BerriAI/litellm | `f284742` | `litellm/` | 224 MB | MIT outside excluded enterprise directory |
| GROBID | https://github.com/grobidOrg/grobid | `2616c0f` | `grobid-core/`, `grobid-service/` | 108 MB | Apache-2.0 |
| Whisper | https://github.com/openai/whisper | `8609812` | `whisper/` | 5.8 MB | MIT |
| ComfyUI | https://github.com/comfyanonymous/ComfyUI | `3640a9f` | `comfy/`, `comfy_api/`, `comfy_execution/`, `comfy_extras/`, `docs/` | 51 MB | GPL-3.0 |

## Previously staged / already installed

| Item | Location or evidence | Status |
|---|---|---|
| n8n | `third_party/integration-candidates/n8n` | Already shallow-cloned; HEAD `9afb6e50`; 456 MB; Sustainable Use License / fair-code restrictions |
| FFmpeg | `/Users/macdizzle/homebrew/bin/ffmpeg` | Installed; version reports `N-125328-g8512161c812`; Media Studio already uses it |
| Ollama | `/usr/local/bin/ollama` | Installed; version `0.23.0`; native provider-router adapter exists |

## Existing research projects kept separate

| Project | Location | HEAD |
|---|---|---:|
| REA | `third_party/research-checkouts/rea` | `7055e9b` |
| openSkydive | `third_party/research-checkouts/openSkydive` | `aebbb8b` |
| Skydive Network | `third_party/research-checkouts/skydive-network` | `a4452f2` |

These three projects are related prior research, not members of the numbered original 20.

## Additional source reference outside the numbered 20

| Repository | Location | Commit | Size | Disposition |
|---|---|---:|---:|---|
| OpenTelemetry Collector | `third_party/original-20/opentelemetry-collector` | `b9b1982` | 17 MB | Extra infrastructure reference from the source's separate recommendations; not counted as one of the original 20 and not approved for integration. |

## Exclusions enforced in the sparse checkouts

The following separately licensed enterprise directories are excluded from the working-tree source subset:

- Onyx: `backend/ee/`
- Langfuse: `ee/`, `web/src/ee/`, `worker/src/ee/`, `packages/shared/src/server/ee/`
- LiteLLM: `litellm/enterprise/`

The Git object databases may still contain upstream metadata/objects; excluded paths are not checked out for component extraction. Do not copy or redistribute those separately licensed paths.

## Integrity notes

- All staged repositories are shallow, blob-filtered Git checkouts at the commits above.
- No upstream packages were installed into the MyCoMind workspace.
- No ComfyUI, GROBID, Onyx, Langfuse, LiteLLM, OpenHands, Stagehand, Whisper or Docling service was launched.
- No model weights were downloaded.
- Source directories are excluded from the Unified Git commit; only this manifest, the integration plan and staging ignore rule are intended to be tracked.
- Before extraction, re-check exact per-file licenses, nested notices, dependency licenses, model/data provenance and current upstream terms.
