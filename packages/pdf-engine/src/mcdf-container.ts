import JSZip from "jszip";
import {
  MCDF_FORMAT,
  MCDF_SCHEMA_VERSION,
  parsePdfNativeDocument,
  serializePdfNativeDocument,
  validatePdfNativeDocument,
  type PdfAssetRef,
  type PdfNativeDocument,
} from "./document-model.js";

export const MCDF_MANIFEST_PATH = "manifest.json";
export const MCDF_DOCUMENT_PATH = "document.json";
export const MCDF_ARCHIVE_VERSION = 1 as const;

export interface McdfArchiveAssetInput {
  assetId: string;
  bytes: Uint8Array | ArrayBuffer;
}

export interface McdfArchiveAsset {
  assetId: string;
  bytes: Uint8Array;
}

export interface McdfArchiveLimits {
  maxArchiveBytes: number;
  maxEntryBytes: number;
  maxTotalUncompressedBytes: number;
  maxEntries: number;
  maxManifestBytes: number;
  maxDocumentBytes: number;
}

export interface McdfArchiveOptions {
  limits?: Partial<McdfArchiveLimits>;
  compression?: "STORE" | "DEFLATE";
  compressionLevel?: number;
}

export interface McdfArchiveManifest {
  format: typeof MCDF_FORMAT;
  archiveVersion: typeof MCDF_ARCHIVE_VERSION;
  schemaVersion: typeof MCDF_SCHEMA_VERSION;
  documentId: string;
  documentPath: typeof MCDF_DOCUMENT_PATH;
  documentSha256: string;
  assets: Array<{
    assetId: string;
    path: string;
    sha256: string;
    byteLength: number;
    mimeType: string;
    role: PdfAssetRef["role"];
  }>;
}

export interface McdfArchiveContents {
  document: PdfNativeDocument;
  assets: McdfArchiveAsset[];
  manifest: McdfArchiveManifest;
}

const DEFAULT_LIMITS: McdfArchiveLimits = {
  maxArchiveBytes: 256 * 1024 * 1024,
  maxEntryBytes: 200 * 1024 * 1024,
  maxTotalUncompressedBytes: 512 * 1024 * 1024,
  maxEntries: 2048,
  maxManifestBytes: 2 * 1024 * 1024,
  maxDocumentBytes: 32 * 1024 * 1024,
};

function resolveLimits(options?: McdfArchiveOptions): McdfArchiveLimits {
  const limits = { ...DEFAULT_LIMITS, ...options?.limits };
  for (const [key, value] of Object.entries(limits)) {
    if (!Number.isSafeInteger(value) || value <= 0) throw new Error("Invalid MCDF archive limit: " + key);
  }
  return limits;
}

function asBytes(value: Uint8Array | ArrayBuffer): Uint8Array {
  return value instanceof Uint8Array ? new Uint8Array(value) : new Uint8Array(value.slice(0));
}

function bytesToArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.slice().buffer as ArrayBuffer;
}

function decodeUtf8(bytes: Uint8Array, label: string): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new Error("MCDF " + label + " is not valid UTF-8.");
  }
}

async function sha256(bytes: Uint8Array): Promise<string> {
  const cryptoApi = globalThis.crypto;
  if (!cryptoApi?.subtle) throw new Error("MCDF requires Web Crypto SHA-256 support.");
  const digest = await cryptoApi.subtle.digest("SHA-256", bytesToArrayBuffer(bytes));
  return Array.from(new Uint8Array(digest), (value) => value.toString(16).padStart(2, "0")).join("");
}

function assertSafeArchivePath(path: string): void {
  if (
    !path ||
    path.startsWith("/") ||
    path.includes("\\") ||
    path.includes("\u0000") ||
    path.split("/").some((part) => !part || part === "." || part === "..") ||
    /^[a-zA-Z]:/.test(path)
  ) {
    throw new Error("Unsafe MCDF archive path: " + path);
  }
}

function readDeclaredUncompressedSize(entry: JSZip.JSZipObject, path: string): number {
  const internal = entry as unknown as { _data?: { uncompressedSize?: number } };
  const size = internal._data?.uncompressedSize;
  if (!Number.isSafeInteger(size) || Number(size) < 0) {
    throw new Error("MCDF archive entry has no safe declared size: " + path);
  }
  return Number(size);
}

function parseManifest(value: unknown): McdfArchiveManifest {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("MCDF manifest must be an object.");
  const manifest = value as Record<string, unknown>;
  if (manifest.format !== MCDF_FORMAT || manifest.archiveVersion !== MCDF_ARCHIVE_VERSION || manifest.schemaVersion !== MCDF_SCHEMA_VERSION) {
    throw new Error("Unsupported MCDF archive or schema version.");
  }
  if (typeof manifest.documentId !== "string" || !manifest.documentId.trim()) throw new Error("MCDF manifest document ID is missing.");
  if (manifest.documentPath !== MCDF_DOCUMENT_PATH) throw new Error("Unsupported MCDF document path.");
  if (typeof manifest.documentSha256 !== "string" || !/^[a-f0-9]{64}$/i.test(manifest.documentSha256)) {
    throw new Error("MCDF manifest document checksum is invalid.");
  }
  if (!Array.isArray(manifest.assets) || manifest.assets.length > DEFAULT_LIMITS.maxEntries - 2) {
    throw new Error("MCDF manifest asset list is invalid or too large.");
  }
  const seenIds = new Set<string>();
  const pathContent = new Map<string, string>();
  for (const [index, raw] of manifest.assets.entries()) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("MCDF manifest asset " + index + " is invalid.");
    const asset = raw as Record<string, unknown>;
    if (typeof asset.assetId !== "string" || !asset.assetId.trim() || seenIds.has(asset.assetId)) {
      throw new Error("MCDF manifest asset IDs must be non-empty and unique.");
    }
    if (typeof asset.path !== "string") throw new Error("MCDF manifest asset path is missing.");
    assertSafeArchivePath(asset.path);
    if (!asset.path.startsWith("assets/")) throw new Error("MCDF asset paths must be under assets/.");
    if (typeof asset.sha256 !== "string" || !/^[a-f0-9]{64}$/i.test(asset.sha256)) throw new Error("MCDF manifest asset checksum is invalid.");
    if (!Number.isSafeInteger(asset.byteLength) || Number(asset.byteLength) <= 0) throw new Error("MCDF manifest asset length is invalid.");
    if (typeof asset.mimeType !== "string" || !asset.mimeType.trim() || typeof asset.role !== "string") {
      throw new Error("MCDF manifest asset metadata is incomplete.");
    }
    const contentIdentity = JSON.stringify([asset.sha256.toLowerCase(), asset.byteLength, asset.mimeType]);
    const previousContent = pathContent.get(asset.path);
    if (previousContent !== undefined && previousContent !== contentIdentity) {
      throw new Error("MCDF assets sharing a content-addressed path must have identical bytes and MIME type.");
    }
    seenIds.add(asset.assetId);
    pathContent.set(asset.path, contentIdentity);
  }
  return manifest as unknown as McdfArchiveManifest;
}

export async function exportMcdfArchive(
  document: PdfNativeDocument,
  assetInputs: readonly McdfArchiveAssetInput[],
  options: McdfArchiveOptions = {},
): Promise<Uint8Array> {
  const limits = resolveLimits(options);
  const validation = validatePdfNativeDocument(document);
  if (!validation.valid) {
    throw new Error("Cannot create MCDF archive from invalid document: " + validation.errors.map((error) => error.path + " " + error.message).join("; "));
  }
  if (document.assets.length + 2 > limits.maxEntries) throw new Error("MCDF archive exceeds the configured entry-count limit.");

  const inputById = new Map<string, Uint8Array>();
  for (const input of assetInputs) {
    if (inputById.has(input.assetId)) throw new Error("Duplicate MCDF asset payload: " + input.assetId);
    inputById.set(input.assetId, asBytes(input.bytes));
  }
  if (inputById.size !== document.assets.length || document.assets.some((asset) => !inputById.has(asset.id))) {
    throw new Error("MCDF archive requires exactly one payload for every declared asset.");
  }

  const zip = new JSZip();
  const manifest: McdfArchiveManifest = {
    format: MCDF_FORMAT,
    archiveVersion: MCDF_ARCHIVE_VERSION,
    schemaVersion: MCDF_SCHEMA_VERSION,
    documentId: document.id,
    documentPath: MCDF_DOCUMENT_PATH,
    documentSha256: "",
    assets: [],
  };

  const documentBytes = new TextEncoder().encode(serializePdfNativeDocument(document));
  if (documentBytes.byteLength > limits.maxDocumentBytes) throw new Error("MCDF document model exceeds the configured size limit.");
  manifest.documentSha256 = await sha256(documentBytes);
  zip.file(MCDF_DOCUMENT_PATH, documentBytes, { binary: true, createFolders: false });

  let totalBytes = documentBytes.byteLength;
  const writtenPaths = new Set<string>();
  for (const asset of document.assets) {
    const bytes = inputById.get(asset.id)!;
    if (bytes.byteLength !== asset.byteLength) throw new Error("MCDF asset byte length does not match metadata: " + asset.id);
    if (bytes.byteLength > limits.maxEntryBytes) throw new Error("MCDF asset exceeds the configured per-entry size limit: " + asset.id);
    const actualHash = await sha256(bytes);
    if (actualHash.toLowerCase() !== asset.sha256.toLowerCase()) throw new Error("MCDF asset SHA-256 mismatch: " + asset.id);
    if (asset.storageKey !== "assets/" + actualHash) throw new Error("MCDF asset storage key must match its SHA-256 content address: " + asset.id);
    assertSafeArchivePath(asset.storageKey);
    totalBytes += bytes.byteLength;
    if (totalBytes > limits.maxTotalUncompressedBytes) throw new Error("MCDF archive exceeds the configured total uncompressed size limit.");
    if (!writtenPaths.has(asset.storageKey)) {
      zip.file(asset.storageKey, bytes, { binary: true, createFolders: false });
      writtenPaths.add(asset.storageKey);
    }
    manifest.assets.push({
      assetId: asset.id,
      path: asset.storageKey,
      sha256: actualHash,
      byteLength: bytes.byteLength,
      mimeType: asset.mimeType,
      role: asset.role,
    });
  }

  const manifestBytes = new TextEncoder().encode(JSON.stringify(manifest));
  if (manifestBytes.byteLength > limits.maxManifestBytes) throw new Error("MCDF manifest exceeds the configured size limit.");
  zip.file(MCDF_MANIFEST_PATH, manifestBytes, { binary: true, createFolders: false });
  totalBytes += manifestBytes.byteLength;
  if (totalBytes > limits.maxTotalUncompressedBytes) throw new Error("MCDF archive exceeds the configured total uncompressed size limit.");

  const archive = await zip.generateAsync({
    type: "uint8array",
    compression: options.compression ?? "DEFLATE",
    compressionOptions: { level: options.compressionLevel ?? 6 },
    platform: "DOS",
  });
  if (archive.byteLength > limits.maxArchiveBytes) throw new Error("Generated MCDF archive exceeds the configured compressed size limit.");
  return archive;
}

export async function importMcdfArchive(
  archiveBytes: Uint8Array | ArrayBuffer,
  options: McdfArchiveOptions = {},
): Promise<McdfArchiveContents> {
  const limits = resolveLimits(options);
  const bytes = asBytes(archiveBytes);
  if (bytes.byteLength === 0 || bytes.byteLength > limits.maxArchiveBytes) throw new Error("MCDF archive is empty or exceeds the configured compressed size limit.");

  let zip: JSZip;
  try {
    // Do not ask JSZip to eagerly CRC-check/decompress every entry before applying size limits.
    zip = await JSZip.loadAsync(bytes, { checkCRC32: false, createFolders: false });
  } catch {
    throw new Error("MCDF archive is not a readable ZIP container.");
  }
  const entries = Object.entries(zip.files);
  if (entries.length > limits.maxEntries) throw new Error("MCDF archive exceeds the configured entry-count limit.");

  let declaredTotal = 0;
  for (const [path, entry] of entries) {
    const unsafeOriginalName = (entry as unknown as { unsafeOriginalName?: string }).unsafeOriginalName;
    if (unsafeOriginalName && unsafeOriginalName !== path) {
      throw new Error("Unsafe original MCDF archive path: " + unsafeOriginalName);
    }
    assertSafeArchivePath(path);
    if (entry.dir) throw new Error("MCDF archives cannot contain directory entries.");
    const size = readDeclaredUncompressedSize(entry, path);
    if (size > limits.maxEntryBytes && path !== MCDF_MANIFEST_PATH && path !== MCDF_DOCUMENT_PATH) {
      throw new Error("MCDF archive entry exceeds the configured size limit: " + path);
    }
    if (path === MCDF_MANIFEST_PATH && size > limits.maxManifestBytes) throw new Error("MCDF manifest exceeds the configured size limit.");
    if (path === MCDF_DOCUMENT_PATH && size > limits.maxDocumentBytes) throw new Error("MCDF document model exceeds the configured size limit.");
    declaredTotal += size;
    if (!Number.isSafeInteger(declaredTotal) || declaredTotal > limits.maxTotalUncompressedBytes) {
      throw new Error("MCDF archive exceeds the configured total uncompressed size limit.");
    }
  }

  const manifestEntry = zip.file(MCDF_MANIFEST_PATH);
  if (!manifestEntry) throw new Error("MCDF manifest is missing.");
  const manifestText = decodeUtf8(await manifestEntry.async("uint8array"), "manifest");
  let rawManifest: unknown;
  try { rawManifest = JSON.parse(manifestText); }
  catch { throw new Error("MCDF manifest is not valid JSON."); }
  const manifest = parseManifest(rawManifest);

  const documentEntry = zip.file(MCDF_DOCUMENT_PATH);
  if (!documentEntry) throw new Error("MCDF document model is missing.");
  const documentBytes = await documentEntry.async("uint8array");
  if (await sha256(documentBytes) !== manifest.documentSha256.toLowerCase()) throw new Error("MCDF document checksum mismatch.");
  const document = parsePdfNativeDocument(decodeUtf8(documentBytes, "document"));
  if (document.id !== manifest.documentId) throw new Error("MCDF manifest/document identity mismatch.");

  if (manifest.assets.length !== document.assets.length) throw new Error("MCDF manifest asset count does not match the document model.");
  const modelAssets = new Map(document.assets.map((asset) => [asset.id, asset]));
  const expectedPaths = new Set<string>([MCDF_MANIFEST_PATH, MCDF_DOCUMENT_PATH]);
  for (const item of manifest.assets) expectedPaths.add(item.path);
  if (entries.some(([path]) => !expectedPaths.has(path)) || expectedPaths.size !== entries.length) {
    throw new Error("MCDF archive contains missing or unexpected entries.");
  }

  const assets: McdfArchiveAsset[] = [];
  for (const item of manifest.assets) {
    const modelAsset = modelAssets.get(item.assetId);
    if (!modelAsset) throw new Error("MCDF manifest references an undeclared asset: " + item.assetId);
    if (
      item.path !== modelAsset.storageKey ||
      item.sha256.toLowerCase() !== modelAsset.sha256.toLowerCase() ||
      item.byteLength !== modelAsset.byteLength ||
      item.mimeType !== modelAsset.mimeType ||
      item.role !== modelAsset.role
    ) throw new Error("MCDF manifest asset metadata mismatch: " + item.assetId);
    const entry = zip.file(item.path);
    if (!entry) throw new Error("MCDF asset payload is missing: " + item.assetId);
    const assetBytes = await entry.async("uint8array");
    if (assetBytes.byteLength !== item.byteLength) throw new Error("MCDF asset length mismatch: " + item.assetId);
    if ((await sha256(assetBytes)).toLowerCase() !== item.sha256.toLowerCase()) throw new Error("MCDF asset checksum mismatch: " + item.assetId);
    assets.push({ assetId: item.assetId, bytes: assetBytes });
  }

  return { document, assets, manifest };
}
