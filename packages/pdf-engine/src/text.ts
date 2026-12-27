/** Extract selectable text from a single page. Page indexes are zero-based. */
export async function extractPageText(bytes: Uint8Array, pageIndex: number, options: { workerSrc: string; assetsBaseUrl?: string }): Promise<string> {
  const pdfjs = typeof window === "undefined"
    ? await import("pdfjs-dist/legacy/build/pdf.mjs")
    : await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = options.workerSrc;
  const assets = options.assetsBaseUrl ? `${options.assetsBaseUrl.replace(/\/$/, "")}/` : undefined;
  const task = pdfjs.getDocument({ data: new Uint8Array(bytes), cMapUrl: assets ? `${assets}cmaps/` : undefined, standardFontDataUrl: assets ? `${assets}standard_fonts/` : undefined, wasmUrl: assets ? `${assets}wasm/` : undefined, iccUrl: assets ? `${assets}iccs/` : undefined });
  try {
    const document = await task.promise;
    if (!Number.isInteger(pageIndex) || pageIndex < 0 || pageIndex >= document.numPages) throw new RangeError("Page index is outside this PDF.");
    const page = await document.getPage(pageIndex + 1);
    const content = await page.getTextContent();
    return content.items.map((item) => "str" in item ? item.str : "").join(" ").replace(/\s+/g, " ").trim();
  } finally {
    await task.destroy();
  }
}
