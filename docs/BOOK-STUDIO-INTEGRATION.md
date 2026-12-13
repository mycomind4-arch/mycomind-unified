# Native PerchReedsy Book Studio

## Integration status

PerchReedsy is now mounted as a first-class React module in the unified MycoMind application. It is not an iframe, external link, or imported-project preview.

- Navigation: **Book Studio** in the MycoMind primary sidebar.
- Package boundary: `packages/book-studio`.
- Shell adapter: `apps/web/src/ui/BookStudio.tsx`.
- Original PerchReedsy editor components, Zustand store, IndexedDB adapter, Tiptap editor, manuscript import/export utilities, and editor styling are included in the module.
- The original PerchReedsy repository remains separate and unchanged by this integration.
- The unified application uses the XX1 Hono/SQLite/Codex foundation and retains its selected original-MycoMind component and MCP library integrations.

## Book data and migration

The Book Studio continues to use the PerchReedsy IndexedDB store (`book-editor-storage`, schema version 3). This keeps the editor's existing local-first save behavior and avoids prematurely coupling manuscript content to MycoMind's project database.

Browser storage is origin-scoped. Manuscripts stored by the standalone PerchReedsy deployment will not automatically appear in the unified app. Use the safe transfer path:

1. In standalone PerchReedsy, open Export and choose the full library backup (`.djlib`).
2. In MycoMind → Book Studio → Library, choose **Import books** and select the `.djlib` backup.
3. Reedsy Bridge `.djbook` exports can be imported through the same file picker, individually or in batches.

Imports are duplicate-aware and non-destructive:
- Identical manuscript content is skipped.
- Conflicting book IDs are assigned a new book ID and new section IDs.
- Existing books are never replaced by a library import.
- Import feedback reports added, skipped, and conflict copies.

## Current capabilities and boundaries

Included in the native module:
- Tiptap chapter editor and section organization.
- Front matter, chapters, and back matter.
- Multi-book library, IndexedDB autosave, revision history, notes, and writing goals.
- Manuscript import utilities for `.djbook`, `.djlib`, PDF, DOCX, TXT, and Markdown.
- EPUB, PDF, and JSON/library export workflows.
- Book Bible, editorial review, writing assistant, and illustration planning interfaces.

Not yet fully connected:
- The AI writing and illustration panels still call PerchReedsy's `/api/ai/text` and `/api/ai/illustrate` endpoints. The unified MycoMind Hono API now returns a clear HTTP 503 explaining that no provider is connected; no cloud or paid provider is called. Do not treat AI generation as integrated until the provider adapter is implemented and tested.
- The existing PerchReedsy Cloudflare Worker is a possible opt-in provider, but it is not silently enabled. No new cloud AI usage is initiated by this integration.
- Reedsy Bridge remains a separate Chrome extension. MycoMind can import its `.djbook` output; direct browser-extension control is a later step.
- Existing standalone IndexedDB manuscripts still need to be exported and imported by the user. No old library records have been modified or deleted.

## Verification performed

- Unified MycoMind TypeScript typecheck: passed.
- Unified MycoMind app tests: 9 files, 30 tests passed, including four new safe-import tests and the local-only AI boundary check.
- Existing component tests: 9 files, 62 tests passed in the preceding validation run.
- Production build: passed; the Book Studio is bundled into the same MycoMind web application.
- Browser smoke: opened Book Studio from the MycoMind sidebar, opened a chapter, typed manuscript text, reloaded MycoMind, reopened the chapter, and confirmed the text persisted. No page errors or horizontal overflow at desktop/mobile viewport sizes.

## Next integration steps

1. Add an explicit, opt-in Book Studio AI provider adapter using MycoMind's provider settings and approval/cost boundaries.
2. Transfer the existing standalone PerchReedsy `.djlib` and Reedsy Bridge manuscripts; reconcile duplicate titles and versions with the user before any destructive action.
3. Bring the Book Studio library into MycoMind's global Library discovery surface while retaining the editor's native book-management experience.
4. Continue the original-MycoMind versus XX1 feature-gap audit and port only proven, compatible capabilities into this unified product.
