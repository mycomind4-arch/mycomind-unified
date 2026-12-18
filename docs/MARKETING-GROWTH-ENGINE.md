# MycoMind Marketing Intelligence & Growth Engine

## Product boundary

Marketing is a native workspace inside Unified MycoMind, not a separate application. It supports a global portfolio workspace and isolated project workspaces. Marketing profile data is stored in the existing local SQLite settings table under a project-scoped key; it does not create a new service, account system, cloud dependency, or paid integration.

## First implemented slice

- Marketing workspace entry in the primary navigation.
- Overview of the planned marketing capability modules.
- Project-aware marketing brief covering product, audience, geography, offer, objective, budget, existing assets, and competitors.
- Local save/load for each project's brief and generated strategy.
- AI strategy generation through the existing OpenRouter model connection.
- Strategy prompt explicitly separates known facts, hypotheses, and external research still required; it forbids invented metrics and does not publish campaigns or spend money.
- No external publishing, ad account access, email sending, or autonomous execution in this milestone.

## API

- GET /api/marketing/profile?projectId=<id> loads a workspace profile.
- PUT /api/marketing/profile saves the brief and strategy locally.
- POST /api/marketing/strategy generates and persists a strategy using the selected connected model.

The project identifier is validated before it is used as a storage key. Brief fields are length-limited server-side.

## Next milestones

1. Market intelligence: source registry, evidence-backed competitor and customer research, search-intent discovery, and explicit source/capture timestamps.
2. SEO intelligence: keyword clusters, content gaps, technical audits, and page-level recommendations.
3. Content studio: brand voice, content briefs, article/landing-page/social/email repurposing, and reusable templates.
4. Campaign operations: campaign records, calendars, approval queue, and provider-specific publishing adapters.
5. Leads and lifecycle: local CRM primitives, lead capture, segmentation, nurture workflows, and consent-aware suppression.
6. Analytics: connect web/search/ad/email/CRM performance, reconcile attribution, and report outcomes against defined KPIs.
7. Agent orchestration: add specialist agents only after each underlying workflow has independent acceptance tests, audit trails, and approval boundaries.

## Operating rules

- Start organic-first and validate demand before recommending paid spend.
- Never present model-generated assumptions as verified market facts.
- Require user approval before publishing, contacting leads, changing live websites, or spending money.
- Store credentials outside the marketing profile and use existing provider/plugin boundaries.
- Keep modules independently testable and removable.
