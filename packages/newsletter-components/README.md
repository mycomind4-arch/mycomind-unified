# MyComind Newsletter Components

A provider-agnostic React package for newsletter creation, audience management, publishing, campaign analytics and lifecycle workflows.

## Included components

- Campaign setup form with sender, subject, audience and schedule fields.
- Newsletter template gallery and selectable template cards.
- Subscriber table with search, status filtering and controlled bulk selection.
- Segment rule builder with typed fields and operators.
- Sandboxed desktop/mobile HTML preview and email header preview.
- Campaign metrics panel with delivered-based open/click rates.
- Automation sequence and journey setup stepper.
- Public newsletter archive cards.
- Consent-aware signup form.
- CSV subscriber import preview with quoted-field parsing and row validation.
- Pre-send deliverability checklist and test-send form.
- Human campaign approval panel that blocks approval until pre-send checks pass.
- Compliance footer settings, topic preference center and subscriber profile card.
- Subject field with title fallback, commit-on-blur behavior and length validation.
- Email-size clipping estimate and warning (extracted from Ghost under MIT).
- Provider capability descriptors and a server-side adapter contract.

## Install and use

The package requires React 18.2+ and has no mandatory UI framework, router, icon library, database or sending provider.

```ts
import "@mycomind/newsletter-components/styles.css";
import {
  CampaignComposer,
  SubscriberTable,
  SegmentBuilder,
  NewsletterPreview,
  CampaignMetricsPanel
} from "@mycomind/newsletter-components";
```

The components are controlled where application data matters. They do not persist contacts, send email, schedule jobs, process webhooks or handle unsubscribe requests by themselves. Implement those actions in the host app's server layer through `NewsletterProviderAdapter`.

## Provider strategy

- Ghost: publishing, membership and public archive integration.
- listmonk: lists, subscriber segmentation, campaign delivery and metrics.
- Dittofeed: event-driven journeys and lifecycle automation.
- Plunk: transactional and product email workflows.

The provider capability map is descriptive only; adapters must verify actual account and version capabilities. Keep credentials server-side.

## Engineering

```sh
npm install
npm run typecheck
npm test
npm run build
```

No component sends network requests or collects telemetry. HTML preview uses a sandboxed iframe with a restrictive Content Security Policy. The host application remains responsible for HTML sanitization before delivery, consent records, unsubscribe compliance, sender authentication, bounce handling, suppression lists and audit history.

See `UPSTREAM-RESEARCH.md` and `UPSTREAM-NOTICES.md` for source review, license boundaries and exact attribution.

## Consumers

- MycoMind Unified owns this package at `packages/newsletter-components/`; generated projects can stage or link it through a local `file:` dependency.
- MycoMind Unified contains the canonical copy at `packages/newsletter-components` and makes it available to generated React/Vite projects through a local dependency.
- See `CONSUMERS.md` for package usage and maintenance notes.
