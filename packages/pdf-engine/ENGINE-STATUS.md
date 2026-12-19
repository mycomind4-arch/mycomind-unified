# Engine status

- Origin: Mail-a-PDF packages/pdf-engine
- Local extraction: 2026-12-04
- Package: @mycomind/pdf-engine
- Version: 0.1.0
- Status: independently installable; verification passed
- Tests: 13 passed across 3 test files
- Typecheck: passed
- Build: passed
- Consumers verified: Mail-a-PDF; PerchReedsy PDF Studio (local workspace integration, browser smoke tests)
- Viewer API: includes bounded page navigation via `goToPage(pageNumber)`
- Dependency audit at install: 0 reported vulnerabilities
- First consumer: Mail-a-PDF
- Intended future consumers: QuoteCheck, Appeal Desk, and other document products

## Verification command

Run from this directory:

    npm install
    npm test
    npm run typecheck
    npm run build

## Scope caveat

This confirms the included tests and TypeScript build, not complete PDF-editor parity or production certification. Viewer integration and OCR need additional browser-level integration tests. Password/encryption workflows, true content redaction, digital signatures, PDF/A, accessibility remediation, metadata editing and compression are not implemented as complete features.

## Source and sync

The original Mail-a-PDF package remains unchanged. This folder is the independent working copy. If the original engine changes, compare and deliberately sync rather than overwriting this copy.
