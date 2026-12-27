import {
  PDFDocument,
  StandardFonts,
  degrees,
  rgb,
  type Color,
  type PDFFont,
  type PDFPage,
} from "pdf-lib";
import { validatePdfNativeDocument, type PdfNativeDocument, type PdfPageElement, type PdfTextRun } from "./document-model.js";

export interface McdfRenderAsset {
  assetId: string;
  bytes: Uint8Array;
}

export interface McdfRenderOptions {
  /** Keep original source text visible underneath edited text by default. */
  sourceTextStrategy?: "preserve-underlay" | "white-mask";
  /** Optional output metadata overrides. */
  title?: string;
  author?: string;
  subject?: string;
  keywords?: string[];
}

export interface McdfRenderResult {
  bytes: Uint8Array;
  pageCount: number;
  sourceSha256: string;
  outputSha256: string;
  warnings: string[];
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function sha256(bytes: Uint8Array): Promise<string> {
  if (!globalThis.crypto?.subtle) throw new Error("MCDF rendering requires Web Crypto SHA-256 support.");
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer);
  return bytesToHex(new Uint8Array(digest));
}

function color(value: string | undefined, fallback: Color): Color {
  if (!value) return fallback;
  const hex = value.trim().match(/^#?([a-f0-9]{3}|[a-f0-9]{6})$/i)?.[1];
  if (!hex) return fallback;
  const normalized = hex.length === 3 ? hex.split("").map((part) => part + part).join("") : hex;
  return rgb(
    parseInt(normalized.slice(0, 2), 16) / 255,
    parseInt(normalized.slice(2, 4), 16) / 255,
    parseInt(normalized.slice(4, 6), 16) / 255,
  );
}

function fontFor(run: PdfTextRun, fonts: Map<string, PDFFont>): PDFFont {
  const bold = (run.fontWeight ?? 400) >= 600;
  const italic = Boolean(run.italic);
  const key = bold ? (italic ? "HelveticaBoldOblique" : "HelveticaBold") : (italic ? "HelveticaOblique" : "Helvetica");
  return fonts.get(key)!;
}

function sourceTextWasEdited(element: Extract<PdfPageElement, { type: "text" }>): boolean {
  const current = element.runs.map((run) => run.text).join("");
  if (element.sourceText !== undefined && current !== element.sourceText) return true;
  if (element.source?.bounds && JSON.stringify(element.bounds) !== JSON.stringify(element.source.bounds)) return true;
  return false;
}

function toPagePoint(page: PDFPage, x: number, y: number): { x: number; y: number } {
  const media = page.getMediaBox();
  return { x: x - media.x, y: y - media.y };
}

function drawTextElement(
  page: PDFPage,
  element: Extract<PdfPageElement, { type: "text" }>,
  fonts: Map<string, PDFFont>,
): void {
  const point = toPagePoint(page, element.bounds.x, element.bounds.y);
  const totalWidth = element.runs.reduce((width, run) => width + fontFor(run, fonts).widthOfTextAtSize(run.text, run.fontSizePt ?? 10) + (run.characterSpacingPt ?? 0) * Math.max(0, run.text.length - 1), 0);
  let x = point.x;
  if (element.alignment === "center") x -= Math.max(0, (element.bounds.width - totalWidth) / 2);
  if (element.alignment === "right") x -= Math.max(0, element.bounds.width - totalWidth);
  for (const run of element.runs) {
    const font = fontFor(run, fonts);
    const size = run.fontSizePt ?? 10;
    page.drawText(run.text, { x, y: point.y, size, font, color: color(run.color, rgb(0.08, 0.08, 0.08)) });
    x += font.widthOfTextAtSize(run.text, size) + (run.characterSpacingPt ?? 0) * Math.max(0, run.text.length - 1);
  }
}

function pathToSvg(commands: Extract<PdfPageElement, { type: "path" }>["commands"]): string {
  return commands.map((command) => {
    if (command.op === "moveTo") return `M ${command.x} ${command.y}`;
    if (command.op === "lineTo") return `L ${command.x} ${command.y}`;
    if (command.op === "curveTo") return `C ${command.x1} ${command.y1} ${command.x2} ${command.y2} ${command.x} ${command.y}`;
    return "Z";
  }).join(" ");
}

function activeSourceTextEdits(document: PdfNativeDocument): Set<string> {
  const edited = new Set<string>();
  for (const entry of document.editHistory?.undoStack ?? []) {
    const operation = entry.operation;
    if (operation.type === "set-text-runs" || operation.type === "set-element-bounds" || operation.type === "set-text-layout" || operation.type === "replace-element") {
      edited.add(operation.elementId);
    }
  }
  return edited;
}

async function drawElement(
  pdf: PDFDocument,
  page: PDFPage,
  element: PdfPageElement,
  assets: Map<string, Uint8Array>,
  fonts: Map<string, PDFFont>,
  options: McdfRenderOptions,
  warnings: string[],
): Promise<void> {
  const point = toPagePoint(page, element.bounds.x, element.bounds.y);
  const fill = color("fillColor" in element ? element.fillColor : undefined, rgb(0.1, 0.1, 0.1));
  const stroke = color("strokeColor" in element ? element.strokeColor : undefined, rgb(0.1, 0.1, 0.1));
  switch (element.type) {
    case "text": {
      if (element.source && options.sourceTextStrategy === "white-mask") {
        const sourceBounds = element.source.bounds ?? element.bounds;
        const maskPoint = toPagePoint(page, sourceBounds.x, sourceBounds.y);
        page.drawRectangle({ x: maskPoint.x, y: maskPoint.y, width: sourceBounds.width, height: sourceBounds.height, color: rgb(1, 1, 1) });
        warnings.push(`Source text on page ${element.source.pageNumber} was covered with a white mask; non-white backgrounds may need manual repair.`);
      } else if (element.source) {
        warnings.push(`Edited source text element ${element.id} was overlaid without removing the original text.`);
      }
      drawTextElement(page, element, fonts);
      return;
    }
    case "image": {
      const bytes = assets.get(element.assetId);
      if (!bytes) { warnings.push(`Image asset ${element.assetId} is missing; element ${element.id} was not rendered.`); return; }
      let image;
      try { image = element.assetId.toLowerCase().includes("jpg") ? await pdf.embedJpg(bytes) : await pdf.embedPng(bytes); }
      catch {
        try { image = await pdf.embedJpg(bytes); }
        catch { warnings.push(`Image asset ${element.assetId} is not a supported PNG/JPEG image.`); return; }
      }
      const scale = Math.min(element.bounds.width / image.width, element.bounds.height / image.height);
      const width = element.fit === "stretch" ? element.bounds.width : image.width * scale;
      const height = element.fit === "stretch" ? element.bounds.height : image.height * scale;
      page.drawImage(image, { x: point.x, y: point.y, width, height });
      return;
    }
    case "shape": {
      const common = { x: point.x, y: point.y, borderWidth: element.strokeWidthPt ?? 1, color: element.fillColor ? fill : undefined, borderColor: element.strokeColor ? stroke : undefined };
      if (element.shape === "rectangle") page.drawRectangle({ ...common, width: element.bounds.width, height: element.bounds.height });
      else if (element.shape === "ellipse") page.drawEllipse({ x: point.x + element.bounds.width / 2, y: point.y + element.bounds.height / 2, xScale: element.bounds.width / 2, yScale: element.bounds.height / 2, borderWidth: element.strokeWidthPt ?? 1, color: element.fillColor ? fill : undefined, borderColor: element.strokeColor ? stroke : undefined });
      else page.drawLine({ start: { x: point.x, y: point.y }, end: { x: point.x + element.bounds.width, y: point.y + element.bounds.height }, thickness: element.strokeWidthPt ?? 1, color: stroke });
      return;
    }
    case "path": {
      page.drawSvgPath(pathToSvg(element.commands), { x: point.x, y: point.y, color: element.fillColor ? fill : undefined, borderColor: element.strokeColor ? stroke : undefined, borderWidth: element.strokeWidthPt ?? 1 });
      return;
    }
    case "form-field": {
      try {
        const form = pdf.getForm();
        if (element.fieldType === "text") {
          const field = form.getTextField(element.name);
          const value = String(element.value ?? "");
          if ((field.getText() ?? "") !== value) {
            field.setText(value);
            field.updateAppearances(fonts.get("Helvetica")!);
          }
        } else if (element.fieldType === "checkbox") {
          const field = form.getCheckBox(element.name);
          const checked = element.value === true;
          if (field.isChecked() !== checked) {
            if (checked) field.check(); else field.uncheck();
            field.updateAppearances();
          }
        } else if (element.fieldType === "dropdown") {
          const field = form.getDropdown(element.name);
          const value = String(element.value ?? "");
          if ((field.getSelected()[0] ?? "") !== value) {
            field.select(value);
            field.updateAppearances(fonts.get("Helvetica")!);
          }
        } else if (element.fieldType === "radio") {
          const field = form.getRadioGroup(element.name);
          const value = String(element.value ?? "");
          if ((field.getSelected() ?? "") !== value) {
            field.select(value);
            field.updateAppearances();
          }
        } else warnings.push(`List field ${element.name} requires a specialized widget update and was not changed.`);
      } catch {
        warnings.push(`PDF form field ${element.name} was not found in the original AcroForm and was not rendered.`);
      }
      return;
    }
    case "annotation": {
      if (element.subtype === "highlight") page.drawRectangle({ x: point.x, y: point.y, width: element.bounds.width, height: element.bounds.height, color: color(element.color, rgb(1, 0.9, 0.2)), opacity: 0.3 });
      else if (element.subtype === "underline" || element.subtype === "strikeout") page.drawLine({ start: { x: point.x, y: point.y + (element.subtype === "strikeout" ? element.bounds.height / 2 : 1) }, end: { x: point.x + element.bounds.width, y: point.y + (element.subtype === "strikeout" ? element.bounds.height / 2 : 1) }, thickness: 1, color: color(element.color, rgb(0.8, 0.1, 0.1)) });
      else if (["note", "free-text", "stamp"].includes(element.subtype)) page.drawText(element.contents ?? "", { x: point.x, y: point.y, size: 9, font: fonts.get("Helvetica")!, color: color(element.color, rgb(0.1, 0.1, 0.1)), maxWidth: element.bounds.width });
      else warnings.push(`Annotation subtype ${element.subtype} is preserved in MCDF but not rendered as a PDF annotation yet.`);
      return;
    }
    case "preserved-object":
      // The source PDF remains the underlying document, so unknown objects are not replaced.
      warnings.push(`Unsupported original object ${element.objectRef} remains preserved in the source PDF and was not independently edited.`);
      return;
  }
}

/**
 * Render supported MCDF edits onto a copy of the immutable source PDF.
 * Unsupported source content remains in the original PDF; this is an overlay renderer,
 * not a complete PDF object-stream reconstruction engine.
 */
export async function renderMcdfToPdf(
  document: PdfNativeDocument,
  assetInputs: readonly McdfRenderAsset[],
  options: McdfRenderOptions = {},
): Promise<McdfRenderResult> {
  const validation = validatePdfNativeDocument(document);
  if (!validation.valid) throw new Error("Cannot render invalid MCDF: " + validation.errors.map((error) => error.path + " " + error.message).join("; "));
  const assetMap = new Map<string, Uint8Array>();
  for (const asset of assetInputs) {
    if (assetMap.has(asset.assetId)) throw new Error(`Duplicate MCDF render asset: ${asset.assetId}`);
    assetMap.set(asset.assetId, new Uint8Array(asset.bytes));
  }
  if (assetMap.size !== document.assets.length) throw new Error("MCDF renderer requires exactly one payload for every declared asset.");
  for (const asset of document.assets) {
    const bytes = assetMap.get(asset.id);
    if (!bytes) throw new Error("MCDF renderer cannot find declared asset: " + asset.id);
    if (bytes.byteLength !== asset.byteLength) throw new Error("MCDF renderer asset length mismatch: " + asset.id);
    if ((await sha256(bytes)).toLowerCase() !== asset.sha256.toLowerCase()) throw new Error("MCDF renderer asset checksum mismatch: " + asset.id);
  }
  const source = assetMap.get(document.source.assetId);
  if (!source) throw new Error("MCDF renderer cannot find the immutable source PDF asset.");
  const sourceSha256 = await sha256(source);
  if (sourceSha256.toLowerCase() !== document.source.sha256.toLowerCase()) throw new Error("MCDF renderer source PDF hash does not match the document provenance.");
  const pdf = await PDFDocument.load(source, { updateMetadata: false });
  if (pdf.getPageCount() !== document.pages.length) throw new Error("MCDF page count does not match the immutable source PDF; page insertion/deletion rendering is not yet supported.");

  const warnings: string[] = [];
  const fonts = new Map<string, PDFFont>();
  for (const name of ["Helvetica", "HelveticaBold", "HelveticaOblique", "HelveticaBoldOblique"]) {
    const standard = name as keyof typeof StandardFonts;
    fonts.set(name, await pdf.embedFont(StandardFonts[standard]));
  }
  if (document.pages.some((page) => page.elements.some((element) => element.type === "text" && element.runs.some((run) => run.fontAssetId || run.fontFamily)))) {
    warnings.push("Embedded/original font identities are not reconstructed yet; text overlays use standard Helvetica variants. Character spacing is retained in MCDF but not reproduced by this renderer.");
  }

  const editedSourceTextIds = activeSourceTextEdits(document);
  for (const modelPage of document.pages) {
    const page = pdf.getPage(modelPage.pageNumber - 1);
    const originalSize = { width: page.getWidth(), height: page.getHeight() };
    if (Math.abs(originalSize.width - modelPage.geometry.widthPt) > 0.5 || Math.abs(originalSize.height - modelPage.geometry.heightPt) > 0.5) {
      warnings.push(`Page ${modelPage.pageNumber} dimensions differ from the source; existing content is not scaled to the new page size.`);
      page.setSize(modelPage.geometry.widthPt, modelPage.geometry.heightPt);
    }
    if (page.getRotation().angle !== modelPage.geometry.rotation) page.setRotation(degrees(modelPage.geometry.rotation));
    const elements = [...modelPage.elements].sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0));
    for (const element of elements) {
      if (element.type === "text" && element.source && !editedSourceTextIds.has(element.id) && !sourceTextWasEdited(element)) continue;
      await drawElement(pdf, page, element, assetMap, fonts, options, warnings);
    }
  }

  const metadata = { ...document.metadata, ...options };
  if (metadata.title) pdf.setTitle(metadata.title);
  if (metadata.author) pdf.setAuthor(metadata.author);
  if (metadata.subject) pdf.setSubject(metadata.subject);
  if (metadata.keywords?.length) pdf.setKeywords(metadata.keywords);
  // Update appearances only for fields whose MCDF values actually differ from
  // the source PDF. Regenerating every form appearance can change untouched
  // widgets and their embedded ZapfDingbats/font resources.
  const bytes = new Uint8Array(await pdf.save({ useObjectStreams: true, updateFieldAppearances: false }));
  return {
    bytes,
    pageCount: pdf.getPageCount(),
    sourceSha256,
    outputSha256: await sha256(bytes),
    warnings: [...new Set(warnings)],
  };
}
