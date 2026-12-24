# Document Packet Assembly Skill

Use the packet engine to create local, reviewable PDF packets from a response letter and user-selected enclosures.

## Procedure
1. Confirm the exact response-letter PDF and the exact enclosure files. Never infer attachment selection from a folder.
2. Use the owner's approved read-write folder. Keep original documents unchanged.
3. Call mycomind_document_assemble_packet with the letter, ordered attachment paths and a new output path.
4. Inspect the returned SHA-256, manifest, page counts and enclosure list. Re-open the packet with mycomind_document_extract and verify representative pages.
5. Present the packet for owner review. Any change to the letter or enclosures requires a newly assembled packet and a new review.

## Boundaries
The packet engine accepts PDF, PNG and JPEG enclosures. It refuses unsupported, unreadable or hash-mismatched inputs rather than silently dropping them. It does not submit, mail or share the packet, and packet assembly is not proof of legal sufficiency.
