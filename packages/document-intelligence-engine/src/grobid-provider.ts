import type {
  DocumentExtractionRequest,
  DocumentIntelligenceProvider,
  ProviderExtractedDocument,
  SourceRef,
} from "./index.js";

export interface GrobidHttpProviderConfig {
  endpoint: string;
  timeoutMs?: number;
  maxRequestBytes?: number;
  maxResponseBytes?: number;
  fetch?: typeof globalThis.fetch;
}

type GrobidReference = {
  id?: string;
  title?: string;
  authors: string[];
  year?: string;
  doi?: string;
  raw: string;
};

function boundedInteger(value: number | undefined, fallback: number, min: number, max: number, label: string) {
  const resolved = value ?? fallback;
  if (!Number.isInteger(resolved) || resolved < min || resolved > max) throw new Error(`${label} must be between ${min} and ${max}`);
  return resolved;
}

function endpointUrl(value: string): URL {
  const url = new URL(value);
  if (url.username || url.password || url.search || url.hash) throw new Error("GROBID endpoint must not contain credentials, query parameters, or fragments");
  const loopback = ["localhost", "127.0.0.1", "[::1]", "::1"].includes(url.hostname.toLowerCase());
  if (url.protocol !== "https:" && !(url.protocol === "http:" && loopback)) throw new Error("GROBID must use HTTPS, or HTTP on loopback for a local service");
  if (!["", "/", "/api"].includes(url.pathname.replace(/\/$/, ""))) throw new Error("GROBID endpoint must be the service root or /api");
  url.pathname = "/api/processFulltextDocument";
  return url;
}

function decodeXml(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, entity: string) => {
    const key = entity.toLowerCase();
    if (key === "amp") return "&";
    if (key === "lt") return "<";
    if (key === "gt") return ">";
    if (key === "quot") return '"';
    if (key === "apos") return "'";
    const code = key.startsWith("#x") ? Number.parseInt(key.slice(2), 16) : Number.parseInt(key.slice(1), 10);
    return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
  });
}

function textContent(xml: string): string {
  return decodeXml(xml.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ")).trim();
}

function taggedBlocks(xml: string, tag: string): Array<{ attributes: string; content: string }> {
  const lower = xml.toLowerCase();
  const openToken = "<" + tag.toLowerCase();
  const closeToken = "</" + tag.toLowerCase();
  const found: Array<{ attributes: string; content: string }> = [];
  let cursor = 0;
  while (cursor < xml.length) {
    const start = lower.indexOf(openToken, cursor);
    if (start < 0) break;
    const boundary = lower[start + openToken.length];
    if (boundary && boundary !== ">" && boundary !== "/" && !/\s/.test(boundary)) {
      cursor = start + openToken.length;
      continue;
    }
    const openEnd = lower.indexOf(">", start);
    if (openEnd < 0) break;
    const closeStart = lower.indexOf(closeToken, openEnd + 1);
    if (closeStart < 0) break;
    const closeEnd = lower.indexOf(">", closeStart);
    if (closeEnd < 0) break;
    found.push({ attributes: xml.slice(start + openToken.length, openEnd), content: xml.slice(openEnd + 1, closeStart) });
    cursor = closeEnd + 1;
  }
  return found;
}

function blocks(xml: string, tag: string): string[] {
  return taggedBlocks(xml, tag).map((item) => item.content);
}

function attribute(attributes: string, name: string): string | undefined {
  const lower = attributes.toLowerCase();
  const marker = name.toLowerCase() + "=";
  const start = lower.indexOf(marker);
  if (start < 0) return undefined;
  const valueStart = start + marker.length;
  const quote = attributes[valueStart];
  if (quote !== "'" && quote !== '"') return undefined;
  const end = attributes.indexOf(quote, valueStart + 1);
  return end < 0 ? undefined : decodeXml(attributes.slice(valueStart + 1, end));
}

function element(xml: string, tag: string): string | undefined {
  const found = blocks(xml, tag)[0];
  return found === undefined ? undefined : textContent(found);
}

function parseAuthors(xml: string): string[] {
  return blocks(xml, "author").map((author) => {
    const forename = element(author, "forename");
    const surname = element(author, "surname");
    const collective = element(author, "orgName");
    return [forename, surname].filter(Boolean).join(" ") || collective || textContent(author);
  }).filter(Boolean).slice(0, 100);
}

function parseReferences(xml: string): GrobidReference[] {
  return taggedBlocks(xml, "biblStruct").slice(0, 500).map((entry) => {
    const raw = entry.content;
    const doiEntry = taggedBlocks(raw, "idno").find((item) => attribute(item.attributes, "type")?.toLowerCase() === "doi");
    const dateTag = raw.match(/<date[^>]*>/i)?.[0] ?? "";
    const year = attribute(dateTag, "when")?.slice(0, 4)
      ?? element(raw, "date")?.match(/[0-9]{4}/)?.[0];
    return {
      id: attribute(entry.attributes, "xml:id") ?? attribute(entry.attributes, "id"),
      title: element(raw, "title"),
      authors: parseAuthors(raw),
      year,
      doi: doiEntry ? textContent(doiEntry.content) : undefined,
      raw: textContent(raw).slice(0, 2000),
    };
  });
}

function parsePages(body: string): Array<{ pageNumber: number; text: string }> {
  const markers = [...body.matchAll(/<pb([^>]*)>/gi)];
  const pages: Array<{ pageNumber: number; text: string }> = [];
  for (let index = 0; index < markers.length; index += 1) {
    const marker = markers[index]!;
    const end = (marker.index ?? 0) + marker[0].length;
    const nextStart = markers[index + 1]?.index ?? body.length;
    const pageNumber = Number(attribute(marker[1] ?? "", "n"));
    if (Number.isInteger(pageNumber) && pageNumber > 0) pages.push({ pageNumber, text: textContent(body.slice(end, nextStart)) });
  }
  return pages.sort((a, b) => a.pageNumber - b.pageNumber);
}

async function readBoundedText(response: Response, maxBytes: number): Promise<string> {
  const declared = Number(response.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) throw new Error("GROBID response exceeds configured size limit");
  const reader = response.body?.getReader();
  if (!reader) throw new Error("GROBID returned an empty response");
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new Error("GROBID response exceeds configured size limit");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { merged.set(chunk, offset); offset += chunk.byteLength; }
  return new TextDecoder().decode(merged);
}

export class GrobidHttpProvider implements DocumentIntelligenceProvider {
  readonly name = "grobid";
  private readonly endpoint: URL;
  private readonly timeoutMs: number;
  private readonly maxRequestBytes: number;
  private readonly maxResponseBytes: number;
  private readonly fetcher: typeof globalThis.fetch;

  constructor(config: GrobidHttpProviderConfig) {
    this.endpoint = endpointUrl(config.endpoint);
    this.timeoutMs = boundedInteger(config.timeoutMs, 90_000, 1_000, 300_000, "GROBID timeout");
    this.maxRequestBytes = boundedInteger(config.maxRequestBytes, 24 * 1024 * 1024, 1, 100 * 1024 * 1024, "GROBID request limit");
    this.maxResponseBytes = boundedInteger(config.maxResponseBytes, 8 * 1024 * 1024, 1024, 32 * 1024 * 1024, "GROBID response limit");
    this.fetcher = config.fetch ?? globalThis.fetch;
  }

  async extract(request: DocumentExtractionRequest): Promise<ProviderExtractedDocument> {
    if (!request.documentId || !request.filename.trim()) throw new Error("GROBID request requires document identity");
    if (!request.content.byteLength) throw new Error("GROBID request contains no document bytes");
    if (request.content.byteLength > this.maxRequestBytes) throw new Error("GROBID request exceeds configured size limit");
    if (request.contentType !== "application/pdf") throw new Error("GROBID currently accepts PDF documents only");

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const form = new FormData();
      form.append("input", new Blob([request.content], { type: request.contentType }), request.filename);
      form.append("consolidateHeader", "0");
      form.append("consolidateCitations", "0");
      const response = await this.fetcher(this.endpoint, { method: "POST", body: form, redirect: "error", signal: controller.signal });
      if (!response.ok) {
        await response.body?.cancel().catch(() => undefined);
        throw new Error(`GROBID returned HTTP ${response.status}`);
      }
      const tei = await readBoundedText(response, this.maxResponseBytes);
      if (!tei.includes("<TEI") || !tei.includes("</TEI>")) throw new Error("GROBID returned malformed or non-TEI XML");

      const header = blocks(tei, "teiHeader")[0] ?? "";
      const body = blocks(tei, "body")[0] ?? "";
      const title = element(header, "title");
      const authors = parseAuthors(header);
      const dateTag = header.match(/<date[^>]*>/i)?.[0] ?? "";
      const year = attribute(dateTag, "when")?.slice(0, 4) ?? element(header, "date")?.match(/[0-9]{4}/)?.[0];
      const abstract = element(header, "abstract");
      const bodyText = textContent(body);
      const text = [title, abstract, bodyText].filter(Boolean).join("\n\n");
      const pages = parsePages(body);
      const sourceRefs: SourceRef[] = pages.filter((page) => page.text.trim()).map((page) => ({
        documentId: String(request.documentId), documentName: request.filename, page: page.pageNumber,
        excerpt: page.text.slice(0, 200), extractionMethod: "grobid", confidence: 0.86,
      }));
      if (!sourceRefs.length && text.trim()) sourceRefs.push({
        documentId: String(request.documentId), documentName: request.filename, page: null,
        excerpt: text.slice(0, 200), extractionMethod: "grobid", confidence: 0.82,
      });
      const references = parseReferences(tei);
      const warnings: string[] = [];
      if (!bodyText) warnings.push("GROBID returned no body text; inspect the source PDF and service logs.");
      if (!references.length) warnings.push("No bibliography entries were extracted.");
      return {
        documentId: request.documentId, documentName: request.filename, kind: "text_pdf", text, pages, tables: [],
        sourceRefs, warnings,
        metadata: { provider: "grobid", format: "TEI", title, authors, year, references, referenceCount: references.length, pageProvenance: pages.length > 0 },
      };
    } catch (error) {
      if (controller.signal.aborted) throw new Error("GROBID request timed out");
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  async healthCheck(): Promise<{ available: boolean; status: string }> {
    const healthUrl = new URL("/api/isalive", this.endpoint);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Math.min(this.timeoutMs, 5_000));
    try {
      const response = await this.fetcher(healthUrl, { method: "GET", redirect: "error", signal: controller.signal });
      const body = (await readBoundedText(response, 4096)).trim();
      return { available: response.ok && /^(true|ok|alive|1)$/i.test(body), status: response.ok ? body.slice(0, 80) : `HTTP ${response.status}` };
    } catch (error) {
      return { available: false, status: controller.signal.aborted ? "timeout" : error instanceof Error ? error.message.slice(0, 120) : "unavailable" };
    } finally {
      clearTimeout(timer);
    }
  }
}
