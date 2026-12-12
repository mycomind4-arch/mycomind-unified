# Newsletter upstream research and extraction record

Research checked 2026-12-11. This package is a MyComind-authored, provider-agnostic component layer. It does not copy source files from AGPL projects.

## Upstream projects reviewed

| Project | Repository | License / handling | Useful capability patterns |
|---|---|---|---|
| Ghost | https://github.com/TryGhost/Ghost | MIT; source may be reused with notices; no Ghost source files copied into this initial package | Editorial publishing, newsletter archive, membership-aware publishing |
| listmonk | https://github.com/knadh/listmonk | AGPL-3.0; no code copied; use API integration boundary or deploy as a separate service | Audience/list management, segments, campaign operations, delivery metrics |
| Keila | https://github.com/pentacent/keila | AGPL-3.0; no code copied | Newsletter editor, opt-in forms, contact and campaign workflow |
| Mautic | https://github.com/mautic/mautic | GPL-3.0; no code copied | Campaign automation, contact segmentation, lifecycle journeys |
| Plunk | https://github.com/useplunk/plunk | AGPL-3.0; no code copied | Transactional email, broadcasts, test-send patterns |
| Dittofeed | https://github.com/dittofeed/dittofeed | MIT core reported by upstream; inspect subdirectory/package licenses before copying any source | Event-triggered journeys, audience events and automation |
| phpList | https://github.com/phpList/phplist3 | AGPL-3.0; no code copied | Subscriber import, suppression and bounce-management concepts |
| BillionMail | https://github.com/Billionmail/BillionMail | AGPL-3.0; no code copied | Self-hosted mail infrastructure; not a UI component source |

## Extraction boundary

This first release translates the cross-project workflows into original React components and a typed provider contract. No upstream component source has been copied, so no upstream source notices are required for these authored files. If later work copies MIT/Apache/BSD code, preserve exact upstream commit, file path, copyright and license. AGPL/GPL code must remain a separately deployed integration or receive a separate legal review before any copying or derivative work.

## Follow-up audit

- Inspect current Ghost admin UI and Dittofeed package-level licenses before considering any direct MIT source extraction.
- Build concrete server adapters only after provider versions, authentication model, API endpoints and webhook contracts are verified.
- Add deliverability and compliance backends separately: SPF/DKIM/DMARC checks, bounce/complaint events, one-click unsubscribe, suppression lists and consent history must not be simulated by UI state.
- Do not use Notifuse v40+ code without reviewing its Business Source License terms.
