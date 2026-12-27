import {
  applyPdfEditOperation,
  exportMcdfArchive,
  getPdfEditHistoryState,
  importMcdfArchive,
  redoPdfEdit,
  undoPdfEdit,
  type McdfArchiveContents,
  type PdfEditOperation,
  type PdfEditOptions,
  type PdfNativeDocument,
} from "@mycomind/pdf-engine";
import type { SourceDocumentMetadata } from "../types";
import { loadMcdfArchive, saveMcdfArchive } from "./mcdf-storage";

function sourceArchiveKey(source: SourceDocumentMetadata): string {
  if (!source.mcdfArchiveKey || source.mcdfArchiveKey.toLowerCase() !== source.sha256.toLowerCase()) {
    throw new Error("This manuscript does not have a matching source-preserving MCDF archive.");
  }
  return source.mcdfArchiveKey;
}

export interface BookMcdfArchiveContents extends McdfArchiveContents {
  /** Exact IndexedDB archive snapshot used for optimistic concurrency checks. */
  archiveBytes: Uint8Array;
}

export async function loadBookMcdfDocument(source: SourceDocumentMetadata): Promise<BookMcdfArchiveContents> {
  const key = sourceArchiveKey(source);
  const archiveBytes = await loadMcdfArchive(key);
  if (!archiveBytes) throw new Error("The MCDF archive for this manuscript is missing from local storage.");
  const contents = await importMcdfArchive(archiveBytes);
  if (contents.document.source.sha256.toLowerCase() !== source.sha256.toLowerCase()) {
    throw new Error("The MCDF archive source hash does not match this manuscript.");
  }
  return { ...contents, archiveBytes: new Uint8Array(archiveBytes) };
}

async function persistEditedDocument(
  source: SourceDocumentMetadata,
  contents: BookMcdfArchiveContents,
  updated: PdfNativeDocument,
): Promise<PdfNativeDocument> {
  // The source PDF asset remains byte-for-byte unchanged. Only the structured MCDF
  // model and its revision/history metadata are updated in the replacement archive.
  const archiveBytes = await exportMcdfArchive(updated, contents.assets);
  await saveMcdfArchive(sourceArchiveKey(source), archiveBytes, contents.archiveBytes);
  return updated;
}

export async function applyBookMcdfEdit(
  source: SourceDocumentMetadata,
  operation: PdfEditOperation,
  options: PdfEditOptions,
): Promise<PdfNativeDocument> {
  const contents = await loadBookMcdfDocument(source);
  const updated = await applyPdfEditOperation(contents.document, operation, options);
  return persistEditedDocument(source, contents, updated);
}

export async function undoBookMcdfEdit(
  source: SourceDocumentMetadata,
  options: PdfEditOptions,
): Promise<PdfNativeDocument> {
  const contents = await loadBookMcdfDocument(source);
  const updated = await undoPdfEdit(contents.document, options);
  return persistEditedDocument(source, contents, updated);
}

export async function redoBookMcdfEdit(
  source: SourceDocumentMetadata,
  options: PdfEditOptions,
): Promise<PdfNativeDocument> {
  const contents = await loadBookMcdfDocument(source);
  const updated = await redoPdfEdit(contents.document, options);
  return persistEditedDocument(source, contents, updated);
}

export async function getBookMcdfEditHistory(source: SourceDocumentMetadata) {
  const contents = await loadBookMcdfDocument(source);
  return getPdfEditHistoryState(contents.document);
}
