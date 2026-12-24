# MycoMind Document Security Engine

Reusable document provenance, byte integrity and privacy-review contracts extracted selectively from MailMyPDF.

## Included
- SHA-256 hashing of exact document bytes.
- Source descriptors that reject credential and fetch-URL metadata.
- Conservative US-format regex PII candidate detection.
- Human-review decisions and a fail-closed privacy release gate.
- Renderer interface requiring a changed output hash before a redacted artifact can be released.

## Important limitations
The regex detector is a low-coverage candidate finder, not comprehensive PII detection. It misses many names, addresses, dates of birth, tax identifiers and non-US formats, and can produce false positives. Every finding requires human review. The package deliberately does not include MailMyPDF's Supabase vault, owner identity tables, retention jobs or storage adapters.

A real redaction renderer is not included. The release gate refuses redaction completion until a separately tested renderer produces new bytes and a new hash.
