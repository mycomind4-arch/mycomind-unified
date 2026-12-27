import { describe, expect, it } from "vitest";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { importMcdfArchive } from "./mcdf-container.js";
import { importPdfToMcdf } from "./import.js";

const workerSrc = new URL("../../../node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs", import.meta.url).href;
const assetsBaseUrl = new URL("../../../node_modules/pdfjs-dist/", import.meta.url).href;

describe("shared PDF-to-MCDF import pipeline", () => {
  it("extracts selectable text and packages the immutable original PDF", async () => {
    const pdf = await PDFDocument.create();
    const font = await pdf.embedFont(StandardFonts.Helvetica);
    const first = pdf.addPage([612, 792]);
    first.drawText("Chapter One", { x: 72, y: 700, size: 18, font });
    first.drawText("This is a complete manuscript paragraph extracted by the shared MycoMind PDF engine.", {
      x: 72, y: 660, size: 11, font,
    });
    const second = pdf.addPage([420, 595]);
    const pixel = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j5YQAAAAASUVORK5CYII=", "base64"));
    const image = await pdf.embedPng(pixel);
    second.drawImage(image, { x: 48, y: 440, width: 24, height: 24 });
    second.drawText("Chapter Two", { x: 48, y: 520, size: 18, font });
    second.drawText("A second page confirms that the importer preserves page boundaries and geometry.", {
      x: 48, y: 480, size: 11, font,
    });
    const applicantName = pdf.getForm().createTextField("applicant_name");
    applicantName.setText("Ada Lovelace");
    applicantName.addToPage(second, { x: 48, y: 400, width: 180, height: 20 });
    const agreeTerms = pdf.getForm().createCheckBox("agree_terms");
    agreeTerms.check();
    agreeTerms.addToPage(second, { x: 48, y: 360, width: 14, height: 14 });
    const sourceBytes = new Uint8Array(await pdf.save());

    const imported = await importPdfToMcdf(sourceBytes, "sample.pdf", { workerSrc, assetsBaseUrl });
    expect(imported.pageCount).toBe(2);
    expect(imported.document.pages).toHaveLength(2);
    expect(imported.document.pages[1].geometry.widthPt).toBeCloseTo(420);
    expect(imported.pages[0].textItems.map((item) => item.str).join(" ")).toContain("Chapter One");
    expect(imported.document.source.sha256).toBe(imported.sha256);
    expect(imported.document.source.extractionMethod).toBe("native-text");
    expect(imported.assets[0].assetId).toBe("source-pdf");
    // Node imports have no DOM/canvas consumer. They must not await PDF.js image
    // object callbacks that may remain unresolved for deferred image resources.
    expect(imported.embeddedImageCount).toBe(0);
    const formElements = imported.document.pages.flatMap((page) => page.elements).filter((element) => element.type === "form-field");
    expect(formElements).toHaveLength(2);
    expect(formElements.find((element) => element.type === "form-field" && element.name === "applicant_name")).toMatchObject({
      type: "form-field", fieldType: "text", value: "Ada Lovelace", source: { pageNumber: 2 },
    });
    expect(formElements.find((element) => element.type === "form-field" && element.name === "agree_terms")).toMatchObject({
      type: "form-field", fieldType: "checkbox", value: true, source: { pageNumber: 2 },
    });

    const restored = await importMcdfArchive(imported.archiveBytes);
    expect(restored.document.id).toBe(imported.document.id);
    expect(restored.assets[0].bytes).toEqual(sourceBytes);
  }, 20000);

  it("rejects invalid PDF signatures and oversized input before parsing", async () => {
    await expect(importPdfToMcdf(new Uint8Array([1, 2, 3]), "bad.pdf", { workerSrc }))
      .rejects.toThrow(/PDF signature/);
    await expect(importPdfToMcdf(new Uint8Array([37, 80, 68, 70, 45, 49]), "large.pdf", { workerSrc, maxBytes: 4 }))
      .rejects.toThrow(/size limit/);
  });
});
