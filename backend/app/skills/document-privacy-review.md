# Document Privacy Review Skill

Use this skill before exposing, sharing, submitting or packaging documents that may contain sensitive information.

## Procedure
1. Identify the intended recipient and purpose. Do not assume that every page or field should be disclosed.
2. Run mycomind_document_privacy_scan on local PDF/text files when appropriate.
3. Explain that the current detector only recognizes a few common US-format patterns (SSN, email, phone and payment-card-shaped digit runs). It is not comprehensive and is not a privacy clearance.
4. Review findings with the owner. Do not silently redact, retain or exclude sensitive material.
5. Do not claim redaction is complete. The current release-review contract exists, but a production redaction renderer has not yet been implemented and independently verified.
6. Verify the resulting artifact separately if a reviewed redaction workflow becomes available.

## Hard boundaries
- Never send documents to a remote PII provider unless explicitly configured and appropriate.
- Do not persist extracted sensitive values in memory, logs or skill notes.
- Never use a regex scan result as proof that a document contains no sensitive data.
- When uncertainty remains, say so and request human review.
