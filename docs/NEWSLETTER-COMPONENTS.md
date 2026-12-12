# Newsletter components

## Package

XX1 includes `@mycomind/newsletter-components` in `packages/newsletter-components/`. The same package source is maintained in the shared library at:

`~/Standalone Engines/Reusable Libraries/Newsletter Engine/`

The original MycoMind installation at `~/Standalone` remains read-only. MycoMind can consume the shared package from the reusable library; XX1 uses the checked-in package copy and exposes it to generated projects through a local `file:` dependency.

## Available UI and utilities

- CampaignComposer — campaign name, subject, preheader, sender, audience and schedule.
- NewsletterTemplateGallery / NewsletterTemplateCard — selectable layouts.
- SubscriberTable / SubscriberStatusBadge — search, status filter and controlled bulk selection.
- SegmentBuilder — typed audience conditions and operators.
- NewsletterPreview / EmailHeaderPreview — sandboxed HTML preview and header fields.
- CampaignMetricsPanel — delivery, opens, clicks, bounce and unsubscribe metrics.
- AutomationSequence / JourneyBuilderStepper — journey steps and ordering.
- NewsletterArchiveGrid — public archive issue cards.
- SignupFormPreview — email capture with explicit consent.
- CsvImportPreview / parseSubscriberCsv — CSV preview, quoted-field parsing and invalid-row reporting.
- DeliverabilityChecklist — provider-supplied pre-send checks.
- TestSendForm — test recipient capture.
- CampaignApprovalPanel — explicit human approval, blocked until pre-send checks pass.
- EmailFooterSettingsForm — organization identity, postal address and unsubscribe URL.
- UnsubscribePreferenceCenter — topic preferences and global unsubscribe action.
- SubscriberProfileCard — subscriber engagement/status details and unsubscribe action.
- EmailSubjectField — title fallback, subject validation and commit-on-blur.
- EmailSizeWarning / estimateEmailSize — estimate Gmail clipping size.
- NewsletterProviderAdapter — server-side provider boundary and capability descriptors.

## Use in generated React projects

```tsx
import "@mycomind/newsletter-components/styles.css";
import {
  CampaignComposer,
  NewsletterTemplateGallery,
  SubscriberTable,
  SegmentBuilder,
  NewsletterPreview,
  CampaignMetricsPanel
} from "@mycomind/newsletter-components";
```

The default React/Vite project template now includes the package and its stylesheet. It is available without forcing every generated app to use newsletter features.

## Provider integration plan

- Ghost: publishing, newsletters, membership and archive surfaces.
- listmonk: audience lists, segments, campaigns, subscriber status and sending.
- Dittofeed: event-triggered automation and customer journeys.
- Plunk: transactional/product email and test/broadcast flows.
- Keila/Mautic/phpList: separate-service adapters only unless a future legal review approves code reuse.

All provider calls belong in the server layer. Keep credentials out of browser code. UI components do not send email, store contacts, execute schedules, or process unsubscribe webhooks. Implement consent proof, suppression lists, one-click unsubscribe, SPF/DKIM/DMARC, bounce/complaint processing, sanitization and audit history before production sending.

## Verification

The shared package's independent suite passed: 12 tests across 2 files, TypeScript typecheck passed, and package build passed. XX1's full monorepo build and component suite must also pass after integration.
