import assert from "node:assert/strict";
import test from "node:test";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { extractPdfTextLocal } from "../src/index.js";
test("local PDF extraction returns text, page provenance and a byte hash", async () => {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  page.drawText("Invoice total 125.00", { x: 40, y: 700, font });
  const bytes = new Uint8Array(await pdf.save());
  const result = await extractPdfTextLocal(bytes);
  assert.equal(result.pageCount, 1);
  assert.equal(result.pages[0]?.pageNumber, 1);
  assert.match(result.text, /Invoice total 125\.00/);
  assert.equal(result.sha256.length, 64);
  assert.equal(result.scanned, false);
});
test("local PDF extraction rejects non-PDF bytes and oversized inputs", async () => {
  await assert.rejects(() => extractPdfTextLocal(new Uint8Array([1, 2, 3])), /header/);
  const pdf = await PDFDocument.create();
  pdf.addPage();
  const bytes = new Uint8Array(await pdf.save());
  await assert.rejects(() => extractPdfTextLocal(bytes, { maxBytes: 10 }), /size limit/);
});
