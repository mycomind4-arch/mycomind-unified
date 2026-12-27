/**
 * Public entry point for the reusable PDF document-operation core.
 * Browser viewer functionality is an optional subpath: @mycomind/pdf-engine/viewer.
 */
export {
  pageCount,
  mergePdfs,
  type MergePdfsOptions,
  deletePages,
  rotatePages,
  movePage,
  movePages,
  insertBlankPage,
  insertPdf,
  extractPages,
  reorderPages,
  splitPages,
} from "./pages.js";
export { inspectFormFields, fillFormFields, type PdfFormField } from "./forms.js";
export { imagesToPdf, type PdfImageInput, type ImagesToPdfOptions } from "./images.js";
export { extractPageText } from "./text.js";
export { ocrPageText, type OcrOptions } from "./ocr.js";
export {
  MCDF_FORMAT,
  MCDF_SCHEMA_VERSION,
  validatePdfNativeDocument,
  serializePdfNativeDocument,
  parsePdfNativeDocument,
  type PdfAssetRef,
  type PdfAssetRole,
  type PdfRect,
  type PdfPageGeometry,
  type PdfSourceAnchor,
  type PdfTextRun,
  type PdfPathCommand,
  type PdfPageElement,
  type PdfStructureNode,
  type PdfStructureNodeType,
  type PdfDocumentRevision,
  type PdfEditOperation,
  type PdfEditHistoryEntry,
  type PdfEditHistory,
  type PdfNativeDocument,
  type PdfNativeDocumentValidation,
} from "./document-model.js";
export { exportMcdfArchive, importMcdfArchive, MCDF_MANIFEST_PATH, MCDF_DOCUMENT_PATH, MCDF_ARCHIVE_VERSION, type McdfArchiveAssetInput, type McdfArchiveAsset, type McdfArchiveLimits, type McdfArchiveOptions, type McdfArchiveManifest, type McdfArchiveContents } from "./mcdf-container.js";
export {
  importPdfToMcdf,
  type PdfImportProgress,
  type PdfImportTextItem,
  type PdfImportImage,
  type PdfImportPage,
  type PdfImportToMcdfOptions,
  type PdfImportToMcdfResult,
} from "./import.js";

export {
  applyPdfEditOperation,
  applyPdfEditTransaction,
  undoPdfEdit,
  redoPdfEdit,
  getPdfEditHistoryState,
  getPdfDocumentRevisions,
  computePdfNativeDocumentContentSha256,
  createTextRuns,
  type PdfEditActor,
  type PdfEditOptions,
  type PdfEditHistoryState,
} from "./document-operations.js";

export { renderMcdfToPdf, type McdfRenderAsset, type McdfRenderOptions, type McdfRenderResult } from "./renderer.js";
