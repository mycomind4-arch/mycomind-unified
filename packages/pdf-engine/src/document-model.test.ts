import { describe, expect, it } from "vitest";
import {
  MCDF_FORMAT,
  MCDF_SCHEMA_VERSION,
  parsePdfNativeDocument,
  serializePdfNativeDocument,
  validatePdfNativeDocument,
  type PdfNativeDocument,
} from "./document-model.js";

const hash = "a".repeat(64);

function fixture(): PdfNativeDocument {
  return {
    format: MCDF_FORMAT,
    schemaVersion: MCDF_SCHEMA_VERSION,
    id: "doc-1",
    metadata: { title: "Sample book", author: "Test Author" },
    source: {
      assetId: "source-pdf",
      sha256: hash,
      originalFileName: "sample.pdf",
      importedAt: "2026-12-27T00:00:00.000Z",
      extractionMethod: "native-text",
    },
    assets: [
      { id: "source-pdf", sha256: hash, mimeType: "application/pdf", byteLength: 1024, storageKey: "assets/" + hash, role: "source-pdf" },
      { id: "font-1", sha256: "b".repeat(64), mimeType: "font/ttf", byteLength: 2048, storageKey: "assets/" + "b".repeat(64), role: "font" },
      { id: "image-1", sha256: "c".repeat(64), mimeType: "image/png", byteLength: 4096, storageKey: "assets/" + "c".repeat(64), role: "image" },
    ],
    pages: [
      {
        pageNumber: 1,
        geometry: { widthPt: 612, heightPt: 792, rotation: 0, mediaBox: { x: 0, y: 0, width: 612, height: 792 } },
        elements: [
          {
            id: "text-1",
            type: "text",
            bounds: { x: 72, y: 700, width: 200, height: 24 },
            runs: [{ id: "run-1", text: "Chapter One", fontFamily: "Example Serif", fontAssetId: "font-1", fontSizePt: 18, fontWeight: 700 }],
            source: { assetId: "source-pdf", pageNumber: 2, bounds: { x: 72, y: 700, width: 200, height: 24 } },
          },
          { id: "image-1-element", type: "image", bounds: { x: 72, y: 300, width: 240, height: 160 }, assetId: "image-1", altText: "A sample figure" },
        ],
      },
      {
        pageNumber: 2,
        geometry: { widthPt: 612, heightPt: 792, rotation: 90, mediaBox: { x: 0, y: 0, width: 612, height: 792 } },
        elements: [{ id: "preserved-1", type: "preserved-object", bounds: { x: 0, y: 0, width: 20, height: 20 }, objectType: "unknown-pdf-object", objectRef: "obj-42", assetId: "source-pdf" }],
      },
    ],
    structure: [
      { id: "root", type: "document", children: [{ id: "heading-1", type: "heading", text: "Chapter One", elementIds: ["text-1"] }] },
    ],
    revisions: [{
      id: "rev-1",
      createdAt: "2026-12-27T00:00:00.000Z",
      actor: { kind: "system" },
      summary: "Imported source PDF",
      contentSha256: hash,
    }],
    createdAt: "2026-12-27T00:00:00.000Z",
    updatedAt: "2026-12-27T00:00:00.000Z",
  };
}

describe("MycoMind Document Format v1", () => {
  it("accepts a structured PDF document with source provenance and cross-page anchors", () => {
    expect(validatePdfNativeDocument(fixture())).toEqual({ valid: true, errors: [] });
  });

  it("round-trips the native document JSON without losing page structure", () => {
    const document = fixture();
    const restored = parsePdfNativeDocument(serializePdfNativeDocument(document));
    expect(restored).toEqual(document);
    expect(restored.pages).toHaveLength(2);
    expect(restored.pages[0].elements[0].type).toBe("text");
  });

  it("rejects unsupported format and schema versions", () => {
    const document = fixture() as unknown as Record<string, unknown>;
    document.format = "other";
    document.schemaVersion = 99;
    const result = validatePdfNativeDocument(document);
    expect(result.valid).toBe(false);
    expect(result.errors.map((error) => error.path)).toContain("$.format");
    expect(result.errors.map((error) => error.path)).toContain("$.schemaVersion");
  });

  it("rejects missing source assets and unsafe asset storage keys", () => {
    const document = fixture();
    document.assets[0].storageKey = "../outside.pdf";
    document.source.assetId = "missing";
    const result = validatePdfNativeDocument(document);
    expect(result.valid).toBe(false);
    expect(result.errors.some((error) => error.path === "$.assets[0].storageKey")).toBe(true);
    expect(result.errors.some((error) => error.path === "$.source.assetId")).toBe(true);
  });

  it("rejects broken semantic references and invalid page geometry", () => {
    const document = fixture();
    document.pages[0].geometry.widthPt = 0;
    document.structure[0].children![0].elementIds = ["missing-element"];
    const result = validatePdfNativeDocument(document);
    expect(result.valid).toBe(false);
    expect(result.errors.some((error) => error.path.endsWith(".widthPt"))).toBe(true);
    expect(result.errors.some((error) => error.message.includes("Referenced page element"))).toBe(true);
  });

  it("rejects duplicate page and element identifiers", () => {
    const document = fixture();
    document.pages[1].pageNumber = 1;
    document.pages[1].elements.push({ ...document.pages[0].elements[0] });
    const result = validatePdfNativeDocument(document);
    expect(result.valid).toBe(false);
    expect(result.errors.some((error) => error.message.includes("Page numbers must be contiguous, unique"))).toBe(true);
    expect(result.errors.some((error) => error.message.includes("Page element IDs must be non-empty and unique"))).toBe(true);
  });

  it("does not serialize an invalid document", () => {
    const document = fixture();
    document.assets = [];
    expect(() => serializePdfNativeDocument(document)).toThrow(/Cannot serialize invalid MCDF/);
  });

  it("rejects malformed JSON and invalid serialized models", () => {
    expect(() => parsePdfNativeDocument("{")).toThrow(/not valid JSON/);
    expect(() => parsePdfNativeDocument(JSON.stringify({ format: MCDF_FORMAT, schemaVersion: 1 }))).toThrow(/Invalid MCDF/);
  });
  it("validates path commands, shape variants, form fields and annotation subtypes", () => {
    const document = fixture() as unknown as Record<string, any>;
    document.pages[0].elements.push(
      { id: "bad-path", type: "path", bounds: { x: 1, y: 1, width: 10, height: 10 }, commands: [{ op: "lineTo", x: 5, y: 5 }] },
      { id: "bad-shape", type: "shape", shape: "triangle", bounds: { x: 1, y: 1, width: 10, height: 10 } },
      { id: "bad-form", type: "form-field", name: "choice", fieldType: "calendar", bounds: { x: 1, y: 1, width: 10, height: 10 } },
      { id: "bad-annotation", type: "annotation", subtype: "comment", bounds: { x: 1, y: 1, width: 10, height: 10 } },
    );
    const result = validatePdfNativeDocument(document);
    expect(result.valid).toBe(false);
    expect(result.errors.some((error) => error.path.endsWith(".commands[0]") && error.message.includes("lineTo"))).toBe(true);
    expect(result.errors.some((error) => error.path.endsWith(".shape"))).toBe(true);
    expect(result.errors.some((error) => error.path.endsWith(".fieldType"))).toBe(true);
    expect(result.errors.some((error) => error.path.endsWith(".subtype"))).toBe(true);
  });

  it("validates page boxes, text-run styles, font roles and semantic references", () => {
    const document = fixture() as unknown as Record<string, any>;
    document.pages[0].geometry.cropBox = { x: 0, y: 0, width: -1, height: 10 };
    document.pages[0].elements[0].runs[0].fontAssetId = "image-1";
    document.pages[0].elements[0].runs[0].fontSizePt = 0;
    document.pages[0].elements[0].semanticNodeId = "missing-node";
    const result = validatePdfNativeDocument(document);
    expect(result.valid).toBe(false);
    expect(result.errors.some((error) => error.path.endsWith(".cropBox.width"))).toBe(true);
    expect(result.errors.some((error) => error.path.endsWith(".fontAssetId"))).toBe(true);
    expect(result.errors.some((error) => error.path.endsWith(".fontSizePt"))).toBe(true);
    expect(result.errors.some((error) => error.path.endsWith(".semanticNodeId"))).toBe(true);
  });

  it("rejects unknown semantic node types and invalid source anchors", () => {
    const document = fixture() as unknown as Record<string, any>;
    document.structure[0].children[0].type = "widget";
    document.structure[0].children[0].source = { assetId: "image-1", pageNumber: 99 };
    const result = validatePdfNativeDocument(document);
    expect(result.valid).toBe(false);
    expect(result.errors.some((error) => error.path.endsWith(".type") && error.message.includes("structure"))).toBe(true);
    expect(result.errors.some((error) => error.path.endsWith(".source.assetId"))).toBe(true);
    expect(result.errors.some((error) => error.path.endsWith(".source.pageNumber"))).toBe(true);
  });

  it("requires content-addressed asset paths and one immutable source PDF", () => {
    const document = fixture();
    document.assets[1].storageKey = "assets/not-the-hash.png";
    document.assets.push({ ...document.assets[0], id: "source-copy" });
    const result = validatePdfNativeDocument(document);
    expect(result.valid).toBe(false);
    expect(result.errors.some((error) => error.path.endsWith(".storageKey"))).toBe(true);
    expect(result.errors.some((error) => error.message.includes("Exactly one immutable source-pdf"))).toBe(true);
  });

  it("rejects broken or cyclic revision history", () => {
    const document = fixture() as unknown as Record<string, any>;
    document.revisions = [
      { id: "rev-a", parentRevisionId: "rev-b", createdAt: "2026-12-27T00:00:00.000Z", actor: { kind: "user" }, summary: "A", contentSha256: hash },
      { id: "rev-b", parentRevisionId: "rev-a", createdAt: "2026-12-27T00:00:00.000Z", actor: { kind: "agent" }, summary: "B", contentSha256: hash },
    ];
    const result = validatePdfNativeDocument(document);
    expect(result.valid).toBe(false);
    expect(result.errors.some((error) => error.message.includes("cycle"))).toBe(true);
  });

});
