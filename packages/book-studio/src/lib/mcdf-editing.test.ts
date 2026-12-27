import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  loadMcdfArchive: vi.fn(),
  saveMcdfArchive: vi.fn(),
  importMcdfArchive: vi.fn(),
  exportMcdfArchive: vi.fn(),
  applyPdfEditOperation: vi.fn(),
  undoPdfEdit: vi.fn(),
  redoPdfEdit: vi.fn(),
  getPdfEditHistoryState: vi.fn(),
}));

vi.mock("./mcdf-storage", () => ({
  loadMcdfArchive: mocks.loadMcdfArchive,
  saveMcdfArchive: mocks.saveMcdfArchive,
}));
vi.mock("@mycomind/pdf-engine", () => ({
  importMcdfArchive: mocks.importMcdfArchive,
  exportMcdfArchive: mocks.exportMcdfArchive,
  applyPdfEditOperation: mocks.applyPdfEditOperation,
  undoPdfEdit: mocks.undoPdfEdit,
  redoPdfEdit: mocks.redoPdfEdit,
  getPdfEditHistoryState: mocks.getPdfEditHistoryState,
}));

import {
  applyBookMcdfEdit,
  getBookMcdfEditHistory,
  loadBookMcdfDocument,
  redoBookMcdfEdit,
  undoBookMcdfEdit,
} from "./mcdf-editing";

const hash = "a".repeat(64);
const source = {
  filename: "sample.pdf",
  mimeType: "application/pdf" as const,
  sizeBytes: 128,
  pageCount: 1,
  sha256: hash,
  extraction: "selectable-text" as const,
  mcdfArchiveKey: hash,
  mcdfSchemaVersion: 1 as const,
  importedAt: "2026-12-26T00:00:00.000Z",
};
const archiveBytes = new Uint8Array([1, 2, 3]);
const updatedDocument = { id: "updated-document" } as never;
const archiveContents = {
  document: { id: "source-document", source: { sha256: hash } },
  assets: [{ assetId: "source", bytes: new Uint8Array([4, 5, 6]) }],
  manifest: {},
  archiveBytes,
};

describe("Book Studio MCDF editing persistence", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.loadMcdfArchive.mockResolvedValue(archiveBytes);
    mocks.importMcdfArchive.mockResolvedValue(archiveContents);
    mocks.exportMcdfArchive.mockResolvedValue(new Uint8Array([7, 8, 9]));
    mocks.saveMcdfArchive.mockResolvedValue(undefined);
    mocks.applyPdfEditOperation.mockResolvedValue(updatedDocument);
    mocks.undoPdfEdit.mockResolvedValue(updatedDocument);
    mocks.redoPdfEdit.mockResolvedValue(updatedDocument);
    mocks.getPdfEditHistoryState.mockReturnValue({ canUndo: true, canRedo: false, undoDepth: 1, redoDepth: 0 });
  });

  it("loads the source-preserving archive and checks source identity", async () => {
    const contents = await loadBookMcdfDocument(source);
    expect(mocks.loadMcdfArchive).toHaveBeenCalledWith(hash);
    expect(mocks.importMcdfArchive).toHaveBeenCalledWith(archiveBytes);
    expect(contents).toMatchObject(archiveContents);
    expect(contents.archiveBytes).toEqual(archiveBytes);
  });

  it("applies a typed edit and persists a new archive without replacing original asset bytes", async () => {
    const operation = {
      type: "set-element-bounds" as const,
      elementId: "text-1",
      bounds: { x: 10, y: 20, width: 100, height: 30 },
    };
    const options = { actor: { kind: "user" as const } };
    const result = await applyBookMcdfEdit(source, operation, options);

    expect(mocks.applyPdfEditOperation).toHaveBeenCalledWith(archiveContents.document, operation, options);
    expect(mocks.exportMcdfArchive).toHaveBeenCalledWith(updatedDocument, archiveContents.assets);
    expect(mocks.saveMcdfArchive).toHaveBeenCalledWith(hash, new Uint8Array([7, 8, 9]), archiveBytes);
    expect(result).toBe(updatedDocument);
  });

  it("persists typed AcroForm field value edits through the MCDF archive", async () => {
    const operation = {
      type: "set-form-value" as const,
      elementId: "form-field-1",
      value: "Grace Hopper",
    };
    const options = { actor: { kind: "user" as const, id: "book-studio" } };
    await applyBookMcdfEdit(source, operation, options);
    expect(mocks.applyPdfEditOperation).toHaveBeenCalledWith(archiveContents.document, operation, options);
    expect(mocks.exportMcdfArchive).toHaveBeenCalledWith(updatedDocument, archiveContents.assets);
    expect(mocks.saveMcdfArchive).toHaveBeenCalledWith(hash, new Uint8Array([7, 8, 9]), archiveBytes);
  });

  it("routes undo and redo through the engine and persists both resulting revisions", async () => {
    const options = { actor: { kind: "agent" as const, id: "book-agent" } };
    await undoBookMcdfEdit(source, options);
    await redoBookMcdfEdit(source, options);
    expect(mocks.undoPdfEdit).toHaveBeenCalledWith(archiveContents.document, options);
    expect(mocks.redoPdfEdit).toHaveBeenCalledWith(archiveContents.document, options);
    expect(mocks.saveMcdfArchive).toHaveBeenCalledTimes(2);
  });

  it("exposes persistent edit-history state to the Book Studio UI", async () => {
    const state = await getBookMcdfEditHistory(source);
    expect(state).toEqual({ canUndo: true, canRedo: false, undoDepth: 1, redoDepth: 0 });
  });

  it("rejects mismatched source keys and missing archives", async () => {
    await expect(loadBookMcdfDocument({ ...source, mcdfArchiveKey: "b".repeat(64) })).rejects.toThrow(/matching source-preserving/);
    mocks.loadMcdfArchive.mockResolvedValueOnce(null);
    await expect(loadBookMcdfDocument(source)).rejects.toThrow(/archive.*missing/i);
  });

  it("rejects an archive whose embedded source hash differs from the manuscript", async () => {
    mocks.importMcdfArchive.mockResolvedValueOnce({
      ...archiveContents,
      document: { id: "wrong-source", source: { sha256: "c".repeat(64) } },
    });
    await expect(loadBookMcdfDocument(source)).rejects.toThrow(/source hash does not match/);
  });
});
