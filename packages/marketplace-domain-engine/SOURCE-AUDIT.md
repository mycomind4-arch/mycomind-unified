# Atelier Market source audit

Repository: mycomind4-arch/base44-atelier
Default branch: main
Audit method: shallow clone, source inspection, production build, npm audit.

## Verification
- Production build: PASS (TypeScript project build and Vite production bundle).
- Extracted Marketplace Domain Engine: 16/16 tests PASS.
- Runtime dependencies in extracted engine: none.
- Source working tree: clean after build-generated TypeScript cache was restored.

## Application boundaries
- The shipped app uses browser localStorage as its persistent database.
- The Supabase/PostgreSQL migration exists but is not applied or connected.
- OTP is displayed in the demo UI; no email delivery provider is connected.
- Checkout is explicitly simulated; no real payment is collected.
- Seller onboarding and role logic in the demo must not be treated as production identity/security controls.

## Security findings before any hosted launch
1. The migration grants public SELECT on profiles while the profiles table contains email and default_address. The public-read profiles policy exposes more than a public profile directory should. Split public profile fields from private account data or restrict SELECT to the owner and authorized roles.
2. place_order() converts JSON quantity to integer but does not explicitly reject zero or negative quantities. Validate that the input is an array, each product ID is valid, and every quantity is a positive bounded integer before computing totals or decrementing stock.
3. place_order() records simulated_paid; it is not a payment integration. Do not treat an order as paid until a trusted payment provider confirms it.
4. The migration and RLS policies have not been run against a live Supabase project. Apply only in a disposable test project first, then test each role and unauthorized path.
5. Dependency audit reported 4 advisories: 2 moderate and 2 high, affecting the installed Vite/esbuild and React Router dependency tree. Available npm fixes require major-version upgrades (Vite 8 and React Router 7), so upgrade and regression-test deliberately rather than applying a forced automatic fix.

## Reuse decision
The extracted package contains pure business logic only. It does not import Base44, Supabase, React, or the Atelier localStorage driver. Keep the package private until source ownership/licensing is confirmed; the original repository did not include a LICENSE file.
