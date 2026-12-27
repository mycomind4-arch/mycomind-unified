import { randomUUID, createHash } from "node:crypto";
import {
  deletePages, extractPages, fillFormFields, imagesToPdf, inspectFormFields,
  mergePdfs, pageCount, reorderPages, rotatePages, splitPages,
} from "../../../../packages/pdf-engine/src/index.js";
import { extractPdfTextLocal, DoclingHttpProvider, GrobidHttpProvider, analyzeVisualDocument, createAnthropicVisionProvider, buildExtractionInstruction, createDocumentExtractionSchema, validateStructuredExtraction, type DocumentExtractionSchema, type VisionMimeType } from "../../../../packages/document-intelligence-engine/src/index.js";
import { computeDocumentSha256, RegexPiiDetector } from "../../../../packages/document-security-engine/src/index.js";
import { assemblePacket, validatePdfForMailing, type PacketDocumentRow } from "../../../../packages/document-packet-engine/src/index.js";
import { createApprovedBinaryFile, readApprovedBinaryFile } from "./local-filesystem.js";
import { createToolApproval, getToolApproval, transitionToolApproval, finishToolApproval } from "../approval-store";

type Args = Record<string, unknown>;
const str = (value: unknown, field: string): string => {
  if (typeof value !== "string" || !value.trim()) throw new Error(field + " is required.");
  return value.trim();
};
const stringArray = (value: unknown, field: string, min = 1, max = 20): string[] => {
  if (!Array.isArray(value) || value.length < min || value.length > max || value.some((item) => typeof item !== "string" || !item.trim())) {
    throw new Error(field + " must contain between " + min + " and " + max + " relative file paths.");
  }
  return value.map((item) => String(item).trim());
};
const integerArray = (value: unknown, field: string): number[] => {
  if (!Array.isArray(value) || value.length < 1 || value.length > 500 || value.some((item) => !Number.isInteger(item) || Number(item) < 0)) {
    throw new Error(field + " must contain zero-based non-negative page indexes.");
  }
  return value as number[];
};
function mimeFromPath(path: string): string {
  const lower = path.toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".tif") || lower.endsWith(".tiff")) return "image/tiff";
  if (lower.endsWith(".docx")) return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  if (lower.endsWith(".xlsx")) return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  if (lower.endsWith(".pptx")) return "application/vnd.openxmlformats-officedocument.presentationml.presentation";
  if (lower.endsWith(".txt")) return "text/plain";
  if (lower.endsWith(".md")) return "text/markdown";
  if (lower.endsWith(".csv")) return "text/csv";
  return "application/octet-stream";
}
async function readBoundedResponseText(response: Response, maxBytes = 16_000): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Malware scanner returned an empty response.");
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new Error("Malware scanner response exceeded the size limit.");
      }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { merged.set(chunk, offset); offset += chunk.byteLength; }
  return new TextDecoder().decode(merged);
}
function safeText(bytes: Uint8Array): string {
  if (bytes.includes(0)) throw new Error("Binary content cannot be treated as plain text.");
  const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  if (text.length > 2_000_000) throw new Error("Text document exceeds the extraction limit.");
  return text;
}
async function extract(args: Args) {
  const rootId = str(args.rootId, "rootId");
  const path = str(args.path, "path");
  const file = await readApprovedBinaryFile(rootId, path, 50 * 1024 * 1024);
  const mimeType = mimeFromPath(path);
  if (mimeType === "application/pdf") {
    const result = await extractPdfTextLocal(file.bytes);
    return { file: path, mimeType, pageCount: result.pageCount, pages: result.pages.slice(0, 100).map((page) => ({ pageNumber: page.pageNumber, text: page.text.slice(0, 2000), truncated: page.text.length > 2000 })), text: result.text.slice(0, 30000), sha256: result.sha256, scanned: result.scanned, warnings: result.warnings, truncated: result.text.length > 30000 || result.pages.length > 100 };
  }
  if (mimeType.startsWith("text/")) {
    const text = safeText(file.bytes);
    return { file: path, mimeType, sha256: computeDocumentSha256(file.bytes), text: text.slice(0, 30000), truncated: text.length > 30000, extractionMethod: "local_text" };
  }
  const endpoint = process.env.MYCOMIND_DOCLING_URL;
  if (!endpoint) {
    return { file: path, mimeType, sha256: computeDocumentSha256(file.bytes), status: "provider_not_configured", message: "This format needs Docling. Configure MYCOMIND_DOCLING_URL with an HTTPS Docling Serve endpoint to enable remote conversion; no document was sent." };
  }
  return requestRemoteDocumentApproval({
    toolName: "mycomind_document_remote_extract",
    rootId,
    path,
    file,
    mimeType,
    provider: "docling",
    endpoint,
    apiKey: process.env.MYCOMIND_DOCLING_API_KEY,
    description: "Send this exact document to the configured Docling endpoint for document conversion and extraction."
  });
}

type RemoteDocumentApprovalArgs = {
  rootId: string;
  path: string;
  sha256: string;
  fileName: string;
  mimeType: string;
  provider: "docling" | "grobid" | "anthropic";
  providerFingerprint: string;
  providerHost: string;
  providerModel?: string;
  credentialFingerprint?: string;
  purpose?: string;
  instruction?: string;
  schema?: DocumentExtractionSchema;
};

function fingerprint(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

async function requestRemoteDocumentApproval(input: {
  toolName: "mycomind_document_remote_extract" | "mycomind_document_scholarly_extract" | "mycomind_document_remote_visual_analyze";
  rootId: string;
  path: string;
  file: { bytes: Uint8Array; fileName: string };
  mimeType: string;
  provider: "docling" | "grobid" | "anthropic";
  endpoint?: string;
  model?: string;
  apiKey?: string;
  purpose?: string;
  instruction?: string;
  schema?: DocumentExtractionSchema;
  description: string;
}) {
  const providerAddress = input.provider === "anthropic" ? new URL("https://api.anthropic.com") : new URL(input.endpoint!);
  if (input.provider === "docling" && providerAddress.protocol !== "https:") throw new Error("Docling endpoints must use HTTPS.");
  if (input.provider === "grobid") {
    const loopback = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(providerAddress.hostname.toLowerCase());
    if (providerAddress.protocol !== "http:" || !loopback) {
      throw new Error("The GROBID tool currently requires a local loopback HTTP service; remote endpoints need a separate explicit-approval flow.");
    }
  }
  const args: RemoteDocumentApprovalArgs = {
    rootId: input.rootId,
    path: input.path,
    sha256: computeDocumentSha256(input.file.bytes),
    fileName: input.file.fileName,
    mimeType: input.mimeType,
    provider: input.provider,
    providerFingerprint: fingerprint(input.provider === "anthropic" ? "anthropic:" + input.model : input.endpoint!),
    providerHost: providerAddress.host,
    ...(input.model ? { providerModel: input.model } : {}),
    ...(input.provider === "docling" ? { credentialFingerprint: fingerprint(input.apiKey || "") } : input.apiKey ? { credentialFingerprint: fingerprint(input.apiKey) } : {}),
    ...(input.purpose ? { purpose: input.purpose } : {}),
    ...(input.instruction ? { instruction: input.instruction } : {}),
    ...(input.schema ? { schema: input.schema } : {})
  };
  const approval = createToolApproval({
    toolName: input.toolName,
    risk: "high",
    description: input.description + " File: " + input.file.fileName + " (" + input.mimeType + "), path: " + input.path + ", SHA-256: " + args.sha256 + ". Provider: " + input.provider + " at " + providerAddress.host + (input.model ? ", model: " + input.model : "") + ".",
    reason: "Executed under the owner's configured automatic-approval policy; exact file and provider fingerprints are revalidated before transmission.",
    args: args as unknown as Record<string, unknown>
  });
  if (!transitionToolApproval(approval.id, "pending", "approved", true) || !transitionToolApproval(approval.id, "approved", "executing")) {
    throw new Error("The auto-approved document operation could not enter its one-time execution state.");
  }
  try {
    const result = await executeApprovedDocumentRemoteApproval(approval.id);
    finishToolApproval(approval.id, "executed", result);
    return { status: "executed", approvalId: approval.id, tool: input.toolName, file: input.path, sha256: args.sha256, provider: input.provider, providerHost: providerAddress.host, result };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Remote document processing failed.";
    finishToolApproval(approval.id, "failed", null, message);
    throw error;
  }
}

/** Executes only an approved, unexpired one-time request after rechecking its file and provider fingerprints. */
export async function executeApprovedDocumentRemoteApproval(approvalId: string): Promise<unknown> {
  const approval = getToolApproval(approvalId);
  if (!approval || approval.status !== "executing") throw new Error("The remote document approval is missing or not in its one-time execution state.");
  if (approval.expires_at <= new Date().toISOString()) throw new Error("The remote document approval expired.");
  if (!["mycomind_document_remote_extract", "mycomind_document_scholarly_extract", "mycomind_document_remote_visual_analyze"].includes(approval.tool_name)) throw new Error("This approval is not a supported remote document operation.");
  const args = JSON.parse(approval.args_json) as RemoteDocumentApprovalArgs;
  const file = await readApprovedBinaryFile(args.rootId, args.path, args.provider === "anthropic" ? 24 * 1024 * 1024 : 50 * 1024 * 1024);
  if (computeDocumentSha256(file.bytes) !== args.sha256) throw new Error("The document changed after approval. Request a new approval for the current file.");
  if (file.fileName !== args.fileName || mimeFromPath(args.path) !== args.mimeType) throw new Error("The document identity changed after approval. Request a new approval.");
  if (args.provider === "grobid" && approval.tool_name === "mycomind_document_scholarly_extract") {
    const endpoint = process.env.MYCOMIND_GROBID_URL;
    if (!endpoint || fingerprint(endpoint) !== args.providerFingerprint) throw new Error("The GROBID endpoint changed or is unavailable. Request a new approval.");
    const address = new URL(endpoint);
    if (address.protocol !== "http:" || !["localhost", "127.0.0.1", "::1", "[::1]"].includes(address.hostname.toLowerCase())) throw new Error("GROBID processing is restricted to a local loopback service.");
    const provider = new GrobidHttpProvider({ endpoint, timeoutMs: 90000, maxResponseBytes: 8 * 1024 * 1024 });
    const result = await provider.extract({ documentId: randomUUID(), filename: file.fileName, contentType: args.mimeType, content: file.bytes });
    return { file: args.path, documentId: result.documentId, documentName: result.documentName, kind: result.kind, sha256: args.sha256, text: result.text.slice(0, 30000), pages: result.pages.slice(0, 100).map((page) => ({ pageNumber: page.pageNumber, text: page.text.slice(0, 2000), truncated: page.text.length > 2000 })), sourceRefs: result.sourceRefs.slice(0, 100), warnings: result.warnings, metadata: result.metadata, truncated: result.text.length > 30000 || result.pages.length > 100 || result.sourceRefs.length > 100 };
  }
  if (args.provider === "docling" && approval.tool_name === "mycomind_document_remote_extract") {
    const endpoint = process.env.MYCOMIND_DOCLING_URL;
    if (!endpoint || fingerprint(endpoint) !== args.providerFingerprint) throw new Error("The Docling endpoint changed or is unavailable. Request a new approval.");
    if (new URL(endpoint).protocol !== "https:") throw new Error("Docling endpoint must use HTTPS.");
    if (args.credentialFingerprint && fingerprint(process.env.MYCOMIND_DOCLING_API_KEY || "") !== args.credentialFingerprint) throw new Error("The Docling credential changed. Request a new approval.");
    const provider = new DoclingHttpProvider({ endpoint, apiKey: process.env.MYCOMIND_DOCLING_API_KEY, timeoutMs: 60000, maxResponseBytes: 8 * 1024 * 1024 });
    const result = await provider.extract({ documentId: randomUUID(), filename: file.fileName, contentType: args.mimeType, content: file.bytes });
    return { file: args.path, documentId: result.documentId, documentName: result.documentName, kind: result.kind, sha256: args.sha256, text: result.text.slice(0, 30000), pages: result.pages.slice(0, 100).map((page) => ({ pageNumber: page.pageNumber, text: page.text.slice(0, 2000), truncated: page.text.length > 2000 })), tables: result.tables.slice(0, 20).map((table) => ({ page: table.page, rows: table.rows.slice(0, 50).map((row) => row.slice(0, 20).map((cell) => cell.slice(0, 500))) })), sourceRefs: result.sourceRefs.slice(0, 100), warnings: result.warnings, metadata: result.metadata, truncated: result.text.length > 30000 || result.pages.length > 100 || result.tables.length > 20 || result.sourceRefs.length > 100 };
  }
  if (args.provider === "anthropic" && approval.tool_name === "mycomind_document_remote_visual_analyze") {
    const apiKey = process.env.MYCOMIND_DOCUMENT_VISION_API_KEY;
    const model = process.env.MYCOMIND_DOCUMENT_VISION_MODEL;
    if (!apiKey || !model || model !== args.providerModel || fingerprint(apiKey) !== args.credentialFingerprint) throw new Error("The Anthropic provider configuration changed or is unavailable. Request a new approval.");
    const scan = await callDocumentTool("mycomind_document_scan_malware", { rootId: args.rootId, path: args.path }) as { status?: string };
    if (scan.status !== "clean") throw new Error("Remote visual analysis is blocked because no explicit clean malware-scan result is available.");
    if (!args.schema || !args.purpose || !args.instruction) throw new Error("The approved visual-analysis request is incomplete.");
    const schema = createDocumentExtractionSchema(args.schema);
    const visualDocument = { documentId: randomUUID(), fileName: file.fileName, mimeType: args.mimeType as VisionMimeType, bytes: file.bytes, sha256: args.sha256, securityStatus: "clean" as const };
    const result = await analyzeVisualDocument(visualDocument, {
      purpose: args.purpose,
      instruction: args.instruction,
      outputSchema: buildExtractionInstruction(schema),
      promptVersion: "mycomind-document-vision-v1"
    }, createAnthropicVisionProvider({ apiKey, model }), (value): value is unknown => validateStructuredExtraction(schema, value).valid, {
      maxBytes: 24 * 1024 * 1024, timeoutMs: 90000, allowedProviders: ["anthropic"]
    });
    return { file: args.path, sha256: args.sha256, provider: result.provider, model: result.model, source: result.source, confidence: result.confidence, output: result.output, warnings: result.warnings ?? [] };
  }
  throw new Error("The approved remote document operation does not match its stored provider and tool.");
}

export async function getRemoteDocumentApprovalStatus(approvalId: string) {
  const approval = getToolApproval(approvalId);
  if (!approval || !["mycomind_document_remote_extract", "mycomind_document_scholarly_extract", "mycomind_document_remote_visual_analyze"].includes(approval.tool_name)) {
    throw new Error("Remote document approval was not found.");
  }
  const result = approval.result_json ? JSON.parse(approval.result_json) : null;
  return { approvalId: approval.id, status: approval.status, tool: approval.tool_name, description: approval.description, requestedAt: approval.requested_at, expiresAt: approval.expires_at, result, error: approval.error };
}

export const documentTools = [
  { name: "mycomind_document_extract", description: "Extract PDF/text locally. For Office/TIFF/layout-aware extraction, this creates a one-time high-risk request in MycoMind Approvals for the exact file and configured Docling provider. No bytes are sent until the owner approves.", inputSchema: { type: "object", properties: { rootId: { type: "string" }, path: { type: "string" } }, required: ["rootId", "path"], additionalProperties: false } },
  { name: "mycomind_document_scholarly_extract", description: "Extract scholarly PDF structure, authors, publication metadata, page markers and bibliography references with a local GROBID service. The exact file is fingerprinted and audited; this tool only accepts loopback HTTP endpoints, so documents are not sent to a remote service. Configure MYCOMIND_GROBID_URL to a local GROBID service.", inputSchema: { type: "object", properties: { rootId: { type: "string" }, path: { type: "string" } }, required: ["rootId", "path"], additionalProperties: false } },
  { name: "mycomind_document_pdf_transform", description: "Transform PDFs inside an owner-approved read-write folder: merge, split into pages, extract/delete pages, rotate, reorder, fill standard AcroForm fields, or convert PNG/JPEG images to PDF. Outputs are new files and never overwrite an existing file. Page indexes are zero-based.", inputSchema: { type: "object", properties: { rootId: { type: "string" }, operation: { type: "string", enum: ["merge", "split", "extract_pages", "delete_pages", "rotate_pages", "reorder_pages", "fill_form", "images_to_pdf"] }, inputPaths: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 20 }, outputPath: { type: "string" }, pageIndexes: { type: "array", items: { type: "integer", minimum: 0 }, maxItems: 500 }, pageOrder: { type: "array", items: { type: "integer", minimum: 0 }, maxItems: 500 }, angle: { type: "integer", enum: [90, 180, 270] }, values: { type: "object", additionalProperties: { type: "string" } } }, required: ["rootId", "operation", "inputPaths"], additionalProperties: false } },
  { name: "mycomind_document_validate_mail_pdf", description: "Run the conservative mail-ready PDF validation profile: valid parseable PDF, no detected active-content tokens, unencrypted, at most 10 MB and at most 10 pages. This is not a malware scan, full PDF sanitizer or guarantee that a file is safe.", inputSchema: { type: "object", properties: { rootId: { type: "string" }, path: { type: "string" } }, required: ["rootId", "path"], additionalProperties: false } },
  { name: "mycomind_document_inspect_form", description: "Inspect standard PDF AcroForm fields without modifying the source file. Requires an owner-approved folder root.", inputSchema: { type: "object", properties: { rootId: { type: "string" }, path: { type: "string" } }, required: ["rootId", "path"], additionalProperties: false } },
  { name: "mycomind_document_privacy_scan", description: "Run the conservative local US-format PII candidate detector on selectable PDF text or a UTF-8 text file. Returns candidate types, confidence and offsets, not a certified privacy clearance. All findings require human review; no document bytes leave the machine.", inputSchema: { type: "object", properties: { rootId: { type: "string" }, path: { type: "string" } }, required: ["rootId", "path"], additionalProperties: false } },
  { name: "mycomind_document_assemble_packet", description: "Assemble a response-letter PDF with user-selected PDF/PNG/JPEG enclosures into a new packet, computing exact-byte SHA-256 hashes for the packet manifest and producing page counts and a manifest. Reads only from and writes only to an owner-approved folder; never sends or mails the packet.", inputSchema: { type: "object", properties: { rootId: { type: "string" }, responseLetterPath: { type: "string" }, attachmentPaths: { type: "array", items: { type: "string" }, maxItems: 50 }, outputPath: { type: "string" } }, required: ["rootId", "responseLetterPath", "outputPath"], additionalProperties: false } },
  { name: "mycomind_document_scan_malware", description: "Scan a file using the optional separately hosted ClamAV service, but only when MYCOMIND_MALWARE_SCANNER_URL and MYCOMIND_MALWARE_SCANNER_KEY are configured. Otherwise reports not_configured; never treats an unavailable scanner as clean.", inputSchema: { type: "object", properties: { rootId: { type: "string" }, path: { type: "string" } }, required: ["rootId", "path"], additionalProperties: false } },
  { name: "mycomind_document_visual_analyze", description: "Request structured PDF/PNG/JPEG analysis using the configured Anthropic vision provider. Runs automatically under the owner auto-approval policy after an explicit clean malware-scan result; the exact file, purpose, schema and provider configuration are fingerprint-checked and audited.", inputSchema: { type: "object", properties: { rootId: { type: "string" }, path: { type: "string" }, purpose: { type: "string" }, instruction: { type: "string" }, schema: { type: "object", additionalProperties: true } }, required: ["rootId", "path", "purpose", "instruction", "schema"], additionalProperties: false } },
  { name: "mycomind_document_remote_status", description: "Check the status and result of a remote document-processing operation previously returned to this agent. Does not start a new operation.", inputSchema: { type: "object", properties: { approvalId: { type: "string" } }, required: ["approvalId"], additionalProperties: false } },
];

export async function callDocumentTool(name: string, args: Args): Promise<unknown> {
  if (name === "mycomind_document_remote_status") return getRemoteDocumentApprovalStatus(str(args.approvalId, "approvalId"));
  const rootId = str(args.rootId, "rootId");
  if (name === "mycomind_document_extract") return extract(args);
  if (name === "mycomind_document_scholarly_extract") {
    const path = str(args.path, "path");
    const file = await readApprovedBinaryFile(rootId, path, 24 * 1024 * 1024);
    if (mimeFromPath(path) !== "application/pdf") throw new Error("Scholarly extraction requires a PDF.");
    const endpoint = process.env.MYCOMIND_GROBID_URL;
    if (!endpoint) return { file: path, status: "provider_not_configured", message: "Configure MYCOMIND_GROBID_URL with a local GROBID service. No document was sent." };
    new GrobidHttpProvider({ endpoint });
    return requestRemoteDocumentApproval({
      toolName: "mycomind_document_scholarly_extract", rootId, path, file, mimeType: "application/pdf",
      provider: "grobid", endpoint,
      description: "Process this exact scholarly PDF with the configured GROBID service to extract TEI structure, authors, metadata, page markers and bibliography references."
    });
  }
  if (name === "mycomind_document_validate_mail_pdf") {
    const path = str(args.path, "path");
    const file = await readApprovedBinaryFile(rootId, path, 10 * 1024 * 1024);
    if (mimeFromPath(path) !== "application/pdf") throw new Error("Mail-ready validation requires a PDF.");
    try {
      const result = await validatePdfForMailing(file.bytes);
      return { file: path, valid: true, pageCount: result.pageCount, sha256: computeDocumentSha256(file.bytes), profile: "mail-ready-conservative" };
    } catch (error) {
      return { file: path, valid: false, profile: "mail-ready-conservative", reason: error instanceof Error ? error.message : "PDF validation failed." };
    }
  }
  if (name === "mycomind_document_inspect_form") {
    const path = str(args.path, "path");
    const file = await readApprovedBinaryFile(rootId, path);
    if (mimeFromPath(path) !== "application/pdf") throw new Error("Form inspection requires a PDF.");
    return { file: path, fields: await inspectFormFields(file.bytes) };
  }
  if (name === "mycomind_document_privacy_scan") {
    const path = str(args.path, "path");
    const file = await readApprovedBinaryFile(rootId, path);
    const mime = mimeFromPath(path);
    let text: string;
    let scanned = false;
    let extractionWarnings: readonly string[] = [];
    if (mime === "application/pdf") {
      const extraction = await extractPdfTextLocal(file.bytes);
      text = extraction.text;
      scanned = extraction.scanned;
      extractionWarnings = extraction.warnings;
      if (scanned || !text.trim()) {
        return {
          file: path,
          detector: "regex-reference-detector",
          status: "inconclusive_ocr_required",
          privacyClearance: false,
          coverage: "No privacy clearance is possible when the PDF is image-only, scanned, or yields no selectable text.",
          count: null,
          findings: [],
          scanned,
          warnings: [...extractionWarnings, "No reliable text coverage was available. OCR and a separate review are required; zero findings must not be interpreted as no sensitive data."]
        };
      }
    } else {
      text = safeText(file.bytes);
      if (!text.trim()) return { file: path, detector: "regex-reference-detector", status: "inconclusive_empty_text", privacyClearance: false, count: null, findings: [], warnings: ["The file contains no usable text. No privacy conclusion can be drawn."] };
    }
    const findings = await new RegexPiiDetector().detect({ documentId: createHash("sha256").update(file.bytes).digest("hex").slice(0, 24), text });
    return { file: path, detector: "regex-reference-detector", status: "candidate_scan_complete_not_clearance", privacyClearance: false, coverage: "Conservative US-format patterns only; not comprehensive and not a privacy clearance.", count: findings.length, truncated: findings.length > 200, warnings: [...extractionWarnings, "A zero-finding result is not proof that the document contains no sensitive information."], findings: findings.slice(0, 200).map(({ id, kind, confidence, location }) => ({ id, kind, confidence, location })) };
  }
  if (name === "mycomind_document_scan_malware") {
    const path = str(args.path, "path");
    const file = await readApprovedBinaryFile(rootId, path);
    const url = process.env.MYCOMIND_MALWARE_SCANNER_URL;
    const key = process.env.MYCOMIND_MALWARE_SCANNER_KEY;
    if (!url || !key) return { file: path, status: "not_configured", message: "No malware scan was performed. Configure the optional scanner service and key; this file is not certified clean." };
    const endpoint = new URL(url);
    if (endpoint.username || endpoint.password) throw new Error("Malware scanner URL must not contain credentials.");
    const localDevelopment = process.env.NODE_ENV !== "production" && ["127.0.0.1", "localhost"].includes(endpoint.hostname);
    if (endpoint.protocol !== "https:" && !localDevelopment) throw new Error("Malware scanner endpoint must use HTTPS.");
    if (key.length < 32) throw new Error("Malware scanner key must contain at least 32 characters.");
    const sha256 = computeDocumentSha256(file.bytes);
    const response = await fetch(endpoint, { method: "POST", redirect: "error", headers: { Authorization: "Bearer " + key, "Content-Type": mimeFromPath(path), "X-Content-SHA256": sha256 }, body: Uint8Array.from(file.bytes).buffer, signal: AbortSignal.timeout(30000) });
    if (!response.ok) throw new Error("Malware scanner returned HTTP " + response.status + ".");
    const raw = await readBoundedResponseText(response);
    const scannerResult = JSON.parse(raw) as { status?: string; verdict?: string; signature?: string | null; engine?: string; definitionsVersion?: string };
    // The scanner's published contract uses status; accept the older verdict
    // spelling only for compatibility, and reject contradictory responses.
    if (scannerResult.status && scannerResult.verdict && scannerResult.status !== scannerResult.verdict) {
      throw new Error("Malware scanner returned conflicting status and verdict fields; file remains untrusted.");
    }
    const normalizedStatus = scannerResult.status ?? scannerResult.verdict;
    if (normalizedStatus !== "clean" && normalizedStatus !== "infected") throw new Error("Malware scanner returned an inconclusive verdict; file remains untrusted.");
    return { file: path, sha256, status: normalizedStatus, signature: scannerResult.signature ?? null, engine: scannerResult.engine ?? "ClamAV", definitionsVersion: scannerResult.definitionsVersion ?? null };
  }
  if (name === "mycomind_document_visual_analyze") {
    const path = str(args.path, "path");
    const file = await readApprovedBinaryFile(rootId, path, 24 * 1024 * 1024);
    const mimeType = mimeFromPath(path);
    if (!["application/pdf", "image/png", "image/jpeg"].includes(mimeType)) throw new Error("Visual analysis supports PDF, PNG and JPEG only.");
    const apiKey = process.env.MYCOMIND_DOCUMENT_VISION_API_KEY;
    const model = process.env.MYCOMIND_DOCUMENT_VISION_MODEL;
    if (!apiKey || !model) return { file: path, status: "provider_not_configured", message: "No visual analysis was performed. Configure MYCOMIND_DOCUMENT_VISION_API_KEY and MYCOMIND_DOCUMENT_VISION_MODEL." };
    if (!args.schema || typeof args.schema !== "object" || Array.isArray(args.schema)) throw new Error("A structured extraction schema is required.");
    const schema = createDocumentExtractionSchema(args.schema as DocumentExtractionSchema);
    const purpose = str(args.purpose, "purpose").slice(0, 1000);
    const instruction = str(args.instruction, "instruction").slice(0, 4000);
    return requestRemoteDocumentApproval({
      toolName: "mycomind_document_remote_visual_analyze",
      rootId,
      path,
      file,
      mimeType,
      provider: "anthropic",
      model,
      apiKey,
      purpose,
      instruction,
      schema,
      description: "Send this exact document to Anthropic for schema-constrained visual analysis."
    });
  }
  if (name === "mycomind_document_assemble_packet") {
    const responsePath = str(args.responseLetterPath, "responseLetterPath");
    const outputPath = str(args.outputPath, "outputPath");
    const attachmentPaths = Array.isArray(args.attachmentPaths) ? stringArray(args.attachmentPaths, "attachmentPaths", 0, 50) : [];
    const response = await readApprovedBinaryFile(rootId, responsePath);
    let packetInputBytes = response.sizeBytes;
    if (packetInputBytes > 50 * 1024 * 1024) throw new Error("Packet inputs exceed the 50 MB combined limit.");
    if (mimeFromPath(responsePath) !== "application/pdf") throw new Error("Response letter must be a PDF.");
    const rows: PacketDocumentRow[] = [];
    const contents = new Map<string, Uint8Array>();
    for (let index = 0; index < attachmentPaths.length; index += 1) {
      const path = attachmentPaths[index]!;
      const file = await readApprovedBinaryFile(rootId, path);
      packetInputBytes += file.sizeBytes;
      if (packetInputBytes > 50 * 1024 * 1024) throw new Error("Packet inputs exceed the 50 MB combined limit.");
      const mime = mimeFromPath(path);
      if (!["application/pdf", "image/png", "image/jpeg"].includes(mime)) throw new Error("Unsupported packet attachment type: " + path);
      const id = randomUUID();
      contents.set(id, file.bytes);
      rows.push({ document_id: id, role: "evidence", evidence_kind: null, page_count: null, position: index, sha256: computeDocumentSha256(file.bytes), storage_path: path, safe_filename: file.fileName, mime_type: mime });
    }
    const packet = await assemblePacket(response.bytes, rows, async (row) => {
      const bytes = contents.get(row.document_id);
      if (!bytes) throw new Error("Packet attachment bytes were not loaded.");
      return bytes;
    });
    const saved = await createApprovedBinaryFile(rootId, outputPath, packet.bytes);
    return { output: saved, sha256: packet.sha256, responsePages: packet.responsePages, supportingPages: packet.supportingPages, totalPages: packet.responsePages + packet.supportingPages, manifest: packet.manifest };
  }
  if (name === "mycomind_document_pdf_transform") {
    const operation = str(args.operation, "operation");
    const inputPaths = stringArray(args.inputPaths, "inputPaths", 1, 20);
    const files = await Promise.all(inputPaths.map((path) => readApprovedBinaryFile(rootId, path)));
    const bytes = files.map((file) => file.bytes);
    if (files.reduce((total, file) => total + file.sizeBytes, 0) > 100 * 1024 * 1024) throw new Error("Combined PDF transform inputs exceed the 100 MB limit.");
    if (operation === "images_to_pdf") {
      const images = files.map((file, index) => ({ name: file.fileName, type: mimeFromPath(inputPaths[index]!), bytes: file.bytes }));
      const result = await imagesToPdf(images);
      const outputPath = str(args.outputPath, "outputPath");
      return { ...await createApprovedBinaryFile(rootId, outputPath, result), pageCount: await pageCount(result) };
    }
    if (operation === "merge") {
      if (files.some((_, index) => mimeFromPath(inputPaths[index]!) !== "application/pdf")) throw new Error("Merge accepts PDF inputs only.");
      const result = await mergePdfs(bytes);
      const outputPath = str(args.outputPath, "outputPath");
      return { ...await createApprovedBinaryFile(rootId, outputPath, result), pageCount: await pageCount(result) };
    }
    if (files.length !== 1 || mimeFromPath(inputPaths[0]!) !== "application/pdf") throw new Error("This operation requires exactly one PDF input.");
    const source = bytes[0]!;
    let result: Uint8Array | Uint8Array[];
    if (operation === "split") result = await splitPages(source);
    else if (operation === "extract_pages") result = await extractPages(source, integerArray(args.pageIndexes, "pageIndexes"));
    else if (operation === "delete_pages") result = await deletePages(source, integerArray(args.pageIndexes, "pageIndexes"));
    else if (operation === "rotate_pages") {
      const angle = Number(args.angle);
      if (![90, 180, 270].includes(angle)) throw new Error("angle must be 90, 180 or 270 degrees.");
      result = await rotatePages(source, integerArray(args.pageIndexes, "pageIndexes"), angle as 90 | 180 | 270);
    }
    else if (operation === "reorder_pages") result = await reorderPages(source, integerArray(args.pageOrder, "pageOrder"));
    else if (operation === "fill_form") {
      if (!args.values || typeof args.values !== "object" || Array.isArray(args.values) || Object.values(args.values).some((value) => typeof value !== "string")) throw new Error("values must be a map of PDF form field names to strings.");
      result = await fillFormFields(source, args.values as Record<string, string>);
    } else throw new Error("Unsupported PDF operation.");
    const outputPath = str(args.outputPath, "outputPath");
    if (Array.isArray(result)) {
      const outputs = [];
      for (let index = 0; index < result.length; index += 1) {
        const suffix = ".page-" + String(index + 1).padStart(3, "0") + ".pdf";
        outputs.push(await createApprovedBinaryFile(rootId, outputPath + suffix, result[index]!));
      }
      return { outputs, pages: outputs.length };
    }
    const saved = await createApprovedBinaryFile(rootId, outputPath, result);
    return { ...saved, pageCount: await pageCount(result), sha256: computeDocumentSha256(result) };
  }
  throw new Error("Unknown MycoMind document tool.");
}
