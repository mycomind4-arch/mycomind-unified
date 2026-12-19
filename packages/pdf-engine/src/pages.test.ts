import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { deletePages, extractPages, insertBlankPage, insertPdf, mergePdfs, movePage, pageCount, reorderPages, rotatePages, splitPages } from "./pages";

async function fixture() {
  const doc = await PDFDocument.create();
  doc.addPage([120, 240]);
  doc.addPage([240, 120]);
  doc.addPage([360, 180]);
  return new Uint8Array(await doc.save());
}

async function dimensions(bytes: Uint8Array) {
  const doc = await PDFDocument.load(bytes);
  return doc.getPages().map((page) => {
    const { width, height } = page.getSize();
    return [width, height];
  });
}

describe("PDF page operations", () => {
  it("moves a page without changing its dimensions or the other page order", async () => {
    const input = await fixture();
    const result = await movePage(input, 2, 0);
    expect(await dimensions(result)).toEqual([[360, 180], [120, 240], [240, 120]]);
    expect(await pageCount(result)).toBe(3);
  });

  it("rotates selected pages without changing their media dimensions", async () => {
    const input = await fixture();
    const result = await rotatePages(input, [1], 90);
    const document = await PDFDocument.load(result);
    expect(document.getPage(1).getRotation().angle).toBe(90);
    expect(await dimensions(result)).toEqual([[120, 240], [240, 120], [360, 180]]);
  });

  it("reorders all pages using a zero-based permutation", async () => {
    const input = await fixture();
    const result = await reorderPages(input, [2, 0, 1]);
    expect(await dimensions(result)).toEqual([[360, 180], [120, 240], [240, 120]]);
  });

  it("inserts a blank page and splits the document into one-page PDFs", async () => {
    const input = await fixture();
    const withBlank = await insertBlankPage(input, 1);
    expect(await pageCount(withBlank)).toBe(4);
    const split = await splitPages(withBlank);
    expect(split).toHaveLength(4);
    for (const page of split) expect(await pageCount(page)).toBe(1);
  });

  it("deletes selected pages and leaves at least one page", async () => {
    const input = await fixture();
    const result = await deletePages(input, [1]);
    expect(await dimensions(result)).toEqual([[120, 240], [360, 180]]);
    await expect(deletePages(result, [0, 1])).rejects.toThrow("A document must keep at least one page.");
  });

  it("extracts the requested page into a readable one-page PDF", async () => {
    const input = await fixture();
    const result = await extractPages(input, [2]);
    expect(await dimensions(result)).toEqual([[360, 180]]);
    expect(await pageCount(result)).toBe(1);
  });

  it("rejects a merge that exceeds the aggregate byte limit", async () => {
    await expect(mergePdfs([new Uint8Array([1, 2, 3])], { maxTotalBytes: 2 }))
      .rejects.toThrow("The combined PDFs exceed the configured size limit.");
  });

  it("merges a list of PDFs in the supplied order", async () => {
    const first = await fixture();
    const secondDoc = await PDFDocument.create();
    secondDoc.addPage([480, 240]);
    const second = new Uint8Array(await secondDoc.save());
    const thirdDoc = await PDFDocument.create();
    thirdDoc.addPage([600, 300]);
    const third = new Uint8Array(await thirdDoc.save());
    const result = await mergePdfs([first, second, third]);
    expect(await dimensions(result)).toEqual([[120, 240], [240, 120], [360, 180], [480, 240], [600, 300]]);
  });

  it("inserts pages from another PDF after existing pages", async () => {
    const first = await fixture();
    const secondDoc = await PDFDocument.create();
    secondDoc.addPage([480, 240]);
    const second = new Uint8Array(await secondDoc.save());
    const result = await insertPdf(first, second);
    expect(await dimensions(result)).toEqual([[120, 240], [240, 120], [360, 180], [480, 240]]);
  });
});
