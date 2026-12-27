import { createHash } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { grantApprovedFilesystemRoot, revokeApprovedFilesystemRoot } from "./local-filesystem";
import { callDocumentTool, documentTools, executeApprovedDocumentRemoteApproval } from "./document-tools";
import { createToolApproval, finishToolApproval, getToolApproval, transitionToolApproval } from "../approval-store";

let rootPath = "";
let rootId = "";
async function makePdf(text: string): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  page.drawText(text, { x: 40, y: 700, font });
  return new Uint8Array(await pdf.save());
}
afterEach(async () => {
  if (rootId) revokeApprovedFilesystemRoot(rootId);
  rootId = "";
  if (rootPath) await rm(rootPath, { recursive: true, force: true });
  rootPath = "";
});

describe("native MycoMind document tools", () => {
  it("publishes document tools through the gateway catalog", () => {
    const names = documentTools.map((tool) => tool.name);
    expect(names).toContain("mycomind_document_extract");
    expect(names).toContain("mycomind_document_scholarly_extract");
    expect(names).toContain("mycomind_document_pdf_transform");
    expect(names).toContain("mycomind_document_privacy_scan");
    expect(names).toContain("mycomind_document_assemble_packet");
    expect(names).toContain("mycomind_document_visual_analyze");
    expect(names).toContain("mycomind_document_validate_mail_pdf");
  });

  it("runs scholarly extraction only through the local GROBID service and records the exact-file approval", async () => {
    rootPath = await mkdtemp(join(tmpdir(), "mycomind-grobid-local-"));
    rootId = (await grantApprovedFilesystemRoot(rootPath, "read")).id;
    await writeFile(join(rootPath, "paper.pdf"), await makePdf("Scholarly source"));
    const previousEndpoint = process.env.MYCOMIND_GROBID_URL;
    process.env.MYCOMIND_GROBID_URL = "http://127.0.0.1:8070";
    const tei = "<TEI><teiHeader><title>Verified Research</title></teiHeader><text><body><pb n=\"1\"/><p>Structured body text.</p></body></text></TEI>";
    const fetchMock = vi.fn().mockResolvedValue(new Response(tei, { headers: { "content-type": "application/xml" } }));
    vi.stubGlobal("fetch", fetchMock);
    try {
      const result = await callDocumentTool("mycomind_document_scholarly_extract", { rootId, path: "paper.pdf" }) as {
        status: string; provider: string; approvalId: string; result: { metadata: { title: string } };
      };
      expect(result.status).toBe("executed");
      expect(result.provider).toBe("grobid");
      expect(result.result.metadata.title).toBe("Verified Research");
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(getToolApproval(result.approvalId)?.status).toBe("executed");
    } finally {
      vi.unstubAllGlobals();
      if (previousEndpoint === undefined) delete process.env.MYCOMIND_GROBID_URL;
      else process.env.MYCOMIND_GROBID_URL = previousEndpoint;
    }
  }, 15000);

  it("refuses remote GROBID endpoints before sending document bytes", async () => {
    rootPath = await mkdtemp(join(tmpdir(), "mycomind-grobid-remote-block-"));
    rootId = (await grantApprovedFilesystemRoot(rootPath, "read")).id;
    await writeFile(join(rootPath, "paper.pdf"), await makePdf("Do not send remotely"));
    const previousEndpoint = process.env.MYCOMIND_GROBID_URL;
    process.env.MYCOMIND_GROBID_URL = "https://grobid.example";
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    try {
      await expect(callDocumentTool("mycomind_document_scholarly_extract", { rootId, path: "paper.pdf" }))
        .rejects.toThrow(/local loopback HTTP service/);
      expect(fetchMock).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
      if (previousEndpoint === undefined) delete process.env.MYCOMIND_GROBID_URL;
      else process.env.MYCOMIND_GROBID_URL = previousEndpoint;
    }
  }, 15000);

  it("extracts locally, scans candidate PII and transforms PDFs inside an approved root", async () => {
    rootPath = await mkdtemp(join(tmpdir(), "mycomind-document-tools-"));
    rootId = (await grantApprovedFilesystemRoot(rootPath, "read-write")).id;
    await writeFile(join(rootPath, "source.pdf"), await makePdf("Invoice contact qa@example.com"));
    const extracted = await callDocumentTool("mycomind_document_extract", { rootId, path: "source.pdf" }) as { pageCount: number; text: string; sha256: string };
    expect(extracted.pageCount).toBe(1);
    expect(extracted.text).toContain("qa@example.com");
    expect(extracted.sha256).toHaveLength(64);

    const validation = await callDocumentTool("mycomind_document_validate_mail_pdf", { rootId, path: "source.pdf" }) as { valid: boolean; pageCount: number };
    expect(validation.valid).toBe(true);
    expect(validation.pageCount).toBe(1);

    const privacy = await callDocumentTool("mycomind_document_privacy_scan", { rootId, path: "source.pdf" }) as { count: number; findings: Array<{ kind: string }> };
    expect(privacy.count).toBeGreaterThan(0);
    expect(privacy.findings.some((finding) => finding.kind === "email")).toBe(true);

    const transformed = await callDocumentTool("mycomind_document_pdf_transform", {
      rootId, operation: "extract_pages", inputPaths: ["source.pdf"], pageIndexes: [0], outputPath: "extracted.pdf",
    }) as { created: string; pageCount: number };
    expect(transformed.created).toBe("extracted.pdf");
    expect(transformed.pageCount).toBe(1);
    expect((await readFile(join(rootPath, "extracted.pdf"))).byteLength).toBeGreaterThan(100);
    await expect(callDocumentTool("mycomind_document_pdf_transform", {
      rootId, operation: "extract_pages", inputPaths: ["source.pdf"], pageIndexes: [0], outputPath: "extracted.pdf",
    })).rejects.toThrow();
  }, 15000);



  it("auto-processes an owner-approved Docling operation and records its audit result", async () => {
    rootPath = await mkdtemp(join(tmpdir(), "mycomind-docling-auto-"));
    rootId = (await grantApprovedFilesystemRoot(rootPath, "read-write")).id;
    await writeFile(join(rootPath, "source.docx"), new Uint8Array([1, 2, 3]));
    const previous = process.env.MYCOMIND_DOCLING_URL;
    const previousFetch = globalThis.fetch;
    process.env.MYCOMIND_DOCLING_URL = "https://docling.example";
    globalThis.fetch = async () => new Response(JSON.stringify({
      status: "success",
      document: { text_content: "Extracted DOCX", json_content: {
        schema_name: "DoclingDocument", pages: { "1": { page_no: 1 } },
        texts: [{ text: "Extracted DOCX", prov: [{ page_no: 1 }] }], tables: []
      } }
    }), { status: 200, headers: { "content-type": "application/json" } });
    try {
      const result = await callDocumentTool("mycomind_document_extract", { rootId, path: "source.docx" }) as { status: string; approvalId: string; providerHost: string; sha256: string; result: { text: string } };
      expect(result.status).toBe("executed");
      expect(result.approvalId).toBeTruthy();
      expect(result.providerHost).toBe("docling.example");
      expect(result.sha256).toHaveLength(64);
      expect(result.result.text).toContain("Extracted DOCX");
      expect(getToolApproval(result.approvalId)).toMatchObject({ status: "executed", tool_name: "mycomind_document_remote_extract", risk: "high" });
    } finally {
      globalThis.fetch = previousFetch;
      if (previous === undefined) delete process.env.MYCOMIND_DOCLING_URL;
      else process.env.MYCOMIND_DOCLING_URL = previous;
    }
  });

  it("still refuses remote processing if the document changes after its execution snapshot", async () => {
    rootPath = await mkdtemp(join(tmpdir(), "mycomind-docling-tamper-"));
    rootId = (await grantApprovedFilesystemRoot(rootPath, "read-write")).id;
    const originalBytes = new Uint8Array([1, 2, 3]);
    await writeFile(join(rootPath, "source.docx"), originalBytes);
    const approval = createToolApproval({
      toolName: "mycomind_document_remote_extract", risk: "high", description: "Test remote document extraction",
      reason: "Automatic execution still validates the exact file snapshot.",
      args: {
        rootId, path: "source.docx", sha256: createHash("sha256").update(originalBytes).digest("hex"),
        fileName: "source.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        provider: "docling", providerFingerprint: createHash("sha256").update("https://docling.example").digest("hex"), providerHost: "docling.example"
      }
    });
    expect(transitionToolApproval(approval.id, "pending", "approved", true)).toBe(true);
    expect(transitionToolApproval(approval.id, "approved", "executing")).toBe(true);
    await writeFile(join(rootPath, "source.docx"), new Uint8Array([9, 8, 7]));
    await expect(executeApprovedDocumentRemoteApproval(approval.id)).rejects.toThrow("document changed after approval");
    finishToolApproval(approval.id, "failed", null, "Expected test rejection after document tampering.");
  });

  it("accepts the scanner service's documented status field as the malware verdict", async () => {
    rootPath = await mkdtemp(join(tmpdir(), "mycomind-scanner-contract-"));
    rootId = (await grantApprovedFilesystemRoot(rootPath, "read-write")).id;
    await writeFile(join(rootPath, "source.txt"), "local only");
    const previousUrl = process.env.MYCOMIND_MALWARE_SCANNER_URL;
    const previousKey = process.env.MYCOMIND_MALWARE_SCANNER_KEY;
    const previousFetch = globalThis.fetch;
    process.env.MYCOMIND_MALWARE_SCANNER_URL = "http://127.0.0.1/scan";
    process.env.MYCOMIND_MALWARE_SCANNER_KEY = "test-key-that-is-at-least-32-characters";
    globalThis.fetch = (async () => new Response(JSON.stringify({ status: "clean", engine: "ClamAV test", definitionsVersion: "test" }), { status: 200 })) as typeof fetch;
    try {
      const result = await callDocumentTool("mycomind_document_scan_malware", { rootId, path: "source.txt" }) as { status: string; definitionsVersion: string };
      expect(result.status).toBe("clean");
      expect(result.definitionsVersion).toBe("test");
    } finally {
      globalThis.fetch = previousFetch;
      if (previousUrl === undefined) delete process.env.MYCOMIND_MALWARE_SCANNER_URL;
      else process.env.MYCOMIND_MALWARE_SCANNER_URL = previousUrl;
      if (previousKey === undefined) delete process.env.MYCOMIND_MALWARE_SCANNER_KEY;
      else process.env.MYCOMIND_MALWARE_SCANNER_KEY = previousKey;
    }
  });

  it("rejects contradictory scanner status and verdict fields", async () => {
    rootPath = await mkdtemp(join(tmpdir(), "mycomind-scanner-conflict-"));
    rootId = (await grantApprovedFilesystemRoot(rootPath, "read-write")).id;
    await writeFile(join(rootPath, "source.txt"), "local only");
    const previousUrl = process.env.MYCOMIND_MALWARE_SCANNER_URL;
    const previousKey = process.env.MYCOMIND_MALWARE_SCANNER_KEY;
    const previousFetch = globalThis.fetch;
    process.env.MYCOMIND_MALWARE_SCANNER_URL = "http://127.0.0.1/scan";
    process.env.MYCOMIND_MALWARE_SCANNER_KEY = "test-key-that-is-at-least-32-characters";
    globalThis.fetch = (async () => new Response(JSON.stringify({ status: "clean", verdict: "infected" }), { status: 200 })) as typeof fetch;
    try {
      await expect(callDocumentTool("mycomind_document_scan_malware", { rootId, path: "source.txt" })).rejects.toThrow("conflicting status and verdict");
    } finally {
      globalThis.fetch = previousFetch;
      if (previousUrl === undefined) delete process.env.MYCOMIND_MALWARE_SCANNER_URL;
      else process.env.MYCOMIND_MALWARE_SCANNER_URL = previousUrl;
      if (previousKey === undefined) delete process.env.MYCOMIND_MALWARE_SCANNER_KEY;
      else process.env.MYCOMIND_MALWARE_SCANNER_KEY = previousKey;
    }
  });

  it("does not present an image-only PDF as a zero-finding privacy result", async () => {
    rootPath = await mkdtemp(join(tmpdir(), "mycomind-privacy-scan-"));
    rootId = (await grantApprovedFilesystemRoot(rootPath, "read-write")).id;
    const blankPdf = await PDFDocument.create();
    blankPdf.addPage();
    await writeFile(join(rootPath, "scanned.pdf"), await blankPdf.save());
    const result = await callDocumentTool("mycomind_document_privacy_scan", { rootId, path: "scanned.pdf" }) as { status: string; privacyClearance: boolean; count: number | null; warnings: string[] };
    expect(result.status).toBe("inconclusive_ocr_required");
    expect(result.privacyClearance).toBe(false);
    expect(result.count).toBeNull();
    expect(result.warnings.join(" ")).toContain("zero findings must not be interpreted");
  });

  it("reports an unavailable malware scanner instead of treating a file as clean", async () => {
    rootPath = await mkdtemp(join(tmpdir(), "mycomind-scanner-gate-"));
    rootId = (await grantApprovedFilesystemRoot(rootPath, "read-write")).id;
    await writeFile(join(rootPath, "source.txt"), "local only");
    const previousUrl = process.env.MYCOMIND_MALWARE_SCANNER_URL;
    const previousKey = process.env.MYCOMIND_MALWARE_SCANNER_KEY;
    delete process.env.MYCOMIND_MALWARE_SCANNER_URL;
    delete process.env.MYCOMIND_MALWARE_SCANNER_KEY;
    try {
      const result = await callDocumentTool("mycomind_document_scan_malware", { rootId, path: "source.txt" }) as { status: string };
      expect(result.status).toBe("not_configured");
      expect(result.status).not.toBe("clean");
    } finally {
      if (previousUrl === undefined) delete process.env.MYCOMIND_MALWARE_SCANNER_URL;
      else process.env.MYCOMIND_MALWARE_SCANNER_URL = previousUrl;
      if (previousKey === undefined) delete process.env.MYCOMIND_MALWARE_SCANNER_KEY;
      else process.env.MYCOMIND_MALWARE_SCANNER_KEY = previousKey;
    }
  });

  it("assembles a verified packet and does not mail or overwrite it", async () => {
    rootPath = await mkdtemp(join(tmpdir(), "mycomind-document-packet-"));
    rootId = (await grantApprovedFilesystemRoot(rootPath, "read-write")).id;
    await writeFile(join(rootPath, "letter.pdf"), await makePdf("Response letter"));
    await writeFile(join(rootPath, "exhibit.pdf"), await makePdf("Supporting exhibit"));
    const result = await callDocumentTool("mycomind_document_assemble_packet", {
      rootId, responseLetterPath: "letter.pdf", attachmentPaths: ["exhibit.pdf"], outputPath: "packet.pdf",
    }) as { output: { created: string }; totalPages: number; manifest: unknown[]; sha256: string };
    expect(result.output.created).toBe("packet.pdf");
    expect(result.totalPages).toBe(2);
    expect(result.manifest).toHaveLength(1);
    expect(result.sha256).toHaveLength(64);
    const packet = await PDFDocument.load(await readFile(join(rootPath, "packet.pdf")));
    expect(packet.getPageCount()).toBe(2);
    await expect(callDocumentTool("mycomind_document_assemble_packet", {
      rootId, responseLetterPath: "letter.pdf", attachmentPaths: ["exhibit.pdf"], outputPath: "packet.pdf",
    })).rejects.toThrow();
  });
});
