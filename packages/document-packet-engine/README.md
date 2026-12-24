# MycoMind Document Packet Engine

Storage-agnostic PDF packet assembly extracted from MailMyPDF.

## Included
- Plain-text letter PDF generation.
- PDF/image attachment assembly with injected byte reader.
- SHA-256 verification against the expected source bytes.
- Page counts, page footers, enclosure labels and packet manifests.
- Excluded-page selection and exhibit-index helpers.
- Strict PDF validation helper for bounded mail-ready source PDFs.

## Boundaries
The engine does not access storage, accounts, databases, billing or mailing providers. Consumers must supply already-authorized bytes and persist outputs through their own permissioned storage. The packet builder accepts PDF, PNG and JPEG attachments; it does not silently discard unsupported or unreadable files. It does not provide true redaction.
