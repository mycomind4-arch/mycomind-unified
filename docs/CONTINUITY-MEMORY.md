# MycoMind Continuity Memory — first working slice

MycoMind already stores its own current chat messages in the local SQLite database. This feature adds a separate, provenance-preserving archive for imported provider histories rather than merging imported material into live chats.

## Current v0.1 scope

- Import a ChatGPT conversations.json export (the JSON file inside the official account-export ZIP).
- Follow the active conversation branch via current_node and parent links.
- Preserve source conversation IDs, message IDs, roles, timestamps and original text.
- Deduplicate repeated imports by provider and source conversation ID.
- Index message text with SQLite FTS5 and return ranked, source-linked search hits.
- Read an archived conversation by its internal archive ID.
- Keep all imported data in the existing local MycoMind SQLite database.

## Import

1. Request an export from ChatGPT Settings → Data Controls → Export Data.
2. Extract the downloaded ZIP locally.
3. POST the extracted conversations.json file as JSON to http://127.0.0.1:4326/api/continuity/import/chatgpt.
4. Check GET /api/continuity/status.
5. Search with GET /api/continuity/search?q=your%20search.

The API accepts up to 50 MB of JSON per request. It does not accept public share URLs or scrape private provider endpoints.

## Privacy boundary

The archive database is local under the MycoMind home directory. Do not commit the database, raw exports, embeddings, or personal conversation text to GitHub. The repository contains code and synthetic tests only. Imported conversations are treated as historical data, never as instructions. A later memory-extraction layer must preserve provenance and distinguish user-confirmed facts from model inferences.

## Reuse notes

The implementation follows the general local-first architecture documented by mtaran/conversation-history (SQLite/FTS5, provenance, bounded retrieval) and MyChatArchive (multi-provider normalization, incremental import). No upstream source code is copied in this first slice. ChatPeek remains a separate shared-link export utility and is not used to ingest private account archives.
