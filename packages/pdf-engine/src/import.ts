import { PDFDocument } from "pdf-lib";
import { computePdfNativeDocumentContentSha256 } from "./document-operations.js";
import {
  MCDF_FORMAT,
  MCDF_SCHEMA_VERSION,
  type PdfNativeDocument,
  type PdfPageElement,
  type PdfStructureNode,
} from "./document-model.js";
import { exportMcdfArchive, type McdfArchiveAssetInput } from "./mcdf-container.js";

export interface PdfImportProgress {
  stage: "loading" | "extracting" | "ocr" | "finalizing";
  page?: number;
  totalPages?: number;
  ocrProgress?: number;
  detail?: string;
}

export interface PdfImportTextItem {
  str: string;
  transform: number[];
  width: number;
  height: number;
  hasEOL?: boolean;
  fontName?: string;
}

export interface PdfImportImage {
  dataUrl: string;
  width: number;
  height: number;
  assetId: string;
}

export interface PdfImportPage {
  pageNumber: number;
  widthPt: number;
  heightPt: number;
  originX: number;
  originY: number;
  rotation: 0 | 90 | 180 | 270;
  textItems: PdfImportTextItem[];
  images: PdfImportImage[];
  ocrText?: string;
}

export interface PdfImportToMcdfOptions {
  workerSrc: string;
  assetsBaseUrl?: string;
  language?: string;
  maxBytes?: number;
  maxPages?: number;
  maxImagePixels?: number;
  onProgress?: (progress: PdfImportProgress) => void;
}

export interface PdfImportToMcdfResult {
  document: PdfNativeDocument;
  archiveBytes: Uint8Array;
  assets: McdfArchiveAssetInput[];
  pages: PdfImportPage[];
  pageCount: number;
  sha256: string;
  extractionMethod: PdfNativeDocument["source"]["extractionMethod"];
  ocrPageCount: number;
  embeddedImageCount: number;
  metadata: { title?: string; author?: string; subject?: string; keywords?: string[] };
  warnings: string[];
}

interface PdfImageObject {
  width?: number;
  height?: number;
  kind?: number;
  data?: Uint8Array;
  bitmap?: ImageBitmap;
}

interface OcrWorker {
  recognize: (image: HTMLCanvasElement) => Promise<{ data: { text: string } }>;
  terminate: () => Promise<unknown>;
}

function randomId(prefix: string): string {
  return prefix + "-" + (globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36));
}

async function sha256(bytes: Uint8Array): Promise<string> {
  if (!globalThis.crypto?.subtle) throw new Error("PDF import requires Web Crypto SHA-256 support.");
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer);
  return Array.from(new Uint8Array(digest), (value) => value.toString(16).padStart(2, "0")).join("");
}

function imageObjectToDataUrl(image: PdfImageObject, maxImagePixels: number): string | null {
  const width = Math.floor(image.width ?? 0);
  const height = Math.floor(image.height ?? 0);
  if (!width || !height || width * height > maxImagePixels || typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  try {
    const context = canvas.getContext("2d");
    if (!context) return null;
    if (image.bitmap) {
      context.drawImage(image.bitmap, 0, 0, width, height);
    } else if (image.data) {
      const output = context.createImageData(width, height);
      if (image.kind === 3 && image.data.length >= width * height * 4) {
        output.data.set(image.data.subarray(0, width * height * 4));
      } else if (image.kind === 2 && image.data.length >= width * height * 3) {
        for (let source = 0, target = 0; target < output.data.length; source += 3, target += 4) {
          output.data[target] = image.data[source];
          output.data[target + 1] = image.data[source + 1];
          output.data[target + 2] = image.data[source + 2];
          output.data[target + 3] = 255;
        }
      } else if (image.kind === 1 && image.data.length >= Math.ceil(width * height / 8)) {
        for (let pixel = 0; pixel < width * height; pixel += 1) {
          const value = (image.data[Math.floor(pixel / 8)] >> (7 - (pixel % 8))) & 1 ? 255 : 0;
          const target = pixel * 4;
          output.data[target] = value;
          output.data[target + 1] = value;
          output.data[target + 2] = value;
          output.data[target + 3] = 255;
        }
      } else {
        return null;
      }
      context.putImageData(output, 0, 0);
    } else {
      return null;
    }
    return canvas.toDataURL("image/png");
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

async function extractPageImages(
  page: {
    getOperatorList: () => Promise<{ fnArray: number[]; argsArray: unknown[][] }>;
    objs: { get: (id: string, callback: (value: PdfImageObject | null) => void, errorCallback?: (error: Error) => void) => null };
  },
  pdfjs: { OPS: { paintImageXObject: number; paintImageXObjectRepeat: number } },
  maxImagePixels: number,
): Promise<Array<{ dataUrl: string; width: number; height: number }>> {
  const operators = await page.getOperatorList();
  const imageIds = new Set<string>();
  operators.fnArray.forEach((operation, index) => {
    if (operation !== pdfjs.OPS.paintImageXObject && operation !== pdfjs.OPS.paintImageXObjectRepeat) return;
    const id = operators.argsArray[index]?.[0];
    if (typeof id === "string") imageIds.add(id);
  });
  const images: Array<{ dataUrl: string; width: number; height: number }> = [];
  for (const imageId of imageIds) {
    const image = await new Promise<PdfImageObject | null>((resolve) => {
      page.objs.get(imageId, resolve, () => resolve(null));
    });
    if (!image) continue;
    const dataUrl = imageObjectToDataUrl(image, maxImagePixels);
    if (dataUrl) images.push({ dataUrl, width: Math.floor(image.width ?? 0), height: Math.floor(image.height ?? 0) });
  }
  return images;
}

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const match = dataUrl.match(/^data:([^;,]+);base64,([a-z0-9+/=]+)$/i);
  if (!match) throw new Error("Extracted PDF image has an unsupported data URL.");
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

function positiveSize(value: number, fallback = 1): number {
  return Number.isFinite(value) && Math.abs(value) > 0.01 ? Math.abs(value) : fallback;
}

/**
 * Parse a PDF into the canonical MCDF model and a self-contained .mcdf archive.
 * The original PDF bytes are retained unchanged as the immutable source asset.
 * Image placement transforms and unsupported vector/operator semantics are not yet
 * fully reconstructed; extracted images are retained as assets with page provenance.
 */
export async function importPdfToMcdf(
  input: Uint8Array | ArrayBuffer,
  originalFileName: string,
  options: PdfImportToMcdfOptions,
): Promise<PdfImportToMcdfResult> {
  const bytes = input instanceof Uint8Array ? new Uint8Array(input) : new Uint8Array(input.slice(0));
  const maxBytes = options.maxBytes ?? 100 * 1024 * 1024;
  const maxPages = options.maxPages ?? 10_000;
  const maxImagePixels = options.maxImagePixels ?? 12_000_000;
  const report = options.onProgress ?? (() => undefined);
  if (!options.workerSrc) throw new Error("A PDF.js worker URL is required.");
  if (!bytes.byteLength || bytes.byteLength > maxBytes) throw new Error("PDF is empty or exceeds the configured import size limit.");
  if (new TextDecoder().decode(bytes.subarray(0, 5)) !== "%PDF-") throw new Error("The file does not have a valid PDF signature.");

  report({ stage: "loading", detail: "Opening PDF" });
  const sourceHash = await sha256(bytes);
  // PDF.js's modern build expects newer Node Promise APIs; use its supported
  // legacy build for Node/server imports while keeping the modern browser build.
  const pdfjs = typeof window === "undefined"
    ? await import("pdfjs-dist/legacy/build/pdf.mjs")
    : await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = options.workerSrc;
  const assetsBaseUrl = options.assetsBaseUrl ? options.assetsBaseUrl.replace(/\/$/, "") + "/" : undefined;
  // PDF.js may transfer/detach the input buffer to its worker. Keep the immutable
  // original byte array separate because it is packaged into the MCDF archive later.
  const parseBytes = new Uint8Array(bytes);
  const loadingTask = pdfjs.getDocument({
    data: parseBytes,
    useWorkerFetch: false,
    stopAtErrors: true,
    cMapUrl: assetsBaseUrl ? assetsBaseUrl + "cmaps/" : undefined,
    standardFontDataUrl: assetsBaseUrl ? assetsBaseUrl + "standard_fonts/" : undefined,
    wasmUrl: assetsBaseUrl ? assetsBaseUrl + "wasm/" : undefined,
    iccUrl: assetsBaseUrl ? assetsBaseUrl + "iccs/" : undefined,
  });
  let ocrWorker: OcrWorker | undefined;
  const pages: PdfImportPage[] = [];
  const assetPayloads: McdfArchiveAssetInput[] = [{ assetId: "source-pdf", bytes }];
  const assetRefs: PdfNativeDocument["assets"] = [{
    id: "source-pdf",
    sha256: sourceHash,
    mimeType: "application/pdf",
    byteLength: bytes.byteLength,
    storageKey: "assets/" + sourceHash,
    role: "source-pdf",
  }];
  const imageAssetIds = new Map<string, string>();
  let ocrPageCount = 0;
  let embeddedImageCount = 0;
  let pdfMetadata: { info?: Record<string, unknown> } = {};
  let pageCount = 0;
  const warnings: string[] = [];

  try {
    const pdf = await loadingTask.promise;
    pageCount = pdf.numPages;
    if (!pageCount || pageCount > maxPages) throw new Error("PDF page count is empty or exceeds the configured import limit.");
    pdfMetadata = await pdf.getMetadata().catch(() => ({})) as { info?: Record<string, unknown> };

    for (let pageIndex = 0; pageIndex < pageCount; pageIndex += 1) {
      const pageNumber = pageIndex + 1;
      report({ stage: "extracting", page: pageNumber, totalPages: pageCount, detail: "Extracting text and embedded images" });
      const page = await pdf.getPage(pageNumber);
      try {
        const content = await page.getTextContent();
        const textItems: PdfImportTextItem[] = content.items.flatMap((item) => {
          if (!("str" in item) || !item.str.trim()) return [];
          return [{
            str: item.str,
            transform: [...item.transform],
            width: item.width,
            height: item.height,
            hasEOL: item.hasEOL,
            fontName: item.fontName,
          }];
        });
        const viewport = page.getViewport({ scale: 1 });
        const view = page.view;
        const originX = Number.isFinite(view[0]) ? view[0] : 0;
        const originY = Number.isFinite(view[1]) ? view[1] : 0;
        const widthPt = positiveSize(view[2] - originX, viewport.width);
        const heightPt = positiveSize(view[3] - originY, viewport.height);
        const rotation = [0, 90, 180, 270].includes(page.rotate) ? page.rotate as 0 | 90 | 180 | 270 : 0;
        // PDF.js page object callbacks for image operators are browser-rendering
        // resources. In Node there is no canvas/DOM consumer, and awaiting these
        // callbacks can remain unresolved for deferred image objects on real PDFs.
        // Keep server-side import deterministic; browser import owns image extraction.
        const extractedImages = typeof document === "undefined" ? [] : await extractPageImages(
          page as unknown as Parameters<typeof extractPageImages>[0],
          pdfjs as unknown as { OPS: { paintImageXObject: number; paintImageXObjectRepeat: number } },
          maxImagePixels,
        ).catch(() => []);
        const pageImages: PdfImportImage[] = [];
        for (const image of extractedImages) {
          const imageBytes = dataUrlToBytes(image.dataUrl);
          const imageHash = await sha256(imageBytes);
          let assetId = imageAssetIds.get(imageHash);
          if (!assetId) {
            assetId = "image-" + imageHash.slice(0, 24);
            imageAssetIds.set(imageHash, assetId);
            assetRefs.push({
              id: assetId,
              sha256: imageHash,
              mimeType: "image/png",
              byteLength: imageBytes.byteLength,
              storageKey: "assets/" + imageHash,
              role: "image",
            });
            assetPayloads.push({ assetId, bytes: imageBytes });
          }
          pageImages.push({ dataUrl: image.dataUrl, width: image.width, height: image.height, assetId });
          embeddedImageCount += 1;
        }

        let ocrText: string | undefined;
        const selectableText = textItems.map((item) => item.str).join(" ").trim();
        if (typeof document !== "undefined" && selectableText.length < 40 && pageImages.length > 0) {
          try {
            if (!ocrWorker) {
              report({ stage: "ocr", page: pageNumber, totalPages: pageCount, ocrProgress: 0, detail: "Preparing local OCR language model" });
              const tesseract = await import("tesseract.js");
              ocrWorker = await tesseract.createWorker(options.language ?? "eng", undefined, {
                logger: (message) => {
                  const status = message.status.toLowerCase();
                  report({
                    stage: "ocr",
                    page: pageNumber,
                    totalPages: pageCount,
                    ocrProgress: Number.isFinite(message.progress) ? Math.round(message.progress * 100) : undefined,
                    detail: status.includes("recognizing") ? "Recognizing scanned text" : "Preparing OCR",
                  });
                },
              });
            }
            const scale = 2;
            const ocrViewport = page.getViewport({ scale });
            const canvas = document.createElement("canvas");
            canvas.width = Math.ceil(ocrViewport.width);
            canvas.height = Math.ceil(ocrViewport.height);
            try {
              const context = canvas.getContext("2d");
              if (!context) throw new Error("Could not prepare the page image for OCR.");
              await page.render({ canvas, viewport: ocrViewport }).promise;
              const recognized = await ocrWorker.recognize(canvas);
              ocrText = recognized.data.text.trim() || undefined;
              if (ocrText) ocrPageCount += 1;
            } finally {
              canvas.width = 0;
              canvas.height = 0;
            }
          } catch (error) {
            if (!selectableText) throw new Error("Could not run OCR on scanned PDF page " + pageNumber + ": " + (error instanceof Error ? error.message : "unknown error"));
          }
        }
        pages.push({ pageNumber, widthPt, heightPt, originX, originY, rotation, textItems, images: pageImages, ocrText });
      } finally {
        page.cleanup();
      }
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown PDF parsing error";
    if (/password|encrypted/i.test(message)) throw new Error("This PDF is password-protected. Remove its password before importing.");
    throw new Error("Could not read this PDF: " + message);
  } finally {
    if (ocrWorker) await ocrWorker.terminate().catch(() => undefined);
    await loadingTask.destroy();
  }

  // PDF.js provides text/layout extraction; pdf-lib provides a stable AcroForm
  // inspection API. Preserve fields as first-class MCDF elements with source page
  // and widget coordinates so edits can be written back to the copied PDF.
  const formElementsByPage = new Map<number, PdfPageElement[]>();
  try {
    const sourceDocument = await PDFDocument.load(bytes, { updateMetadata: false });
    const sourcePages = sourceDocument.getPages();
    const pageNumberByRef = new Map(sourcePages.map((page, index) => [page.ref.toString(), index + 1]));
    for (const field of sourceDocument.getForm().getFields()) {
      const name = field.getName();
      const kind = field.constructor.name;
      let fieldType: Extract<PdfPageElement, { type: "form-field" }>["fieldType"] | undefined;
      let value: string | boolean | undefined;
      let options: string[] | undefined;
      if (kind === "PDFTextField") {
        fieldType = "text";
        value = (field as unknown as { getText(): string | undefined }).getText() ?? "";
      } else if (kind === "PDFCheckBox") {
        fieldType = "checkbox";
        value = (field as unknown as { isChecked(): boolean }).isChecked();
      } else if (kind === "PDFDropdown") {
        fieldType = "dropdown";
        const dropdown = field as unknown as { getSelected(): string[]; getOptions(): string[] };
        value = dropdown.getSelected()[0] ?? "";
        options = dropdown.getOptions();
      } else if (kind === "PDFRadioGroup") {
        fieldType = "radio";
        const radio = field as unknown as { getSelected(): string | undefined; getOptions(): string[] };
        value = radio.getSelected() ?? "";
        options = radio.getOptions();
      } else if (kind === "PDFOptionList") {
        fieldType = "list";
        const list = field as unknown as { getSelected(): string[]; getOptions(): string[] };
        value = list.getSelected().join(", ");
        options = list.getOptions();
      }
      if (!fieldType) {
        warnings.push(`AcroForm field ${name} uses an unsupported field type and remains preserved in the original PDF.`);
        continue;
      }
      const fieldFlags = field as unknown as { isRequired?: () => boolean; isReadOnly?: () => boolean; acroField: { getWidgets(): Array<{ P(): { toString(): string } | undefined; getRectangle(): { x: number; y: number; width: number; height: number } }> } };
      for (const widget of fieldFlags.acroField.getWidgets()) {
        const pageNumber = widget.P() ? pageNumberByRef.get(widget.P()!.toString()) : undefined;
        if (!pageNumber) {
          warnings.push(`AcroForm field ${name} has a widget without a resolvable page reference; it remains preserved in the original PDF.`);
          continue;
        }
        const bounds = widget.getRectangle();
        if (!(bounds.width > 0 && bounds.height > 0)) {
          warnings.push(`AcroForm field ${name} has invalid widget geometry and remains preserved in the original PDF.`);
          continue;
        }
        const element: PdfPageElement = {
          id: randomId("form-field"),
          type: "form-field",
          name,
          fieldType,
          value,
          options,
          required: fieldFlags.isRequired?.() ?? false,
          readOnly: fieldFlags.isReadOnly?.() ?? false,
          bounds,
          source: { assetId: "source-pdf", pageNumber, bounds },
        };
        const pageElements = formElementsByPage.get(pageNumber) ?? [];
        pageElements.push(element);
        formElementsByPage.set(pageNumber, pageElements);
      }
    }
  } catch (error) {
    warnings.push("AcroForm inspection was incomplete; original form objects remain preserved in the source PDF. " + (error instanceof Error ? error.message : "Unknown form parser error"));
  }

  report({ stage: "finalizing", page: pageCount, totalPages: pageCount, detail: "Building the native MCDF document" });
  const info = pdfMetadata.info ?? {};
  const title = typeof info.Title === "string" && info.Title.trim() ? info.Title.trim() : undefined;
  const author = typeof info.Author === "string" && info.Author.trim() ? info.Author.trim() : undefined;
  const subject = typeof info.Subject === "string" && info.Subject.trim() ? info.Subject.trim() : undefined;
  const keywords = typeof info.Keywords === "string" ? info.Keywords.split(/[,;]/).map((value) => value.trim()).filter(Boolean) : undefined;
  const structure: PdfStructureNode[] = [{ id: "document-root", type: "document", title }];
  const modelPages: PdfNativeDocument["pages"] = pages.map((page) => {
    const elements: PdfPageElement[] = [];
    for (const item of page.textItems) {
      const x = Number(item.transform[4] ?? 0);
      const y = Number(item.transform[5] ?? 0);
      const bounds = { x, y, width: positiveSize(item.width), height: positiveSize(item.height) };
      const elementId = randomId("text");
      const nodeId = randomId("paragraph");
      elements.push({
        id: elementId,
        type: "text",
        bounds,
        runs: [{ id: randomId("run"), text: item.str, fontFamily: item.fontName, fontSizePt: positiveSize(Math.hypot(item.transform[2] ?? 0, item.transform[3] ?? 0)) }],
        sourceText: item.str,
        source: { assetId: "source-pdf", pageNumber: page.pageNumber, bounds },
        semanticNodeId: nodeId,
      });
      structure[0].children ??= [];
      structure[0].children!.push({ id: nodeId, type: "paragraph", text: item.str, elementIds: [elementId], source: { assetId: "source-pdf", pageNumber: page.pageNumber, bounds } });
    }
    if (page.ocrText) {
      const bounds = { x: page.originX, y: page.originY, width: page.widthPt, height: page.heightPt };
      const elementId = randomId("ocr-text");
      const nodeId = randomId("ocr-paragraph");
      elements.push({
        id: elementId,
        type: "text",
        bounds,
        runs: [{ id: randomId("run"), text: page.ocrText, fontSizePt: 10 }],
        source: { assetId: "source-pdf", pageNumber: page.pageNumber, bounds },
        semanticNodeId: nodeId,
      });
      structure[0].children ??= [];
      structure[0].children!.push({ id: nodeId, type: "paragraph", text: page.ocrText, elementIds: [elementId], source: { assetId: "source-pdf", pageNumber: page.pageNumber, bounds } });
    }
    elements.push(...(formElementsByPage.get(page.pageNumber) ?? []));
    for (const [imageIndex] of page.images.entries()) {
      const nodeId = randomId("figure");
      structure[0].children ??= [];
      structure[0].children!.push({ id: nodeId, type: "figure", title: "Embedded image " + (imageIndex + 1), source: { assetId: "source-pdf", pageNumber: page.pageNumber } });
    }
    return {
      pageNumber: page.pageNumber,
      geometry: {
        widthPt: page.widthPt,
        heightPt: page.heightPt,
        rotation: page.rotation,
        mediaBox: { x: page.originX, y: page.originY, width: page.widthPt, height: page.heightPt },
      },
      elements,
    };
  });

  const extractionMethod: PdfNativeDocument["source"]["extractionMethod"] =
    ocrPageCount === 0 ? (pages.some((page) => page.textItems.length) ? "native-text" : "unknown")
      : pages.some((page) => page.textItems.length) ? "mixed" : "ocr";
  const now = new Date().toISOString();
  const documentModel: PdfNativeDocument = {
    format: MCDF_FORMAT,
    schemaVersion: MCDF_SCHEMA_VERSION,
    id: randomId("mcdf"),
    metadata: { title, author, subject, keywords },
    source: {
      assetId: "source-pdf",
      sha256: sourceHash,
      originalFileName: originalFileName.split(/[\\/]/).pop() || "document.pdf",
      importedAt: now,
      extractionMethod,
    },
    assets: assetRefs,
    pages: modelPages,
    structure,
    revisions: [{
      id: randomId("revision"),
      createdAt: now,
      actor: { kind: "system" },
      summary: "Imported original PDF into MCDF",
      contentSha256: sourceHash,
    }],
    createdAt: now,
    updatedAt: now,
  };
  documentModel.revisions[0].contentSha256 = await computePdfNativeDocumentContentSha256(documentModel);
  const archiveBytes = await exportMcdfArchive(documentModel, assetPayloads);
  return {
    document: documentModel,
    archiveBytes,
    assets: assetPayloads,
    pages,
    pageCount,
    sha256: sourceHash,
    extractionMethod,
    ocrPageCount,
    embeddedImageCount,
    metadata: { title, author, subject, keywords },
    warnings,
  };
}
