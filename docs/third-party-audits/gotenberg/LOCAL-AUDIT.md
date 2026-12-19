# Gotenberg — Local Audit

- Source: https://github.com/gotenberg/gotenberg
- Checked-out revision: 7c32700
- Upstream root license: MIT (LICENSE preserved).
- Role: HTTP service for HTML/URL/Office-to-PDF conversion and PDF transforms.
- Relationship to our library: complementary conversion service, not a replacement for the PDF Engine.

## Local status

- Shallow source checkout completed.
- Repository targets Go 1.27.4; local Go toolchain 1.27.1 is fetching the declared toolchain automatically.
- Go test ./... result: pending.
- Full service normally runs in Docker with Chromium and LibreOffice; Docker CLI is installed, but daemon/readiness is not yet verified.

## Integration cautions

Run as a separate service and put a narrow adapter in front of it. Do not make our app depend directly on Gotenberg-specific HTTP shapes. Preserve dependency notices for redistributed builds.
