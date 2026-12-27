import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import {
  exportMcdfArchive,
  importMcdfArchive,
  type McdfArchiveAssetInput,
} from "./mcdf-container.js";
import {
  MCDF_FORMAT,
  MCDF_SCHEMA_VERSION,
  type PdfNativeDocument,
} from "./document-model.js";

const sourceBytes = new TextEncoder().encode("%PDF-1.7\n% MCDF test fixture\n");
const imageBytes = new Uint8Array([137, 80, 78, 71, 1, 2, 3, 4]);

async function hash(bytes: Uint8Array): Promise<string> {
  const result = await globalThis.crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer);
  return Array.from(new Uint8Array(result), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function fixture(): Promise<{ document: PdfNativeDocument; assets: McdfArchiveAssetInput[] }> {
  const sourceHash = await hash(sourceBytes);
  const imageHash = await hash(imageBytes);
  const revisionHash = await hash(new TextEncoder().encode("initial revision"));
  const document: PdfNativeDocument = {
    format: MCDF_FORMAT,
    schemaVersion: MCDF_SCHEMA_VERSION,
    id: "mcdf-archive-test",
    metadata: { title: "MCDF archive test", author: "MycoMind" },
    source: {
      assetId: "source",
      sha256: sourceHash,
      originalFileName: "source.pdf",
      importedAt: "2026-12-26T00:00:00.000Z",
      extractionMethod: "native-text",
    },
    assets: [
      { id: "source", sha256: sourceHash, mimeType: "application/pdf", byteLength: sourceBytes.length, storageKey: "assets/" + sourceHash, role: "source-pdf" },
      { id: "figure", sha256: imageHash, mimeType: "image/png", byteLength: imageBytes.length, storageKey: "assets/" + imageHash, role: "image" },
    ],
    pages: [{
      pageNumber: 1,
      geometry: { widthPt: 612, heightPt: 792, rotation: 0, mediaBox: { x: 0, y: 0, width: 612, height: 792 } },
      elements: [
        { id: "title", type: "text", bounds: { x: 72, y: 700, width: 300, height: 30 }, runs: [{ id: "title-run", text: "Archive test", fontSizePt: 20 }], semanticNodeId: "heading" },
        { id: "figure-element", type: "image", bounds: { x: 72, y: 300, width: 200, height: 100 }, assetId: "figure", altText: "Test image", semanticNodeId: "figure-node" },
      ],
    }],
    structure: [
      { id: "root", type: "document", children: [
        { id: "heading", type: "heading", text: "Archive test", elementIds: ["title"] },
        { id: "figure-node", type: "figure", elementIds: ["figure-element"] },
      ] },
    ],
    revisions: [{
      id: "revision-1",
      createdAt: "2026-12-26T00:00:00.000Z",
      actor: { kind: "user", id: "owner" },
      summary: "Initial import",
      contentSha256: revisionHash,
    }],
    createdAt: "2026-12-26T00:00:00.000Z",
    updatedAt: "2026-12-26T00:00:00.000Z",
  };
  return {
    document,
    assets: [
      { assetId: "source", bytes: sourceBytes },
      { assetId: "figure", bytes: imageBytes },
    ],
  };
}

describe("MCDF archive container", () => {
  it("round-trips the model, original PDF and binary assets in one archive", async () => {
    const { document, assets } = await fixture();
    const archive = await exportMcdfArchive(document, assets);
    const restored = await importMcdfArchive(archive);

    expect(restored.document).toEqual(document);
    expect(restored.manifest.documentId).toBe(document.id);
    expect(restored.assets.map((asset) => asset.assetId)).toEqual(["source", "figure"]);
    expect(restored.assets[0].bytes).toEqual(sourceBytes);
    expect(restored.assets[1].bytes).toEqual(imageBytes);
  });

  it("rejects missing, duplicate and unexpected asset payloads", async () => {
    const { document, assets } = await fixture();
    await expect(exportMcdfArchive(document, assets.slice(0, 1))).rejects.toThrow(/exactly one payload/);
    await expect(exportMcdfArchive(document, [...assets, assets[0]])).rejects.toThrow(/Duplicate MCDF asset/);
    await expect(exportMcdfArchive(document, [...assets, { assetId: "extra", bytes: imageBytes }])).rejects.toThrow(/exactly one payload/);
  });

  it("rejects asset bytes that do not match the declared hash and length", async () => {
    const { document, assets } = await fixture();
    await expect(exportMcdfArchive(document, [{ ...assets[0], bytes: new Uint8Array([1]) }, assets[1]])).rejects.toThrow(/byte length/);
    await expect(exportMcdfArchive(document, [{ ...assets[0], bytes: new Uint8Array(sourceBytes.length).fill(1) }, assets[1]])).rejects.toThrow(/SHA-256 mismatch/);
  });

  it("supports multiple asset IDs that share identical content-addressed bytes", async () => {
    const { document, assets } = await fixture();
    const image = document.assets[1];
    document.assets.push({
      ...image,
      id: "same-image-as-attachment",
      role: "attachment",
    });
    const archive = await exportMcdfArchive(document, [
      ...assets,
      { assetId: "same-image-as-attachment", bytes: imageBytes },
    ]);
    const restored = await importMcdfArchive(archive);
    expect(restored.assets).toHaveLength(3);
    expect(restored.assets[1].bytes).toEqual(restored.assets[2].bytes);
  });

  it("detects a modified asset after archive creation", async () => {
    const { document, assets } = await fixture();
    const archive = await exportMcdfArchive(document, assets);
    const zip = await JSZip.loadAsync(archive);
    const asset = document.assets[1];
    zip.file(asset.storageKey, new Uint8Array(imageBytes.length).fill(1), { createFolders: false });
    const changed = await zip.generateAsync({ type: "uint8array" });
    await expect(importMcdfArchive(changed)).rejects.toThrow(/checksum mismatch/);
  });

  it("rejects extra files and archives exceeding configured limits", async () => {
    const { document, assets } = await fixture();
    const archive = await exportMcdfArchive(document, assets);
    const zip = await JSZip.loadAsync(archive);
    zip.file("unexpected.txt", "unexpected");
    const extra = await zip.generateAsync({ type: "uint8array" });
    await expect(importMcdfArchive(extra)).rejects.toThrow(/unexpected entries/);
    await expect(importMcdfArchive(archive, { limits: { maxArchiveBytes: 8 } })).rejects.toThrow(/compressed size limit/);
  });

  it("rejects invalid MCDF input before writing an archive", async () => {
    const { document, assets } = await fixture();
    document.pages[0].elements[0] = { id: "bad", type: "shape", shape: "triangle" as never, bounds: { x: 0, y: 0, width: 1, height: 1 } } as never;
    await expect(exportMcdfArchive(document, assets)).rejects.toThrow(/invalid document/);
  });
});
