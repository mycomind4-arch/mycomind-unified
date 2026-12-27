import { describe, expect, it } from "vitest";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { MCDF_FORMAT, MCDF_SCHEMA_VERSION, type PdfNativeDocument } from "./document-model.js";
import { renderMcdfToPdf } from "./renderer.js";
import { applyPdfEditOperation } from "./document-operations.js";

async function hash(bytes: Uint8Array): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function fixture() {
  const sourcePdf = await PDFDocument.create();
  const page = sourcePdf.addPage([300, 400]);
  const font = await sourcePdf.embedFont(StandardFonts.Helvetica);
  page.drawText("Original source text", { x: 40, y: 340, size: 12, font });
  sourcePdf.setTitle("Original metadata");
  const sourceBytes = new Uint8Array(await sourcePdf.save());
  const sourceHash = await hash(sourceBytes);
  const now = "2026-12-26T00:00:00.000Z";
  const document: PdfNativeDocument = {
    format: MCDF_FORMAT,
    schemaVersion: MCDF_SCHEMA_VERSION,
    id: "render-test-document",
    metadata: { title: "Edited document", author: "MycoMind" },
    source: { assetId: "source", sha256: sourceHash, originalFileName: "original.pdf", importedAt: now, extractionMethod: "native-text" },
    assets: [{ id: "source", sha256: sourceHash, mimeType: "application/pdf", byteLength: sourceBytes.byteLength, storageKey: "assets/" + sourceHash, role: "source-pdf" }],
    pages: [{
      pageNumber: 1,
      geometry: { widthPt: 300, heightPt: 400, rotation: 0, mediaBox: { x: 0, y: 0, width: 300, height: 400 } },
      elements: [
        {
          id: "source-text",
          type: "text",
          bounds: { x: 40, y: 340, width: 130, height: 14 },
          source: { assetId: "source", pageNumber: 1, bounds: { x: 40, y: 340, width: 130, height: 14 } },
          sourceText: "Original source text",
          runs: [{ id: "source-run", text: "Updated source text", fontSizePt: 12 }],
        },
        {
          id: "new-heading",
          type: "text",
          bounds: { x: 40, y: 290, width: 220, height: 24 },
          runs: [{ id: "new-run", text: "New MCDF heading", fontSizePt: 18, fontWeight: 700, color: "#663399" }],
        },
        {
          id: "new-shape",
          type: "shape",
          shape: "rectangle",
          bounds: { x: 38, y: 250, width: 180, height: 24 },
          strokeColor: "#224466",
          strokeWidthPt: 1,
        },
      ],
    }],
    structure: [{ id: "root", type: "document" }],
    revisions: [{ id: "rev-1", createdAt: now, actor: { kind: "system" }, summary: "Imported", contentSha256: "b".repeat(64) }],
    createdAt: now,
    updatedAt: now,
  };
  return { document, sourceBytes, sourceHash };
}

describe("MCDF PDF renderer", () => {
  it("renders supported overlays on a copy while preserving source bytes and page count", async () => {
    const { document, sourceBytes, sourceHash } = await fixture();
    const originalSnapshot = new Uint8Array(sourceBytes);
    const result = await renderMcdfToPdf(document, [{ assetId: "source", bytes: sourceBytes }]);
    const rendered = await PDFDocument.load(result.bytes);
    expect(rendered.getPageCount()).toBe(1);
    expect(rendered.getTitle()).toBe("Edited document");
    expect(result.sourceSha256).toBe(sourceHash);
    expect(result.outputSha256).toMatch(/^[a-f0-9]{64}$/);
    expect(result.bytes.byteLength).toBeGreaterThan(0);
    expect(result.warnings.some((warning) => warning.includes("overlaid without removing"))).toBe(true);
    expect(sourceBytes).toEqual(originalSnapshot);
  });

  it("can mask edited source text only when explicitly selected and reports the limitation", async () => {
    const { document, sourceBytes } = await fixture();
    const result = await renderMcdfToPdf(document, [{ assetId: "source", bytes: sourceBytes }], { sourceTextStrategy: "white-mask" });
    expect(result.warnings.some((warning) => warning.includes("white mask"))).toBe(true);
    expect(await PDFDocument.load(result.bytes)).toBeTruthy();
  });

  it("preserves untouched AcroForm appearances and applies changed field values to a copy", async () => {
    const { document, sourceBytes: initialSource } = await fixture();
    const originalPdf = await PDFDocument.load(initialSource);
    const page = originalPdf.getPage(0);
    const form = originalPdf.getForm();
    const applicant = form.createTextField("applicant_name");
    applicant.setText("Ada Lovelace");
    applicant.addToPage(page, { x: 40, y: 210, width: 180, height: 20 });
    const sourceBytes = new Uint8Array(await originalPdf.save());
    const sourceHash = await hash(sourceBytes);
    document.source.sha256 = sourceHash;
    document.assets[0].sha256 = sourceHash;
    document.assets[0].byteLength = sourceBytes.byteLength;
    document.assets[0].storageKey = "assets/" + sourceHash;
    document.pages[0].elements.push({
      id: "applicant-field",
      type: "form-field",
      name: "applicant_name",
      fieldType: "text",
      value: "Ada Lovelace",
      bounds: { x: 40, y: 210, width: 180, height: 20 },
      source: { assetId: "source", pageNumber: 1, bounds: { x: 40, y: 210, width: 180, height: 20 } },
    });

    const unchanged = await renderMcdfToPdf(document, [{ assetId: "source", bytes: sourceBytes }]);
    const unchangedPdf = await PDFDocument.load(unchanged.bytes);
    expect(unchangedPdf.getForm().getTextField("applicant_name").getText()).toBe("Ada Lovelace");

    const edited = await applyPdfEditOperation(document, {
      type: "set-form-value",
      elementId: "applicant-field",
      value: "Grace Hopper",
    }, { actor: { kind: "user", id: "renderer-test" } });
    const rendered = await renderMcdfToPdf(edited, [{ assetId: "source", bytes: sourceBytes }]);
    const outputPdf = await PDFDocument.load(rendered.bytes);
    expect(outputPdf.getForm().getTextField("applicant_name").getText()).toBe("Grace Hopper");
    expect((await PDFDocument.load(sourceBytes)).getForm().getTextField("applicant_name").getText()).toBe("Ada Lovelace");
  });

  it("rejects source assets whose bytes do not match the MCDF hash", async () => {
    const { document } = await fixture();
    const sameLengthWrongBytes = new Uint8Array(document.assets[0].byteLength);
    sameLengthWrongBytes.fill(7);
    await expect(renderMcdfToPdf(document, [{ assetId: "source", bytes: sameLengthWrongBytes }])).rejects.toThrow(/checksum mismatch/);
  });
});
