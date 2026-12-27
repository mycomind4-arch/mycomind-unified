import {
  validatePdfNativeDocument,
  type PdfDocumentRevision,
  type PdfEditHistory,
  type PdfEditHistoryEntry,
  type PdfEditOperation,
  type PdfNativeDocument,
  type PdfPageElement,
  type PdfTextRun,
} from "./document-model.js";

export interface PdfEditActor {
  kind: "user" | "agent" | "system";
  id?: string;
}

export interface PdfEditOptions {
  actor: PdfEditActor;
  /** Optimistic concurrency guard. Rejects edits based on a stale MCDF snapshot. */
  expectedContentSha256?: string;
  createdAt?: string;
  revisionId?: string;
  historyEntryId?: string;
  summary?: string;
  historyLimit?: number;
}

export interface PdfEditHistoryState {
  canUndo: boolean;
  canRedo: boolean;
  undoDepth: number;
  redoDepth: number;
  latestRevisionId?: string;
}

const DEFAULT_HISTORY_LIMIT = 100;

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function stableValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return Object.fromEntries(
      Object.keys(record).filter((key) => record[key] !== undefined).sort().map((key) => [key, stableValue(record[key])]),
    );
  }
  return value;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function makeId(prefix: string): string {
  const uuid = globalThis.crypto?.randomUUID?.();
  if (!uuid) throw new Error("Secure random UUID generation is unavailable in this runtime.");
  return prefix + "-" + uuid;
}

function getHistory(document: PdfNativeDocument): PdfEditHistory {
  return clone(document.editHistory ?? { version: 1, undoStack: [], redoStack: [] });
}

function findElement(document: PdfNativeDocument, elementId: string): { pageNumber: number; element: PdfPageElement } {
  for (const page of document.pages) {
    const element = page.elements.find((candidate) => candidate.id === elementId);
    if (element) return { pageNumber: page.pageNumber, element };
  }
  throw new Error("MCDF page element not found: " + elementId);
}

function requireTextElement(document: PdfNativeDocument, elementId: string): Extract<PdfPageElement, { type: "text" }> {
  const { element } = findElement(document, elementId);
  if (element.type !== "text") throw new Error("MCDF element is not editable text: " + elementId);
  return element;
}

function requireFormField(document: PdfNativeDocument, elementId: string): Extract<PdfPageElement, { type: "form-field" }> {
  const { element } = findElement(document, elementId);
  if (element.type !== "form-field") throw new Error("MCDF element is not a form field: " + elementId);
  return element;
}

function findStructureNode(
  nodes: PdfNativeDocument["structure"],
  nodeId: string,
): PdfNativeDocument["structure"][number] | undefined {
  for (const node of nodes) {
    if (node.id === nodeId) return node;
    const nested = node.children ? findStructureNode(node.children, nodeId) : undefined;
    if (nested) return nested;
  }
  return undefined;
}

function updateStructureElementReferences(
  nodes: PdfNativeDocument["structure"],
  elementId: string,
  semanticNodeId?: string,
  textContent?: string,
): void {
  for (const node of nodes) {
    if (node.elementIds) {
      node.elementIds = node.elementIds.filter((id) => id !== elementId);
    }
    if (node.id === semanticNodeId) {
      node.elementIds ??= [];
      if (!node.elementIds.includes(elementId)) node.elementIds.push(elementId);
      if (textContent !== undefined) node.text = textContent;
    }
    if (node.children) updateStructureElementReferences(node.children, elementId, semanticNodeId, textContent);
  }
}

function applyToContent(document: PdfNativeDocument, operation: PdfEditOperation): { document: PdfNativeDocument; inverse: PdfEditOperation } {
  const next = clone(document);
  switch (operation.type) {
    case "set-text-runs": {
      const target = requireTextElement(next, operation.elementId);
      const inverse: PdfEditOperation = { type: "set-text-runs", elementId: operation.elementId, runs: clone(target.runs) };
      target.runs = clone(operation.runs);
      if (target.semanticNodeId) {
        updateStructureElementReferences(next.structure, target.id, target.semanticNodeId, target.runs.map((run) => run.text).join(""));
      }
      return { document: next, inverse };
    }
    case "set-element-bounds": {
      const target = findElement(next, operation.elementId).element;
      const inverse: PdfEditOperation = { type: "set-element-bounds", elementId: operation.elementId, bounds: clone(target.bounds) };
      target.bounds = clone(operation.bounds);
      return { document: next, inverse };
    }
    case "insert-element": {
      const page = next.pages.find((candidate) => candidate.pageNumber === operation.pageNumber);
      if (!page) throw new Error("MCDF page not found: " + operation.pageNumber);
      if (next.pages.some((candidate) => candidate.elements.some((element) => element.id === operation.element.id))) {
        throw new Error("MCDF element ID already exists: " + operation.element.id);
      }
      const index = operation.index ?? page.elements.length;
      if (!Number.isInteger(index) || index < 0 || index > page.elements.length) throw new Error("MCDF element insertion index is out of range.");
      page.elements.splice(index, 0, clone(operation.element));
      const textContent = operation.element.type === "text" ? operation.element.runs.map((run) => run.text).join("") : undefined;
      updateStructureElementReferences(next.structure, operation.element.id, operation.element.semanticNodeId, textContent);
      return { document: next, inverse: { type: "remove-element", elementId: operation.element.id } };
    }
    case "remove-element": {
      const location = findElement(next, operation.elementId);
      const page = next.pages.find((candidate) => candidate.pageNumber === location.pageNumber)!;
      const index = page.elements.findIndex((candidate) => candidate.id === operation.elementId);
      page.elements.splice(index, 1);
      updateStructureElementReferences(next.structure, operation.elementId);
      return {
        document: next,
        inverse: { type: "insert-element", pageNumber: location.pageNumber, index, element: clone(location.element) },
      };
    }
    case "replace-element": {
      const location = findElement(next, operation.elementId);
      if (operation.replacement.id !== operation.elementId) throw new Error("Replacement element ID must match the target element ID.");
      const page = next.pages.find((candidate) => candidate.pageNumber === location.pageNumber)!;
      const index = page.elements.findIndex((candidate) => candidate.id === operation.elementId);
      const inverse: PdfEditOperation = {
        type: "replace-element",
        elementId: operation.elementId,
        replacement: clone(location.element),
      };
      page.elements[index] = clone(operation.replacement);
      const textContent = operation.replacement.type === "text"
        ? operation.replacement.runs.map((run) => run.text).join("")
        : undefined;
      updateStructureElementReferences(next.structure, operation.elementId, operation.replacement.semanticNodeId, textContent);
      return { document: next, inverse };
    }
    case "set-text-layout": {
      const target = requireTextElement(next, operation.elementId);
      const inverse: PdfEditOperation = {
        type: "set-text-layout",
        elementId: operation.elementId,
        alignment: target.alignment ?? null,
        lineHeight: target.lineHeight ?? null,
      };
      if (operation.alignment !== undefined) {
        if (operation.alignment === null) delete target.alignment;
        else target.alignment = operation.alignment;
      }
      if (operation.lineHeight !== undefined) {
        if (operation.lineHeight === null) delete target.lineHeight;
        else target.lineHeight = operation.lineHeight;
      }
      return { document: next, inverse };
    }
    case "set-element-z-index": {
      const target = findElement(next, operation.elementId).element;
      const inverse: PdfEditOperation = { type: "set-element-z-index", elementId: operation.elementId, zIndex: target.zIndex ?? null };
      if (operation.zIndex === null) delete target.zIndex;
      else target.zIndex = operation.zIndex;
      return { document: next, inverse };
    }
    case "set-form-value": {
      const target = requireFormField(next, operation.elementId);
      if (operation.value !== null) {
        if (target.fieldType === "checkbox" && typeof operation.value !== "boolean") {
          throw new Error("Checkbox form values must be boolean.");
        }
        if (target.fieldType !== "checkbox" && typeof operation.value !== "string") {
          throw new Error("Non-checkbox form values must be strings.");
        }
      }
      const inverse: PdfEditOperation = {
        type: "set-form-value",
        elementId: operation.elementId,
        value: target.value ?? null,
      };
      if (operation.value === null) delete target.value;
      else target.value = operation.value;
      return { document: next, inverse };
    }
    case "set-page-geometry": {
      const page = next.pages.find((candidate) => candidate.pageNumber === operation.pageNumber);
      if (!page) throw new Error("MCDF page not found: " + operation.pageNumber);
      const inverse: PdfEditOperation = {
        type: "set-page-geometry",
        pageNumber: operation.pageNumber,
        geometry: clone(page.geometry),
      };
      page.geometry = clone(operation.geometry);
      return { document: next, inverse };
    }
    case "set-metadata": {
      const inverse: PdfEditOperation = { type: "set-metadata", metadata: clone(next.metadata) };
      next.metadata = clone(operation.metadata);
      return { document: next, inverse };
    }
    default: {
      const exhaustive: never = operation;
      throw new Error("Unsupported MCDF edit operation: " + String((exhaustive as { type?: string }).type));
    }
  }
}

export async function computePdfNativeDocumentContentSha256(document: PdfNativeDocument): Promise<string> {
  const { revisions: _revisions, editHistory: _editHistory, updatedAt: _updatedAt, ...content } = document;
  const serialized = JSON.stringify(stableValue(content));
  const digest = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(serialized));
  return bytesToHex(new Uint8Array(digest));
}

function operationDescription(operation: PdfEditOperation): string {
  switch (operation.type) {
    case "set-text-runs": return "Update text content";
    case "set-element-bounds": return "Change element layout";
    case "insert-element": return "Insert page element";
    case "remove-element": return "Remove page element";
    case "replace-element": return "Replace page element";
    case "set-text-layout": return "Change text layout";
    case "set-element-z-index": return "Change element stacking order";
    case "set-form-value": return "Update form field";
    case "set-page-geometry": return "Change page geometry";
    case "set-metadata": return "Update document metadata";
  }
}

async function commitEdit(
  changed: PdfNativeDocument,
  history: PdfEditHistory,
  options: PdfEditOptions,
): Promise<PdfNativeDocument> {
  const createdAt = options.createdAt ?? new Date().toISOString();
  if (Number.isNaN(Date.parse(createdAt))) throw new Error("Edit timestamp must be a valid date.");
  const revisionId = options.revisionId ?? makeId("revision");
  if (changed.revisions.some((revision) => revision.id === revisionId)) throw new Error("Revision ID already exists: " + revisionId);
  const parentRevisionId = changed.revisions.at(-1)?.id;
  const revision: PdfDocumentRevision = {
    id: revisionId,
    ...(parentRevisionId ? { parentRevisionId } : {}),
    createdAt,
    actor: clone(options.actor),
    summary: options.summary ?? "Edit MCDF document",
    contentSha256: await computePdfNativeDocumentContentSha256(changed),
  };
  const next: PdfNativeDocument = {
    ...changed,
    revisions: [...changed.revisions, revision],
    editHistory: history,
    updatedAt: createdAt,
  };
  const validation = validatePdfNativeDocument(next);
  if (!validation.valid) {
    throw new Error("MCDF edit would create an invalid document: " + validation.errors.map((error) => error.path + " " + error.message).join("; "));
  }
  return next;
}

function assertValidDocument(document: PdfNativeDocument): void {
  const validation = validatePdfNativeDocument(document);
  if (!validation.valid) throw new Error("Cannot edit invalid MCDF: " + validation.errors.map((error) => error.path + " " + error.message).join("; "));
}

function boundedStack<T>(items: T[], limit: number): T[] {
  return items.slice(Math.max(0, items.length - limit));
}

function resolveHistoryLimit(options: PdfEditOptions): number {
  const limit = options.historyLimit ?? DEFAULT_HISTORY_LIMIT;
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new Error("MCDF historyLimit must be an integer between 1 and 100.");
  return limit;
}

export async function applyPdfEditOperation(
  document: PdfNativeDocument,
  operation: PdfEditOperation,
  options: PdfEditOptions,
): Promise<PdfNativeDocument> {
  assertValidDocument(document);
  if (!options?.actor || !["user", "agent", "system"].includes(options.actor.kind)) throw new Error("A valid edit actor is required.");
  const historyLimit = resolveHistoryLimit(options);
  const beforeContentSha256 = await computePdfNativeDocumentContentSha256(document);
  if (options.expectedContentSha256 && options.expectedContentSha256.toLowerCase() !== beforeContentSha256.toLowerCase()) {
    throw new Error("MCDF edit conflict: the document changed since this edit was prepared. Reload before applying it.");
  }
  const applied = applyToContent(document, operation);
  const afterContentSha256 = await computePdfNativeDocumentContentSha256(applied.document);
  const revisionId = options.revisionId ?? makeId("revision");
  const entry: PdfEditHistoryEntry = {
    id: options.historyEntryId ?? makeId("edit"),
    revisionId,
    beforeContentSha256,
    afterContentSha256,
    operation: clone(operation),
    inverseOperation: applied.inverse,
  };
  const history = getHistory(document);
  history.undoStack = boundedStack([...history.undoStack, entry], historyLimit);
  history.redoStack = [];
  return commitEdit(applied.document, history, {
    ...options,
    revisionId,
    summary: options.summary ?? operationDescription(operation),
  });
}

/** Apply a sequence as one caller-visible transaction. If any operation fails, no partial document is returned or persisted. */
export async function applyPdfEditTransaction(
  document: PdfNativeDocument,
  operations: readonly PdfEditOperation[],
  options: PdfEditOptions,
): Promise<PdfNativeDocument> {
  if (operations.length === 0) throw new Error("An MCDF edit transaction requires at least one operation.");
  let working = document;
  for (let index = 0; index < operations.length; index += 1) {
    working = await applyPdfEditOperation(working, operations[index], {
      ...options,
      expectedContentSha256: index === 0 ? options.expectedContentSha256 : undefined,
      revisionId: index === 0 ? options.revisionId : undefined,
      historyEntryId: undefined,
      summary: options.summary ? options.summary + " (" + (index + 1) + "/" + operations.length + ")" : undefined,
    });
  }
  return working;
}

export async function undoPdfEdit(
  document: PdfNativeDocument,
  options: PdfEditOptions,
): Promise<PdfNativeDocument> {
  assertValidDocument(document);
  const history = getHistory(document);
  const entry = history.undoStack.at(-1);
  if (!entry) throw new Error("There are no MCDF edits to undo.");
  const currentHash = await computePdfNativeDocumentContentSha256(document);
  if (currentHash !== entry.afterContentSha256) throw new Error("Cannot undo: document content changed outside the recorded edit history.");
  const applied = applyToContent(document, entry.inverseOperation);
  const restoredHash = await computePdfNativeDocumentContentSha256(applied.document);
  if (restoredHash !== entry.beforeContentSha256) throw new Error("Cannot undo: inverse operation did not restore the recorded prior content.");
  history.undoStack = history.undoStack.slice(0, -1);
  history.redoStack = boundedStack([...history.redoStack, entry], resolveHistoryLimit(options));
  return commitEdit(applied.document, history, {
    ...options,
    summary: options.summary ?? "Undo: " + operationDescription(entry.operation),
  });
}

export async function redoPdfEdit(
  document: PdfNativeDocument,
  options: PdfEditOptions,
): Promise<PdfNativeDocument> {
  assertValidDocument(document);
  const history = getHistory(document);
  const entry = history.redoStack.at(-1);
  if (!entry) throw new Error("There are no MCDF edits to redo.");
  const currentHash = await computePdfNativeDocumentContentSha256(document);
  if (currentHash !== entry.beforeContentSha256) throw new Error("Cannot redo: document content changed outside the recorded edit history.");
  const applied = applyToContent(document, entry.operation);
  const restoredHash = await computePdfNativeDocumentContentSha256(applied.document);
  if (restoredHash !== entry.afterContentSha256) throw new Error("Cannot redo: operation did not restore the recorded edited content.");
  history.redoStack = history.redoStack.slice(0, -1);
  history.undoStack = boundedStack([...history.undoStack, entry], resolveHistoryLimit(options));
  return commitEdit(applied.document, history, {
    ...options,
    summary: options.summary ?? "Redo: " + operationDescription(entry.operation),
  });
}

export function getPdfEditHistoryState(document: PdfNativeDocument): PdfEditHistoryState {
  const history = document.editHistory;
  return {
    canUndo: Boolean(history?.undoStack.length),
    canRedo: Boolean(history?.redoStack.length),
    undoDepth: history?.undoStack.length ?? 0,
    redoDepth: history?.redoStack.length ?? 0,
    latestRevisionId: document.revisions.at(-1)?.id,
  };
}

export function getPdfDocumentRevisions(document: PdfNativeDocument): PdfDocumentRevision[] {
  return clone(document.revisions);
}

export function createTextRuns(text: string, previousRuns?: PdfTextRun[]): PdfTextRun[] {
  const previous = previousRuns?.[0];
  return [{
    id: makeId("run"),
    text,
    ...(previous?.fontFamily ? { fontFamily: previous.fontFamily } : {}),
    ...(previous?.fontAssetId ? { fontAssetId: previous.fontAssetId } : {}),
    ...(previous?.fontSizePt ? { fontSizePt: previous.fontSizePt } : {}),
    ...(previous?.fontWeight ? { fontWeight: previous.fontWeight } : {}),
    ...(previous?.italic !== undefined ? { italic: previous.italic } : {}),
    ...(previous?.color ? { color: previous.color } : {}),
    ...(previous?.characterSpacingPt !== undefined ? { characterSpacingPt: previous.characterSpacingPt } : {}),
  }];
}
