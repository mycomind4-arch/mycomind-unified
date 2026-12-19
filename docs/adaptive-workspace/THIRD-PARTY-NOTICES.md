# Third-Party Notices and License Review

Initial repository-level review for the Adaptive Workspace Research Library. This is not legal advice. Package-level notices and bundled third-party assets must be reviewed again before any code is copied into a distributed product.

| Project | Upstream | Repository license observed | Notes |
|---|---|---|---|
| A2UI | https://github.com/google/A2UI | Apache-2.0 | Retain LICENSE and required notices; review third-party assets and renderer-specific notices. |
| Dockview | https://github.com/dockview/dockview | Mixed by package | Root LICENCE.md states dockview-core, dockview, dockview-react, dockview-vue and dockview-angular are MIT; dockview-enterprise is proprietary. Enterprise package excluded. |
| Pane | https://github.com/Fortylaunch/pane | MIT | Retain copyright and license notice in any redistribution. |
| CopilotKit | https://github.com/CopilotKit/CopilotKit | MIT at repository root | Review package-level notices and transitive dependencies before adapting selected packages. |
| OpenCreator | https://github.com/krillinai/OpenCreator | Apache-2.0 | Retain LICENSE and required notices; review bundled assets and third-party components separately. |

## Source checkouts

Each source folder retains its upstream Git remote and shallow commit history. Working trees are sparse to reduce disk use; omitted paths remain available from the upstream repository, not locally.

At import time (2026-12-06), the checked-out commits were:

- A2UI: `aaf3b14ece0688a1818bd968cf2991ed85899d8e`
- Dockview: `c25bde4f92f6c6dc14a9f6ab0b5443b916059525`
- Pane: `22caaf0cd0793fbc2dfa017410f8b0d4d5ac7579`
- CopilotKit: `bd8b22b29fddae1132198838da577115eac9cfbc`
- OpenCreator: `c3987c1c274a248f9df49d2b281648c6a0504d67`

Before using any source:
- inspect the exact package's own license file;
- retain copyright and attribution notices;
- check licenses of icons, fonts, sample media, and bundled assets;
- review dependency licenses and security advisories;
- record the exact source commit in MycoMind's third-party inventory.

No upstream source has been modified intentionally. No dependency has been installed into the production MycoMind project.
