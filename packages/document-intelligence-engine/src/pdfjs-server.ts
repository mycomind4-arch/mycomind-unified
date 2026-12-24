import { createHash } from "node:crypto";
export interface ServerPdfPageText { pageNumber: number; text: string }
export interface ServerPdfExtraction { pageCount: number; pages: ServerPdfPageText[]; text: string; sha256: string; scanned: boolean; warnings: string[] }
export interface ServerPdfExtractionOptions { maxBytes?: number; maxPages?: number; maxTextCharacters?: number }
/** Local PDF.js extraction. Documents are never sent to a provider by this function. */
export async function extractPdfTextLocal(bytes: Uint8Array, options: ServerPdfExtractionOptions = {}): Promise<ServerPdfExtraction> {
  const maxBytes = options.maxBytes ?? 50 * 1024 * 1024;
  const maxPages = options.maxPages ?? 500;
  const maxTextCharacters = options.maxTextCharacters ?? 2_000_000;
  if (!bytes.byteLength) throw new Error("PDF is empty.");
  if (bytes.byteLength > maxBytes) throw new Error("PDF exceeds the local extraction size limit.");
  if (new TextDecoder("latin1").decode(bytes.subarray(0, 5)) !== "%PDF-") throw new Error("File does not have a PDF header.");
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const loadingTask = pdfjs.getDocument({ data: Uint8Array.from(bytes), disableFontFace: true, useSystemFonts: true, stopAtErrors: true, verbosity: 0 });
  let document: Awaited<typeof loadingTask.promise> | undefined;
  try {
    document = await loadingTask.promise;
    if (document.numPages < 1 || document.numPages > maxPages) throw new Error("PDF page count exceeds the configured limit.");
    const pages: ServerPdfPageText[] = [];
    let total = 0;
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const content = await page.getTextContent();
      const text = content.items.map((item) => "str" in item && typeof item.str === "string" ? item.str : "").join(" ").replace(/\s+/g, " ").trim();
      total += text.length;
      if (total > maxTextCharacters) throw new Error("Extracted PDF text exceeds the configured character limit.");
      pages.push({ pageNumber, text });
      page.cleanup();
    }
    const text = pages.map((page) => page.text).filter(Boolean).join("\n\n");
    const scanned = text.replace(/\s/g, "").length < 10;
    return { pageCount: document.numPages, pages, text, sha256: createHash("sha256").update(bytes).digest("hex"), scanned,
      warnings: scanned ? ["No meaningful selectable text was found. OCR or visual extraction is required; no OCR was performed."] : [] };
  } finally {
    await loadingTask.destroy().catch(() => {});
  }
}
