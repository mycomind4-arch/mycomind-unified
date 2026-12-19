export type OcrOptions = { workerSrc: string; assetsBaseUrl?: string; language?: string; scale?: number; workerPath?: string; corePath?: string; langPath?: string };

/** Rasterize one PDF page and recognize its text locally with Tesseract.js. */
export async function ocrPageText(bytes: Uint8Array, pageIndex: number, options: OcrOptions): Promise<string> {
  if (typeof document === "undefined") throw new Error("OCR requires a browser canvas.");
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = options.workerSrc;
  const assets = options.assetsBaseUrl ? `${options.assetsBaseUrl.replace(/\/$/, "")}/` : undefined;
  const task = pdfjs.getDocument({ data: new Uint8Array(bytes), cMapUrl: assets ? `${assets}cmaps/` : undefined, standardFontDataUrl: assets ? `${assets}standard_fonts/` : undefined, wasmUrl: assets ? `${assets}wasm/` : undefined, iccUrl: assets ? `${assets}iccs/` : undefined });
  let worker: { recognize: (image: HTMLCanvasElement) => Promise<{ data: { text: string } }>; terminate: () => Promise<unknown> } | undefined;
  try {
    const pdf = await task.promise;
    if (!Number.isInteger(pageIndex) || pageIndex < 0 || pageIndex >= pdf.numPages) throw new RangeError("Page index is outside this PDF.");
    const page = await pdf.getPage(pageIndex + 1);
    const viewport = page.getViewport({ scale: options.scale ?? 2 });
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not prepare the page image for OCR.");
    await page.render({ canvas, viewport }).promise;
    const tesseract = await import("tesseract.js");
    worker = await tesseract.createWorker(options.language ?? "eng", undefined, { workerPath: options.workerPath, corePath: options.corePath, langPath: options.langPath });
    const result = await worker.recognize(canvas);
    return result.data.text.trim();
  } finally {
    if (worker) await worker.terminate();
    await task.destroy();
  }
}
