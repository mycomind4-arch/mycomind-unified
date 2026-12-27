/**
 * MycoMind Document Format (MCDF) v1 — canonical, PDF-first editable document model.
 *
 * This is a structured editing model, not a PDF byte editor. The exact source PDF
 * remains an immutable asset; unsupported PDF objects can be preserved by reference
 * until a dedicated renderer/editor supports them.
 */

export const MCDF_FORMAT = "com.mycomind.mcdf" as const;
export const MCDF_SCHEMA_VERSION = 1 as const;

export type PdfAssetRole = "source-pdf" | "image" | "font" | "attachment" | "opaque-object";

export interface PdfAssetRef {
  id: string;
  sha256: string;
  mimeType: string;
  byteLength: number;
  storageKey: string;
  role: PdfAssetRole;
}

export interface PdfRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PdfPageGeometry {
  widthPt: number;
  heightPt: number;
  rotation: 0 | 90 | 180 | 270;
  mediaBox: PdfRect;
  cropBox?: PdfRect;
  trimBox?: PdfRect;
  bleedBox?: PdfRect;
  artBox?: PdfRect;
}

export interface PdfSourceAnchor {
  assetId: string;
  pageNumber: number;
  bounds?: PdfRect;
  objectRef?: string;
  textStart?: number;
  textEnd?: number;
}

export interface PdfTextRun {
  id: string;
  text: string;
  fontFamily?: string;
  fontAssetId?: string;
  fontSizePt?: number;
  fontWeight?: number;
  italic?: boolean;
  color?: string;
  characterSpacingPt?: number;
}

export interface PdfElementBase {
  id: string;
  bounds: PdfRect;
  zIndex?: number;
  source?: PdfSourceAnchor;
  semanticNodeId?: string;
}

export type PdfPathCommand =
  | { op: "moveTo" | "lineTo"; x: number; y: number }
  | { op: "curveTo"; x1: number; y1: number; x2: number; y2: number; x: number; y: number }
  | { op: "closePath" };

export type PdfPageElement =
  | (PdfElementBase & { type: "text"; runs: PdfTextRun[]; sourceText?: string; alignment?: "left" | "center" | "right" | "justify"; lineHeight?: number })
  | (PdfElementBase & { type: "image"; assetId: string; altText?: string; fit?: "contain" | "cover" | "stretch" })
  | (PdfElementBase & { type: "path"; commands: PdfPathCommand[]; fillColor?: string; strokeColor?: string; strokeWidthPt?: number })
  | (PdfElementBase & { type: "shape"; shape: "rectangle" | "ellipse" | "line"; fillColor?: string; strokeColor?: string; strokeWidthPt?: number })
  | (PdfElementBase & { type: "form-field"; name: string; fieldType: "text" | "checkbox" | "radio" | "dropdown" | "list"; value?: string | boolean; options?: string[]; required?: boolean; readOnly?: boolean })
  | (PdfElementBase & { type: "annotation"; subtype: "highlight" | "underline" | "strikeout" | "note" | "free-text" | "ink" | "stamp" | "link"; contents?: string; author?: string; createdAt?: string; color?: string })
  | (PdfElementBase & { type: "preserved-object"; objectType: string; objectRef: string; assetId?: string; preservationNote?: string });

export type PdfStructureNodeType =
  | "document" | "section" | "heading" | "paragraph" | "list" | "list-item"
  | "table" | "table-row" | "table-cell" | "figure" | "caption" | "footnote"
  | "header" | "footer" | "other";

export interface PdfStructureNode {
  id: string;
  type: PdfStructureNodeType;
  title?: string;
  text?: string;
  elementIds?: string[];
  source?: PdfSourceAnchor;
  children?: PdfStructureNode[];
}

export interface PdfDocumentRevision {
  id: string;
  parentRevisionId?: string;
  createdAt: string;
  actor: { kind: "user" | "agent" | "system"; id?: string };
  summary: string;
  contentSha256: string;
}

export type PdfEditOperation =
  | { type: "set-text-runs"; elementId: string; runs: PdfTextRun[] }
  | { type: "set-element-bounds"; elementId: string; bounds: PdfRect }
  | { type: "insert-element"; pageNumber: number; element: PdfPageElement; index?: number }
  | { type: "remove-element"; elementId: string }
  | { type: "replace-element"; elementId: string; replacement: PdfPageElement }
  | { type: "set-text-layout"; elementId: string; alignment?: "left" | "center" | "right" | "justify" | null; lineHeight?: number | null }
  | { type: "set-element-z-index"; elementId: string; zIndex: number | null }
  | { type: "set-form-value"; elementId: string; value: string | boolean | null }
  | { type: "set-page-geometry"; pageNumber: number; geometry: PdfPageGeometry }
  | { type: "set-metadata"; metadata: PdfNativeDocument["metadata"] };

export interface PdfEditHistoryEntry {
  id: string;
  revisionId: string;
  beforeContentSha256: string;
  afterContentSha256: string;
  operation: PdfEditOperation;
  inverseOperation: PdfEditOperation;
}

export interface PdfEditHistory {
  version: 1;
  undoStack: PdfEditHistoryEntry[];
  redoStack: PdfEditHistoryEntry[];
}

export interface PdfNativeDocument {
  format: typeof MCDF_FORMAT;
  schemaVersion: typeof MCDF_SCHEMA_VERSION;
  id: string;
  metadata: {
    title?: string;
    author?: string;
    subject?: string;
    language?: string;
    keywords?: string[];
  };
  source: {
    assetId: string;
    sha256: string;
    originalFileName: string;
    importedAt: string;
    extractionMethod: "native-text" | "ocr" | "mixed" | "unknown";
  };
  assets: PdfAssetRef[];
  pages: Array<{
    pageNumber: number;
    geometry: PdfPageGeometry;
    elements: PdfPageElement[];
  }>;
  structure: PdfStructureNode[];
  revisions: PdfDocumentRevision[];
  editHistory?: PdfEditHistory;
  createdAt: string;
  updatedAt: string;
}

export interface PdfNativeDocumentValidation {
  valid: boolean;
  errors: Array<{ path: string; message: string }>;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isString = (value: unknown): value is string => typeof value === "string" && value.trim().length > 0;
const isFiniteNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const isSha256 = (value: unknown): value is string => typeof value === "string" && /^[a-f0-9]{64}$/i.test(value);
const isTimestamp = (value: unknown): value is string => isString(value) && !Number.isNaN(Date.parse(value));
const ASSET_ROLES = ["source-pdf", "image", "font", "attachment", "opaque-object"] as const;
const STRUCTURE_TYPES: readonly string[] = [
  "document", "section", "heading", "paragraph", "list", "list-item", "table", "table-row",
  "table-cell", "figure", "caption", "footnote", "header", "footer", "other",
];
const ANNOTATION_TYPES: readonly string[] = ["highlight", "underline", "strikeout", "note", "free-text", "ink", "stamp", "link"];
const FORM_TYPES: readonly string[] = ["text", "checkbox", "radio", "dropdown", "list"];
const ELEMENT_TYPES: readonly string[] = ["text", "image", "path", "shape", "form-field", "annotation", "preserved-object"];

function addError(errors: PdfNativeDocumentValidation["errors"], path: string, message: string): void {
  errors.push({ path, message });
}

function validateRect(value: unknown, path: string, errors: PdfNativeDocumentValidation["errors"]): void {
  if (!isRecord(value)) { addError(errors, path, "Expected a rectangle."); return; }
  for (const key of ["x", "y", "width", "height"] as const) {
    if (!isFiniteNumber(value[key])) addError(errors, path + "." + key, "Expected a finite number.");
  }
  if (isFiniteNumber(value.width) && value.width <= 0) addError(errors, path + ".width", "Width must be greater than zero.");
  if (isFiniteNumber(value.height) && value.height <= 0) addError(errors, path + ".height", "Height must be greater than zero.");
}

function validateOptionalString(record: Record<string, unknown>, key: string, path: string, errors: PdfNativeDocumentValidation["errors"]): void {
  if (record[key] !== undefined && !isString(record[key])) addError(errors, path + "." + key, "Expected a non-empty string when provided.");
}

function validateColor(value: unknown, path: string, errors: PdfNativeDocumentValidation["errors"]): void {
  if (value === undefined) return;
  if (!isString(value) || value.length > 64 || /[;{}<>]/.test(value)) addError(errors, path, "Expected a bounded color token.");
}

function validateSourceAnchor(
  value: unknown,
  path: string,
  assetRoles: Map<string, string>,
  pageNumbers: Set<number>,
  errors: PdfNativeDocumentValidation["errors"],
): void {
  if (!isRecord(value)) { addError(errors, path, "Expected a source anchor."); return; }
  if (!isString(value.assetId) || assetRoles.get(value.assetId) !== "source-pdf") {
    addError(errors, path + ".assetId", "Source anchors must reference the immutable original PDF asset.");
  }
  if (!Number.isInteger(value.pageNumber) || !pageNumbers.has(Number(value.pageNumber))) {
    addError(errors, path + ".pageNumber", "Source page does not exist in the source document.");
  }
  if (value.bounds !== undefined) validateRect(value.bounds, path + ".bounds", errors);
  if (value.objectRef !== undefined && !isString(value.objectRef)) addError(errors, path + ".objectRef", "Expected a source object reference.");
  if (value.textStart !== undefined && (!Number.isInteger(value.textStart) || Number(value.textStart) < 0)) {
    addError(errors, path + ".textStart", "Expected a non-negative character offset.");
  }
  if (value.textEnd !== undefined && (
    !Number.isInteger(value.textEnd) || Number(value.textEnd) < 0 ||
    (Number.isInteger(value.textStart) && Number(value.textEnd) < Number(value.textStart))
  )) addError(errors, path + ".textEnd", "Expected an offset at or after textStart.");
}

function validatePathCommands(value: unknown, path: string, errors: PdfNativeDocumentValidation["errors"]): void {
  if (!Array.isArray(value) || value.length === 0 || value.length > 100_000) {
    addError(errors, path, "Path commands must contain between 1 and 100000 commands.");
    return;
  }
  let hasCurrentPoint = false;
  value.forEach((raw, index) => {
    const commandPath = path + "[" + index + "]";
    if (!isRecord(raw) || !isString(raw.op)) { addError(errors, commandPath, "Expected a path command."); return; }
    if (raw.op === "closePath") {
      if (!hasCurrentPoint) addError(errors, commandPath, "closePath requires an open subpath.");
      hasCurrentPoint = false;
      return;
    }
    if (raw.op === "moveTo" || raw.op === "lineTo") {
      if (!isFiniteNumber(raw.x) || !isFiniteNumber(raw.y)) addError(errors, commandPath, "Path coordinates must be finite numbers.");
      if (raw.op === "lineTo" && !hasCurrentPoint) addError(errors, commandPath, "lineTo requires a preceding moveTo.");
      if (raw.op === "moveTo") hasCurrentPoint = true;
      return;
    }
    if (raw.op === "curveTo") {
      for (const key of ["x1", "y1", "x2", "y2", "x", "y"] as const) {
        if (!isFiniteNumber(raw[key])) addError(errors, commandPath + "." + key, "Curve coordinates must be finite numbers.");
      }
      if (!hasCurrentPoint) addError(errors, commandPath, "curveTo requires a preceding moveTo.");
      return;
    }
    addError(errors, commandPath + ".op", "Unsupported path command.");
  });
}

function validatePdfEditOperation(
  value: unknown,
  path: string,
  errors: PdfNativeDocumentValidation["errors"],
): void {
  if (!isRecord(value) || !isString(value.type)) {
    addError(errors, path, "Expected a typed PDF edit operation.");
    return;
  }
  switch (value.type) {
    case "set-text-runs":
      if (!isString(value.elementId)) addError(errors, path + ".elementId", "A target element ID is required.");
      if (!Array.isArray(value.runs) || value.runs.length === 0 || value.runs.length > 10_000) {
        addError(errors, path + ".runs", "Text operations require between 1 and 10000 runs.");
      } else {
        const ids = new Set<string>();
        value.runs.forEach((run, index) => {
          const runPath = path + ".runs[" + index + "]";
          if (!isRecord(run)) { addError(errors, runPath, "Expected a text run."); return; }
          if (!isString(run.id) || ids.has(run.id)) addError(errors, runPath + ".id", "Text run IDs must be non-empty and unique.");
          else ids.add(run.id);
          if (typeof run.text !== "string") addError(errors, runPath + ".text", "Text run content must be a string.");
          if (run.fontFamily !== undefined && !isString(run.fontFamily)) addError(errors, runPath + ".fontFamily", "Expected a font family.");
          if (run.fontAssetId !== undefined && !isString(run.fontAssetId)) addError(errors, runPath + ".fontAssetId", "Expected a font asset ID.");
          if (run.fontSizePt !== undefined && (!isFiniteNumber(run.fontSizePt) || run.fontSizePt <= 0)) addError(errors, runPath + ".fontSizePt", "Font size must be positive.");
          if (run.fontWeight !== undefined && (!Number.isInteger(run.fontWeight) || Number(run.fontWeight) < 1 || Number(run.fontWeight) > 1000)) addError(errors, runPath + ".fontWeight", "Font weight must be an integer from 1 to 1000.");
          if (run.italic !== undefined && typeof run.italic !== "boolean") addError(errors, runPath + ".italic", "Expected a boolean.");
          validateColor(run.color, runPath + ".color", errors);
          if (run.characterSpacingPt !== undefined && !isFiniteNumber(run.characterSpacingPt)) addError(errors, runPath + ".characterSpacingPt", "Expected finite character spacing.");
        });
      }
      break;
    case "set-element-bounds":
      if (!isString(value.elementId)) addError(errors, path + ".elementId", "A target element ID is required.");
      validateRect(value.bounds, path + ".bounds", errors);
      break;
    case "insert-element":
      if (!Number.isInteger(value.pageNumber) || Number(value.pageNumber) < 1) addError(errors, path + ".pageNumber", "Page number must be a positive integer.");
      if (value.index !== undefined && (!Number.isInteger(value.index) || Number(value.index) < 0)) addError(errors, path + ".index", "Element index must be a non-negative integer.");
      if (!isRecord(value.element)) addError(errors, path + ".element", "A page element is required.");
      else {
        if (!isString(value.element.id)) addError(errors, path + ".element.id", "Element ID is required.");
        if (!ELEMENT_TYPES.includes(String(value.element.type))) addError(errors, path + ".element.type", "Unsupported page element type.");
        validateRect(value.element.bounds, path + ".element.bounds", errors);
      }
      break;
    case "remove-element":
      if (!isString(value.elementId)) addError(errors, path + ".elementId", "A target element ID is required.");
      break;
    case "replace-element":
      if (!isString(value.elementId)) addError(errors, path + ".elementId", "A target element ID is required.");
      if (!isRecord(value.replacement)) addError(errors, path + ".replacement", "A replacement page element is required.");
      else {
        if (value.replacement.id !== value.elementId) addError(errors, path + ".replacement.id", "Replacement ID must match the target element ID.");
        if (!ELEMENT_TYPES.includes(String(value.replacement.type))) addError(errors, path + ".replacement.type", "Unsupported replacement element type.");
        validateRect(value.replacement.bounds, path + ".replacement.bounds", errors);
      }
      break;
    case "set-text-layout":
      if (!isString(value.elementId)) addError(errors, path + ".elementId", "A target element ID is required.");
      if (value.alignment === undefined && value.lineHeight === undefined) addError(errors, path, "Text layout operation must change alignment or line height.");
      if (value.alignment !== undefined && value.alignment !== null && !["left", "center", "right", "justify"].includes(String(value.alignment))) addError(errors, path + ".alignment", "Unsupported text alignment.");
      if (value.lineHeight !== undefined && value.lineHeight !== null && (!isFiniteNumber(value.lineHeight) || value.lineHeight <= 0)) addError(errors, path + ".lineHeight", "Line height must be positive or null.");
      break;
    case "set-element-z-index":
      if (!isString(value.elementId)) addError(errors, path + ".elementId", "A target element ID is required.");
      if (value.zIndex !== null && !isFiniteNumber(value.zIndex)) addError(errors, path + ".zIndex", "Z-index must be finite or null.");
      break;
    case "set-form-value":
      if (!isString(value.elementId)) addError(errors, path + ".elementId", "A target element ID is required.");
      if (value.value !== null && typeof value.value !== "string" && typeof value.value !== "boolean") addError(errors, path + ".value", "Form value must be a string, boolean or null.");
      break;
    case "set-page-geometry":
      if (!Number.isInteger(value.pageNumber) || Number(value.pageNumber) < 1) addError(errors, path + ".pageNumber", "Page number must be a positive integer.");
      if (!isRecord(value.geometry)) addError(errors, path + ".geometry", "Page geometry is required.");
      else {
        if (!isFiniteNumber(value.geometry.widthPt) || value.geometry.widthPt <= 0) addError(errors, path + ".geometry.widthPt", "Page width must be positive.");
        if (!isFiniteNumber(value.geometry.heightPt) || value.geometry.heightPt <= 0) addError(errors, path + ".geometry.heightPt", "Page height must be positive.");
        if (![0, 90, 180, 270].includes(Number(value.geometry.rotation))) addError(errors, path + ".geometry.rotation", "Rotation must be 0, 90, 180 or 270.");
        for (const box of ["mediaBox", "cropBox", "trimBox", "bleedBox", "artBox"] as const) {
          if (box === "mediaBox" || value.geometry[box] !== undefined) validateRect(value.geometry[box], path + ".geometry." + box, errors);
        }
      }
      break;
    case "set-metadata":
      if (!isRecord(value.metadata)) addError(errors, path + ".metadata", "Document metadata must be an object.");
      else {
        for (const key of ["title", "author", "subject", "language"] as const) validateOptionalString(value.metadata, key, path + ".metadata", errors);
        if (value.metadata.keywords !== undefined && (!Array.isArray(value.metadata.keywords) || value.metadata.keywords.some((item) => !isString(item)))) {
          addError(errors, path + ".metadata.keywords", "Keywords must be an array of non-empty strings.");
        }
      }
      break;
    default:
      addError(errors, path + ".type", "Unsupported PDF edit operation.");
  }
}

function validateStructure(
  nodes: unknown,
  path: string,
  elementIds: Set<string>,
  assetRoles: Map<string, string>,
  pageNumbers: Set<number>,
  seen: Set<string>,
  errors: PdfNativeDocumentValidation["errors"],
  depth = 0,
): void {
  if (!Array.isArray(nodes)) { addError(errors, path, "Expected an array of structure nodes."); return; }
  if (depth > 64) { addError(errors, path, "Structure nesting exceeds 64 levels."); return; }
  nodes.forEach((raw, index) => {
    const itemPath = path + "[" + index + "]";
    if (!isRecord(raw)) { addError(errors, itemPath, "Expected a structure node."); return; }
    if (!isString(raw.id) || seen.has(raw.id)) addError(errors, itemPath + ".id", "Node IDs must be non-empty and unique.");
    else seen.add(raw.id);
    if (!STRUCTURE_TYPES.includes(String(raw.type))) addError(errors, itemPath + ".type", "Unsupported structure node type.");
    validateOptionalString(raw, "title", itemPath, errors);
    if (raw.text !== undefined && typeof raw.text !== "string") addError(errors, itemPath + ".text", "Expected text content.");
    if (raw.elementIds !== undefined) {
      if (!Array.isArray(raw.elementIds)) addError(errors, itemPath + ".elementIds", "Expected an array.");
      else raw.elementIds.forEach((id, i) => {
        if (!isString(id) || !elementIds.has(id)) addError(errors, itemPath + ".elementIds[" + i + "]", "Referenced page element does not exist.");
      });
    }
    if (raw.source !== undefined) validateSourceAnchor(raw.source, itemPath + ".source", assetRoles, pageNumbers, errors);
    if (raw.children !== undefined) validateStructure(raw.children, itemPath + ".children", elementIds, assetRoles, pageNumbers, seen, errors, depth + 1);
  });
}

export function validatePdfNativeDocument(value: unknown): PdfNativeDocumentValidation {
  const errors: PdfNativeDocumentValidation["errors"] = [];
  if (!isRecord(value)) return { valid: false, errors: [{ path: "$", message: "Expected an MCDF document object." }] };

  if (value.format !== MCDF_FORMAT) addError(errors, "$.format", "Unsupported document format.");
  if (value.schemaVersion !== MCDF_SCHEMA_VERSION) addError(errors, "$.schemaVersion", "Unsupported MCDF schema version.");
  if (!isString(value.id)) addError(errors, "$.id", "Document ID is required.");
  if (!isRecord(value.metadata)) addError(errors, "$.metadata", "Document metadata must be an object.");
  else {
    for (const key of ["title", "author", "subject", "language"] as const) validateOptionalString(value.metadata, key, "$.metadata", errors);
    if (value.metadata.keywords !== undefined) {
      if (!Array.isArray(value.metadata.keywords) || value.metadata.keywords.some((item) => !isString(item))) {
        addError(errors, "$.metadata.keywords", "Keywords must be an array of non-empty strings.");
      }
    }
  }
  if (!isRecord(value.source)) addError(errors, "$.source", "Source metadata is required.");
  if (!Array.isArray(value.assets)) addError(errors, "$.assets", "Assets must be an array.");
  if (!Array.isArray(value.pages) || value.pages.length === 0 || value.pages.length > 100_000) {
    addError(errors, "$.pages", "Pages must contain between 1 and 100000 entries.");
  }
  if (!Array.isArray(value.structure)) addError(errors, "$.structure", "Structure must be an array.");
  if (!Array.isArray(value.revisions)) addError(errors, "$.revisions", "Revisions must be an array.");
  if (!isTimestamp(value.createdAt)) addError(errors, "$.createdAt", "Expected an ISO-compatible timestamp.");
  if (!isTimestamp(value.updatedAt)) addError(errors, "$.updatedAt", "Expected an ISO-compatible timestamp.");
  if (!isRecord(value.source) || !Array.isArray(value.assets) || !Array.isArray(value.pages)) return { valid: false, errors };

  const assetIds = new Set<string>();
  const assetRoles = new Map<string, string>();
  const assetById = new Map<string, Record<string, unknown>>();
  let sourceAssetCount = 0;
  for (const [index, raw] of value.assets.entries()) {
    const path = "$.assets[" + index + "]";
    if (!isRecord(raw)) { addError(errors, path, "Expected an asset reference."); continue; }
    if (!isString(raw.id) || assetIds.has(raw.id)) addError(errors, path + ".id", "Asset IDs must be non-empty and unique.");
    else { assetIds.add(raw.id); assetRoles.set(raw.id, String(raw.role)); assetById.set(raw.id, raw); }
    if (!isSha256(raw.sha256)) addError(errors, path + ".sha256", "Expected a 64-character SHA-256 hex digest.");
    if (!isString(raw.mimeType) || !/^[a-z0-9][a-z0-9!#$&^_.+-]*\/[a-z0-9][a-z0-9!#$&^_.+-]*$/i.test(String(raw.mimeType))) {
      addError(errors, path + ".mimeType", "Expected a valid MIME type.");
    }
    if (!Number.isSafeInteger(raw.byteLength) || Number(raw.byteLength) <= 0) addError(errors, path + ".byteLength", "Expected a positive safe byte length.");
    if (!isSha256(raw.sha256) || raw.storageKey !== "assets/" + String(raw.sha256).toLowerCase()) {
      addError(errors, path + ".storageKey", "Asset storage keys must be content-addressed as assets/<sha256>.");
    }
    if (!ASSET_ROLES.includes(String(raw.role) as typeof ASSET_ROLES[number])) addError(errors, path + ".role", "Unsupported asset role.");
    if (raw.role === "source-pdf") {
      sourceAssetCount += 1;
      if (raw.mimeType !== "application/pdf") addError(errors, path + ".mimeType", "The source asset must be application/pdf.");
    }
    if (raw.role === "image" && !String(raw.mimeType).startsWith("image/")) addError(errors, path + ".mimeType", "Image assets must use an image MIME type.");
    if (raw.role === "font" && !/(font|woff|opentype|truetype)/i.test(String(raw.mimeType))) addError(errors, path + ".mimeType", "Font assets must use a font MIME type.");
  }
  if (sourceAssetCount !== 1) addError(errors, "$.assets", "Exactly one immutable source-pdf asset is required.");

  const source = value.source;
  if (!isString(source.assetId) || !assetIds.has(source.assetId)) addError(errors, "$.source.assetId", "Original PDF asset does not exist.");
  if (!isSha256(source.sha256)) addError(errors, "$.source.sha256", "Expected a source SHA-256 digest.");
  if (!isString(source.originalFileName) || /[\\/\u0000-\u001f]/.test(String(source.originalFileName))) {
    addError(errors, "$.source.originalFileName", "Expected a filename without path separators or control characters.");
  }
  if (!isTimestamp(source.importedAt)) addError(errors, "$.source.importedAt", "Expected an import timestamp.");
  if (!["native-text", "ocr", "mixed", "unknown"].includes(String(source.extractionMethod))) {
    addError(errors, "$.source.extractionMethod", "Unsupported extraction method.");
  }
  const sourceAsset = assetById.get(String(source.assetId));
  if (sourceAsset && (sourceAsset.role !== "source-pdf" || sourceAsset.mimeType !== "application/pdf" || sourceAsset.sha256 !== source.sha256)) {
    addError(errors, "$.source.assetId", "Source asset must be the matching original application/pdf asset.");
  }

  const pageNumbers = new Set<number>();
  for (const page of value.pages) {
    if (isRecord(page) && Number.isInteger(page.pageNumber) && Number(page.pageNumber) > 0) pageNumbers.add(Number(page.pageNumber));
  }
  const elementIds = new Set<string>();
  const textRunIds = new Set<string>();
  const semanticReferences: Array<{ id: unknown; path: string }> = [];
  const pages = value.pages;
  for (const [index, raw] of pages.entries()) {
    const path = "$.pages[" + index + "]";
    if (!isRecord(raw)) { addError(errors, path, "Expected a page."); continue; }
    if (!Number.isInteger(raw.pageNumber) || Number(raw.pageNumber) !== index + 1) {
      addError(errors, path + ".pageNumber", "Page numbers must be contiguous, unique and ordered starting at 1.");
    } else pageNumbers.add(Number(raw.pageNumber));
    if (!isRecord(raw.geometry)) addError(errors, path + ".geometry", "Page geometry is required.");
    else {
      const geometry = raw.geometry;
      if (!isFiniteNumber(geometry.widthPt) || geometry.widthPt <= 0) addError(errors, path + ".geometry.widthPt", "Page width must be positive.");
      if (!isFiniteNumber(geometry.heightPt) || geometry.heightPt <= 0) addError(errors, path + ".geometry.heightPt", "Page height must be positive.");
      if (![0, 90, 180, 270].includes(Number(geometry.rotation))) addError(errors, path + ".geometry.rotation", "Rotation must be 0, 90, 180 or 270.");
      for (const box of ["mediaBox", "cropBox", "trimBox", "bleedBox", "artBox"] as const) {
        if (box === "mediaBox" || geometry[box] !== undefined) validateRect(geometry[box], path + ".geometry." + box, errors);
      }
    }
    if (!Array.isArray(raw.elements)) { addError(errors, path + ".elements", "Page elements must be an array."); continue; }
    for (const [elementIndex, element] of raw.elements.entries()) {
      const elementPath = path + ".elements[" + elementIndex + "]";
      if (!isRecord(element)) { addError(errors, elementPath, "Expected a page element."); continue; }
      if (!isString(element.id) || elementIds.has(element.id)) addError(errors, elementPath + ".id", "Page element IDs must be non-empty and unique.");
      else elementIds.add(element.id);
      if (!ELEMENT_TYPES.includes(String(element.type))) addError(errors, elementPath + ".type", "Unsupported page element type.");
      validateRect(element.bounds, elementPath + ".bounds", errors);
      if (element.zIndex !== undefined && !Number.isFinite(element.zIndex)) addError(errors, elementPath + ".zIndex", "Expected a finite z-index.");
      validateOptionalString(element, "semanticNodeId", elementPath, errors);
      if (element.semanticNodeId !== undefined) semanticReferences.push({ id: element.semanticNodeId, path: elementPath + ".semanticNodeId" });
      if (element.source !== undefined) validateSourceAnchor(element.source, elementPath + ".source", assetRoles, pageNumbers, errors);

      switch (element.type) {
        case "text":
          if (!Array.isArray(element.runs) || element.runs.length === 0) addError(errors, elementPath + ".runs", "Text elements require at least one text run.");
          else element.runs.forEach((run, runIndex) => {
            const runPath = elementPath + ".runs[" + runIndex + "]";
            if (!isRecord(run)) { addError(errors, runPath, "Expected a text run."); return; }
            if (!isString(run.id) || textRunIds.has(run.id)) addError(errors, runPath + ".id", "Text run IDs must be non-empty and unique.");
            else textRunIds.add(run.id);
            if (typeof run.text !== "string") addError(errors, runPath + ".text", "Text run content must be a string.");
            if (run.fontFamily !== undefined && !isString(run.fontFamily)) addError(errors, runPath + ".fontFamily", "Expected a font family.");
            if (run.fontAssetId !== undefined && assetRoles.get(String(run.fontAssetId)) !== "font") addError(errors, runPath + ".fontAssetId", "Font reference must point to a font asset.");
            if (run.fontSizePt !== undefined && (!isFiniteNumber(run.fontSizePt) || run.fontSizePt <= 0)) addError(errors, runPath + ".fontSizePt", "Font size must be positive.");
            if (run.fontWeight !== undefined && (!Number.isInteger(run.fontWeight) || Number(run.fontWeight) < 1 || Number(run.fontWeight) > 1000)) addError(errors, runPath + ".fontWeight", "Font weight must be an integer from 1 to 1000.");
            if (run.italic !== undefined && typeof run.italic !== "boolean") addError(errors, runPath + ".italic", "Expected a boolean.");
            validateColor(run.color, runPath + ".color", errors);
            if (run.characterSpacingPt !== undefined && !isFiniteNumber(run.characterSpacingPt)) addError(errors, runPath + ".characterSpacingPt", "Expected finite character spacing.");
          });
          if (element.sourceText !== undefined && typeof element.sourceText !== "string") addError(errors, elementPath + ".sourceText", "Original source text must be a string.");
          if (element.alignment !== undefined && !["left", "center", "right", "justify"].includes(String(element.alignment))) addError(errors, elementPath + ".alignment", "Unsupported text alignment.");
          if (element.lineHeight !== undefined && (!isFiniteNumber(element.lineHeight) || element.lineHeight <= 0)) addError(errors, elementPath + ".lineHeight", "Line height must be positive.");
          break;
        case "image":
          if (!isString(element.assetId) || assetRoles.get(String(element.assetId)) !== "image") addError(errors, elementPath + ".assetId", "Image reference must point to an image asset.");
          if (element.altText !== undefined && typeof element.altText !== "string") addError(errors, elementPath + ".altText", "Alternative text must be a string.");
          if (element.fit !== undefined && !["contain", "cover", "stretch"].includes(String(element.fit))) addError(errors, elementPath + ".fit", "Unsupported image fit mode.");
          break;
        case "path":
          validatePathCommands(element.commands, elementPath + ".commands", errors);
          validateColor(element.fillColor, elementPath + ".fillColor", errors);
          validateColor(element.strokeColor, elementPath + ".strokeColor", errors);
          if (element.strokeWidthPt !== undefined && (!isFiniteNumber(element.strokeWidthPt) || element.strokeWidthPt <= 0)) addError(errors, elementPath + ".strokeWidthPt", "Stroke width must be positive.");
          break;
        case "shape":
          if (!["rectangle", "ellipse", "line"].includes(String(element.shape))) addError(errors, elementPath + ".shape", "Unsupported shape type.");
          validateColor(element.fillColor, elementPath + ".fillColor", errors);
          validateColor(element.strokeColor, elementPath + ".strokeColor", errors);
          if (element.strokeWidthPt !== undefined && (!isFiniteNumber(element.strokeWidthPt) || element.strokeWidthPt <= 0)) addError(errors, elementPath + ".strokeWidthPt", "Stroke width must be positive.");
          break;
        case "form-field":
          if (!isString(element.name)) addError(errors, elementPath + ".name", "Form field name is required.");
          if (!FORM_TYPES.includes(String(element.fieldType))) addError(errors, elementPath + ".fieldType", "Unsupported form field type.");
          if (element.value !== undefined && typeof element.value !== "string" && typeof element.value !== "boolean") addError(errors, elementPath + ".value", "Form value must be a string or boolean.");
          if (element.fieldType === "checkbox" && element.value !== undefined && typeof element.value !== "boolean") addError(errors, elementPath + ".value", "Checkbox values must be boolean.");
          if (element.fieldType !== "checkbox" && element.value !== undefined && typeof element.value !== "string") addError(errors, elementPath + ".value", "Non-checkbox values must be strings.");
          if (element.options !== undefined && (!Array.isArray(element.options) || element.options.some((item) => !isString(item)))) addError(errors, elementPath + ".options", "Form options must be non-empty strings.");
          if (element.required !== undefined && typeof element.required !== "boolean") addError(errors, elementPath + ".required", "Expected a boolean.");
          if (element.readOnly !== undefined && typeof element.readOnly !== "boolean") addError(errors, elementPath + ".readOnly", "Expected a boolean.");
          break;
        case "annotation":
          if (!ANNOTATION_TYPES.includes(String(element.subtype))) addError(errors, elementPath + ".subtype", "Unsupported annotation subtype.");
          if (element.contents !== undefined && typeof element.contents !== "string") addError(errors, elementPath + ".contents", "Annotation contents must be a string.");
          validateOptionalString(element, "author", elementPath, errors);
          if (element.createdAt !== undefined && !isTimestamp(element.createdAt)) addError(errors, elementPath + ".createdAt", "Expected an annotation timestamp.");
          validateColor(element.color, elementPath + ".color", errors);
          break;
        case "preserved-object":
          if (!isString(element.objectType) || !isString(element.objectRef)) addError(errors, elementPath, "Preserved objects require their original object type and reference.");
          if (element.assetId !== undefined && !assetIds.has(String(element.assetId))) addError(errors, elementPath + ".assetId", "Preserved-object asset does not exist.");
          if (element.preservationNote !== undefined && typeof element.preservationNote !== "string") addError(errors, elementPath + ".preservationNote", "Preservation note must be a string.");
          break;
      }
    }
  }

  const structureIds = new Set<string>();
  if (Array.isArray(value.structure)) validateStructure(value.structure, "$.structure", elementIds, assetRoles, pageNumbers, structureIds, errors);
  semanticReferences.forEach((reference) => {
    if (!structureIds.has(String(reference.id))) addError(errors, reference.path, "Semantic structure node does not exist.");
  });

  const revisionIds = new Set<string>();
  if (Array.isArray(value.revisions)) {
    const revisionParents = new Map<string, string>();
    value.revisions.forEach((revision, index) => {
      const path = "$.revisions[" + index + "]";
      if (!isRecord(revision)) { addError(errors, path, "Revision metadata is invalid."); return; }
      if (!isString(revision.id) || revisionIds.has(revision.id)) addError(errors, path + ".id", "Revision IDs must be non-empty and unique.");
      else revisionIds.add(revision.id);
      if (!isString(revision.summary)) addError(errors, path + ".summary", "Revision summary is required.");
      if (!isSha256(revision.contentSha256)) addError(errors, path + ".contentSha256", "Expected a revision SHA-256 digest.");
      if (!isTimestamp(revision.createdAt)) addError(errors, path + ".createdAt", "Expected a revision timestamp.");
      if (!isRecord(revision.actor) || !["user", "agent", "system"].includes(String(revision.actor.kind))) {
        addError(errors, path + ".actor", "Revision actor must be user, agent or system.");
      } else if (revision.actor.id !== undefined && !isString(revision.actor.id)) {
        addError(errors, path + ".actor.id", "Actor ID must be a non-empty string.");
      }
      if (revision.parentRevisionId !== undefined) {
        if (!isString(revision.parentRevisionId) || revision.parentRevisionId === revision.id) addError(errors, path + ".parentRevisionId", "Revision parent must be a different revision ID.");
        else revisionParents.set(String(revision.id), String(revision.parentRevisionId));
      }
    });
    revisionParents.forEach((parentId, revisionId) => {
      if (!revisionIds.has(parentId)) addError(errors, "$.revisions", "Revision " + revisionId + " references missing parent " + parentId + ".");
      const visited = new Set<string>([revisionId]);
      let cursor: string | undefined = parentId;
      while (cursor) {
        if (visited.has(cursor)) { addError(errors, "$.revisions", "Revision history contains a cycle."); break; }
        visited.add(cursor);
        cursor = revisionParents.get(cursor);
      }
    });
  }

  if (value.editHistory !== undefined) {
    const history = value.editHistory;
    if (!isRecord(history)) addError(errors, "$.editHistory", "Edit history must be an object.");
    else {
      if (history.version !== 1) addError(errors, "$.editHistory.version", "Unsupported edit history version.");
      const entryIds = new Set<string>();
      const referencedRevisions = new Set<string>();
      for (const stackName of ["undoStack", "redoStack"] as const) {
        const stack = history[stackName];
        if (!Array.isArray(stack) || stack.length > 100) {
          addError(errors, "$.editHistory." + stackName, "History stack must be an array with at most 100 entries.");
          continue;
        }
        stack.forEach((entry, index) => {
          const entryPath = "$.editHistory." + stackName + "[" + index + "]";
          if (!isRecord(entry)) { addError(errors, entryPath, "Expected an edit history entry."); return; }
          if (!isString(entry.id) || entryIds.has(entry.id)) addError(errors, entryPath + ".id", "History entry IDs must be non-empty and unique across both stacks.");
          else entryIds.add(entry.id);
          if (!isString(entry.revisionId) || !revisionIds.has(entry.revisionId)) addError(errors, entryPath + ".revisionId", "History entry must reference an existing revision.");
          else if (referencedRevisions.has(entry.revisionId)) addError(errors, entryPath + ".revisionId", "A revision cannot appear more than once in edit history.");
          else referencedRevisions.add(entry.revisionId);
          if (!isSha256(entry.beforeContentSha256)) addError(errors, entryPath + ".beforeContentSha256", "Expected a before-state SHA-256 digest.");
          if (!isSha256(entry.afterContentSha256)) addError(errors, entryPath + ".afterContentSha256", "Expected an after-state SHA-256 digest.");
          validatePdfEditOperation(entry.operation, entryPath + ".operation", errors);
          validatePdfEditOperation(entry.inverseOperation, entryPath + ".inverseOperation", errors);
        });
      }
    }
  }

  if (isTimestamp(value.createdAt) && isTimestamp(value.updatedAt) && Date.parse(value.updatedAt) < Date.parse(value.createdAt)) {
    addError(errors, "$.updatedAt", "Updated timestamp cannot precede creation.");
  }
  return { valid: errors.length === 0, errors };
}

export function serializePdfNativeDocument(document: PdfNativeDocument): string {
  const validation = validatePdfNativeDocument(document);
  if (!validation.valid) throw new Error("Cannot serialize invalid MCDF: " + validation.errors.map((error) => error.path + " " + error.message).join("; "));
  return JSON.stringify(document);
}

export function parsePdfNativeDocument(serialized: string): PdfNativeDocument {
  let parsed: unknown;
  try { parsed = JSON.parse(serialized); }
  catch { throw new Error("MCDF payload is not valid JSON."); }
  const validation = validatePdfNativeDocument(parsed);
  if (!validation.valid) throw new Error("Invalid MCDF: " + validation.errors.map((error) => error.path + " " + error.message).join("; "));
  return parsed as PdfNativeDocument;
}
