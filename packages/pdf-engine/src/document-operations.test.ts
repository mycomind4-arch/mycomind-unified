import { describe, expect, it } from "vitest";
import {
  MCDF_FORMAT,
  MCDF_SCHEMA_VERSION,
  parsePdfNativeDocument,
  serializePdfNativeDocument,
  validatePdfNativeDocument,
  type PdfNativeDocument,
} from "./document-model.js";
import {
  applyPdfEditOperation,
  applyPdfEditTransaction,
  computePdfNativeDocumentContentSha256,
  getPdfDocumentRevisions,
  getPdfEditHistoryState,
  redoPdfEdit,
  undoPdfEdit,
} from "./document-operations.js";

const sourceHash = "a".repeat(64);
const initialHash = "b".repeat(64);

function fixture(): PdfNativeDocument {
  return {
    format: MCDF_FORMAT,
    schemaVersion: MCDF_SCHEMA_VERSION,
    id: "doc-edit-test",
    metadata: { title: "Original title" },
    source: {
      assetId: "source",
      sha256: sourceHash,
      originalFileName: "sample.pdf",
      importedAt: "2026-12-26T00:00:00.000Z",
      extractionMethod: "native-text",
    },
    assets: [{
      id: "source",
      sha256: sourceHash,
      mimeType: "application/pdf",
      byteLength: 128,
      storageKey: "assets/" + sourceHash,
      role: "source-pdf",
    }],
    pages: [{
      pageNumber: 1,
      geometry: {
        widthPt: 612,
        heightPt: 792,
        rotation: 0,
        mediaBox: { x: 0, y: 0, width: 612, height: 792 },
      },
      elements: [
        {
          id: "text-1",
          type: "text",
          bounds: { x: 72, y: 700, width: 200, height: 24 },
          runs: [{ id: "run-1", text: "Original text", fontSizePt: 12 }],
          semanticNodeId: "paragraph-1",
        },
        {
          id: "field-1",
          type: "form-field",
          name: "customer-name",
          fieldType: "text",
          value: "Alice",
          bounds: { x: 72, y: 650, width: 200, height: 20 },
        },
        {
          id: "checkbox-1",
          type: "form-field",
          name: "accepted",
          fieldType: "checkbox",
          value: false,
          bounds: { x: 72, y: 620, width: 12, height: 12 },
        },
        {
          id: "shape-1",
          type: "shape",
          shape: "rectangle",
          bounds: { x: 72, y: 580, width: 100, height: 40 },
          strokeColor: "#111111",
        },
      ],
    }],
    structure: [{
      id: "root",
      type: "document",
      children: [{ id: "paragraph-1", type: "paragraph", text: "Original text", elementIds: ["text-1"] }],
    }],
    revisions: [{
      id: "rev-import",
      createdAt: "2026-12-26T00:00:00.000Z",
      actor: { kind: "system" },
      summary: "Imported source PDF",
      contentSha256: initialHash,
    }],
    createdAt: "2026-12-26T00:00:00.000Z",
    updatedAt: "2026-12-26T00:00:00.000Z",
  };
}

const actor = { kind: "user" as const, id: "owner" };

describe("MCDF typed edit operations", () => {
  it("changes text and layout with an immutable revision and a reversible history entry", async () => {
    const original = fixture();
    const edited = await applyPdfEditOperation(original, {
      type: "set-text-runs",
      elementId: "text-1",
      runs: [{ id: "run-2", text: "Revised chapter title", fontSizePt: 18, fontWeight: 700 }],
    }, { actor, revisionId: "rev-text", historyEntryId: "edit-text", createdAt: "2026-12-26T00:01:00.000Z" });

    const text = edited.pages[0].elements[0];
    expect(text.type).toBe("text");
    if (text.type === "text") expect(text.runs[0].text).toBe("Revised chapter title");
    expect(edited.structure[0].children?.[0].text).toBe("Revised chapter title");
    expect(edited.revisions).toHaveLength(2);
    expect(edited.revisions[1].parentRevisionId).toBe("rev-import");
    expect(edited.revisions[1].contentSha256).toBe(await computePdfNativeDocumentContentSha256(edited));
    expect(getPdfEditHistoryState(edited)).toMatchObject({ canUndo: true, canRedo: false, undoDepth: 1, redoDepth: 0 });

    const undone = await undoPdfEdit(edited, { actor, revisionId: "rev-undo", createdAt: "2026-12-26T00:02:00.000Z" });
    const restored = undone.pages[0].elements[0];
    expect(restored.type).toBe("text");
    if (restored.type === "text") expect(restored.runs[0].text).toBe("Original text");
    expect(undone.structure[0].children?.[0].text).toBe("Original text");
    expect(getPdfEditHistoryState(undone)).toMatchObject({ canUndo: false, canRedo: true, undoDepth: 0, redoDepth: 1 });

    const redone = await redoPdfEdit(undone, { actor, revisionId: "rev-redo", createdAt: "2026-12-26T00:03:00.000Z" });
    const redoneText = redone.pages[0].elements[0];
    expect(redoneText.type).toBe("text");
    if (redoneText.type === "text") expect(redoneText.runs[0].text).toBe("Revised chapter title");
    expect(getPdfEditHistoryState(redone)).toMatchObject({ canUndo: true, canRedo: false, undoDepth: 1, redoDepth: 0 });
    expect(getPdfDocumentRevisions(redone).map((revision) => revision.id)).toEqual(["rev-import", "rev-text", "rev-undo", "rev-redo"]);
    expect(validatePdfNativeDocument(redone).valid).toBe(true);
  });

  it("supports bounds, alignment, line height and z-order edits", async () => {
    let document = fixture();
    document = await applyPdfEditOperation(document, {
      type: "set-element-bounds",
      elementId: "text-1",
      bounds: { x: 80, y: 680, width: 300, height: 40 },
    }, { actor, revisionId: "rev-bounds" });
    document = await applyPdfEditOperation(document, {
      type: "set-text-layout",
      elementId: "text-1",
      alignment: "center",
      lineHeight: 1.4,
    }, { actor, revisionId: "rev-layout" });
    document = await applyPdfEditOperation(document, {
      type: "set-element-z-index",
      elementId: "text-1",
      zIndex: 12,
    }, { actor, revisionId: "rev-z" });

    const element = document.pages[0].elements[0];
    expect(element.bounds).toEqual({ x: 80, y: 680, width: 300, height: 40 });
    expect(element.zIndex).toBe(12);
    expect(element.type).toBe("text");
    if (element.type === "text") expect(element).toMatchObject({ alignment: "center", lineHeight: 1.4 });
    expect(document.revisions.map((revision) => revision.parentRevisionId)).toEqual([undefined, "rev-import", "rev-bounds", "rev-layout"]);
  });

  it("replaces supported page elements and keeps semantic references valid", async () => {
    const original = fixture();
    const replaced = await applyPdfEditOperation(original, {
      type: "replace-element",
      elementId: "shape-1",
      replacement: {
        id: "shape-1",
        type: "shape",
        shape: "ellipse",
        bounds: { x: 90, y: 570, width: 80, height: 50 },
        fillColor: "#336699",
      },
    }, { actor, revisionId: "rev-replace" });
    expect(replaced.pages[0].elements[3]).toMatchObject({ type: "shape", shape: "ellipse", fillColor: "#336699" });
    const undone = await undoPdfEdit(replaced, { actor, revisionId: "rev-replace-undo" });
    expect(undone.pages[0].elements[3]).toMatchObject({ type: "shape", shape: "rectangle", strokeColor: "#111111" });
  });

  it("updates page geometry, metadata and form fields while enforcing field value types", async () => {
    let document = fixture();
    document = await applyPdfEditOperation(document, {
      type: "set-page-geometry",
      pageNumber: 1,
      geometry: {
        widthPt: 792,
        heightPt: 612,
        rotation: 90,
        mediaBox: { x: 0, y: 0, width: 792, height: 612 },
      },
    }, { actor, revisionId: "rev-page" });
    document = await applyPdfEditOperation(document, {
      type: "set-metadata",
      metadata: { title: "Updated title", author: "Owner" },
    }, { actor, revisionId: "rev-meta" });
    document = await applyPdfEditOperation(document, {
      type: "set-form-value",
      elementId: "field-1",
      value: "Bob",
    }, { actor, revisionId: "rev-field" });
    document = await applyPdfEditOperation(document, {
      type: "set-form-value",
      elementId: "checkbox-1",
      value: true,
    }, { actor, revisionId: "rev-checkbox" });

    expect(document.pages[0].geometry.rotation).toBe(90);
    expect(document.metadata).toEqual({ title: "Updated title", author: "Owner" });
    expect(document.pages[0].elements[1]).toMatchObject({ type: "form-field", value: "Bob" });
    expect(document.pages[0].elements[2]).toMatchObject({ type: "form-field", value: true });
    await expect(applyPdfEditOperation(document, {
      type: "set-form-value",
      elementId: "checkbox-1",
      value: "yes",
    }, { actor })).rejects.toThrow(/must be boolean/);
  });


  it("inserts and removes page elements with reversible identity and ordering", async () => {
    const original = fixture();
    const inserted = await applyPdfEditOperation(original, {
      type: "insert-element",
      pageNumber: 1,
      index: 1,
      element: {
        id: "annotation-new",
        type: "annotation",
        subtype: "note",
        contents: "Review this passage",
        bounds: { x: 90, y: 540, width: 120, height: 24 },
      },
    }, { actor, revisionId: "rev-insert" });
    expect(inserted.pages[0].elements[1]).toMatchObject({ id: "annotation-new", type: "annotation", subtype: "note" });
    const removed = await applyPdfEditOperation(inserted, {
      type: "remove-element",
      elementId: "annotation-new",
    }, { actor, revisionId: "rev-remove" });
    expect(removed.pages[0].elements.some((element) => element.id === "annotation-new")).toBe(false);
    const undone = await undoPdfEdit(removed, { actor, revisionId: "rev-remove-undo" });
    expect(undone.pages[0].elements[1]).toMatchObject({ id: "annotation-new", type: "annotation" });
    const insertUndone = await undoPdfEdit(undone, { actor, revisionId: "rev-insert-undo" });
    expect(insertUndone.pages[0].elements.some((element) => element.id === "annotation-new")).toBe(false);
  });

  it("rejects stale snapshots and does not expose partial transaction results", async () => {
    const original = fixture();
    const expected = await computePdfNativeDocumentContentSha256(original);
    const changed = await applyPdfEditOperation(original, {
      type: "set-metadata",
      metadata: { title: "Concurrent update" },
    }, { actor, revisionId: "rev-concurrent" });
    await expect(applyPdfEditOperation(changed, {
      type: "set-element-bounds",
      elementId: "text-1",
      bounds: { x: 80, y: 680, width: 200, height: 30 },
    }, { actor, expectedContentSha256: expected })).rejects.toThrow(/edit conflict/);

    await expect(applyPdfEditTransaction(original, [
      { type: "set-metadata", metadata: { title: "Temporary" } },
      { type: "remove-element", elementId: "missing-element" },
    ], { actor })).rejects.toThrow(/not found/);
    expect(original.metadata.title).toBe("Original title");
    expect(original.revisions).toHaveLength(1);
  });

  it("persists undo and redo stacks through MCDF serialization", async () => {
    const edited = await applyPdfEditOperation(fixture(), {
      type: "set-element-bounds",
      elementId: "text-1",
      bounds: { x: 100, y: 600, width: 250, height: 30 },
    }, { actor, revisionId: "rev-persist", historyEntryId: "edit-persist" });
    const restored = parsePdfNativeDocument(serializePdfNativeDocument(edited));
    expect(restored.editHistory?.undoStack).toHaveLength(1);
    const undone = await undoPdfEdit(restored, { actor, revisionId: "rev-persist-undo" });
    const redone = await redoPdfEdit(undone, { actor, revisionId: "rev-persist-redo" });
    expect(redone.pages[0].elements[0].bounds).toEqual({ x: 100, y: 600, width: 250, height: 30 });
  });

  it("rejects undo after an out-of-band content change instead of overwriting it", async () => {
    const edited = await applyPdfEditOperation(fixture(), {
      type: "set-text-runs",
      elementId: "text-1",
      runs: [{ id: "run-2", text: "Edited" }],
    }, { actor, revisionId: "rev-stale" });
    const externallyChanged = structuredClone(edited);
    externallyChanged.metadata.title = "Changed elsewhere";
    await expect(undoPdfEdit(externallyChanged, { actor })).rejects.toThrow(/changed outside/);
  });

  it("clears redo history after a new edit and enforces bounded history", async () => {
    const first = await applyPdfEditOperation(fixture(), {
      type: "set-element-bounds",
      elementId: "text-1",
      bounds: { x: 80, y: 690, width: 220, height: 24 },
    }, { actor, revisionId: "rev-one", historyLimit: 2 });
    const undone = await undoPdfEdit(first, { actor, revisionId: "rev-one-undo", historyLimit: 2 });
    const branched = await applyPdfEditOperation(undone, {
      type: "set-text-layout",
      elementId: "text-1",
      alignment: "right",
    }, { actor, revisionId: "rev-branch", historyLimit: 2 });
    expect(getPdfEditHistoryState(branched)).toMatchObject({ canUndo: true, canRedo: false, undoDepth: 1, redoDepth: 0 });
    await expect(redoPdfEdit(branched, { actor })).rejects.toThrow(/nothing|no MCDF edits to redo/i);
  });

  it("rejects malformed persisted operation history", () => {
    const document = fixture() as PdfNativeDocument & { editHistory?: unknown };
    document.editHistory = {
      version: 1,
      undoStack: [{
        id: "broken",
        revisionId: "missing-revision",
        beforeContentSha256: "bad",
        afterContentSha256: "bad",
        operation: { type: "delete-everything" },
        inverseOperation: { type: "delete-everything" },
      }],
      redoStack: [],
    };
    expect(validatePdfNativeDocument(document).valid).toBe(false);
  });
});
