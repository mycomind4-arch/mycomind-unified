# Marketplace Domain Engine

Provider-independent business logic extracted from the user's Atelier Market application.

## Included
- Catalog search, filtering, sorting and pagination
- Trusted-price order total calculation and shipping rules
- Fulfillment-to-order status derivation
- Rating aggregation
- Role authorization guard
- Inventory decrement planning with duplicate-line aggregation

## Run
Requires Node.js 18 or newer. No runtime dependencies.

    npm test

## Important boundaries
This package contains pure domain logic only. It does not provide authentication, a database, payment processing, inventory locking, shipping integrations, tax calculations, or a production API. Apply inventory plans and create orders inside one database transaction with appropriate row locks or equivalent concurrency controls. Authorization must run on a trusted server, never only in the browser.

Prices use integer minor units (for USD, cents). The order calculator deliberately reads prices and stock from trusted product records and ignores client-supplied prices.

## Source and licensing
Extracted from the user's mycomind4-arch/base44-atelier project. The source repository did not contain a LICENSE file at the time of extraction, so this package is marked private and is not cleared for public redistribution. No third-party code was added.
