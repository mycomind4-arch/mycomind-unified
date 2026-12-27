import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { GrobidHttpProvider } from "../src/index.js";

const request = {
  documentId: "paper-1",
  filename: "research.pdf",
  contentType: "application/pdf",
  content: new Uint8Array([0, 1, 2, 255]),
};

const tei = `<?xml version="1.0" encoding="UTF-8"?>
<TEI xmlns="http://www.tei-c.org/ns/1.0">
 <teiHeader><fileDesc><titleStmt><title>Reliable Systems &amp; Agents</title>
 <author><persName><forename>Jane</forename><surname>Doe</surname></persName></author></titleStmt>
 <publicationStmt><date when="2024-03-01">2024</date></publicationStmt>
 <profileDesc><abstract><p>A short abstract.</p></abstract></profileDesc></fileDesc></teiHeader>
 <text><body><pb n="1"/><div><p>First page text.</p></div><pb n="2"/><div><p>Second page text.</p></div></body>
 <back><listBibl><biblStruct xml:id="b0"><analytic><title level="a">Prior Work</title>
 <author><persName><forename>Alex</forename><surname>Smith</surname></persName></author></analytic>
 <monogr><imprint><date when="2021"/></imprint><idno type="DOI">10.1000/example</idno></monogr></biblStruct></listBibl></back></text>
</TEI>`;

function provider(fetch: typeof globalThis.fetch) {
  return new GrobidHttpProvider({ endpoint: "http://127.0.0.1:8070", fetch });
}

test("GROBID restricts endpoint protocols, paths and credentials", () => {
  for (const endpoint of [
    "http://example.com",
    "http://192.168.1.10:8070",
    "https://user:pass@example.com",
    "https://grobid.example/api?token=secret",
    "https://grobid.example/other",
  ]) assert.throws(() => new GrobidHttpProvider({ endpoint }));
  assert.equal(new GrobidHttpProvider({ endpoint: "http://localhost:8070/api" }).name, "grobid");
  assert.equal(new GrobidHttpProvider({ endpoint: "https://grobid.example" }).name, "grobid");
});

test("GROBID submits bounded PDF multipart data and extracts TEI metadata, pages and references", async (t) => {
  let submittedUrl = "";
  let submittedForm: FormData | undefined;
  const fetcher = async (input: URL | RequestInfo, init?: RequestInit) => {
    submittedUrl = String(input);
    submittedForm = init?.body as FormData;
    assert.equal(init?.method, "POST");
    assert.equal(init?.redirect, "error");
    return new Response(tei, { headers: { "content-type": "application/xml" } });
  };
  t.mock.method(globalThis, "fetch", fetcher);
  const result = await provider(fetcher).extract(request);
  assert.equal(submittedUrl, "http://127.0.0.1:8070/api/processFulltextDocument");
  assert.ok(submittedForm);
  assert.equal((submittedForm.get("input") as File).name, "research.pdf");
  assert.equal(submittedForm.get("consolidateHeader"), "0");
  assert.equal(result.text.includes("First page text."), true);
  assert.equal(result.pages.length, 2);
  assert.deepEqual(result.pages.map((page) => page.pageNumber), [1, 2]);
  assert.equal(result.sourceRefs[1]?.page, 2);
  const metadata = result.metadata as { title?: string; authors?: string[]; year?: string; references?: Array<{ id?: string; doi?: string; year?: string }> };
  assert.equal(metadata.title, "Reliable Systems & Agents");
  assert.deepEqual(metadata.authors, ["Jane Doe"]);
  assert.equal(metadata.year, "2024");
  assert.equal(metadata.references?.[0]?.id, "b0");
  assert.equal(metadata.references?.[0]?.doi, "10.1000/example");
  assert.equal(metadata.references?.[0]?.year, "2021");
});

test("GROBID preserves unlocated provenance rather than inventing a page number", async () => {
  const fetcher = async () => new Response("<TEI><teiHeader><title>Paper</title></teiHeader><text><body><p>Unlocated body.</p></body></text></TEI>");
  const result = await provider(fetcher).extract(request);
  assert.deepEqual(result.pages, []);
  assert.equal(result.sourceRefs[0]?.page, null);
  assert.equal(result.sourceRefs[0]?.extractionMethod, "grobid");
});

test("GROBID rejects non-PDF, missing identity, empty and oversized input before network access", async (t) => {
  let calls = 0;
  const fetcher = async () => { calls += 1; return new Response(tei); };
  const instance = new GrobidHttpProvider({ endpoint: "http://localhost:8070", maxRequestBytes: 4, fetch: fetcher });
  await assert.rejects(instance.extract({ ...request, contentType: "text/plain" }), /PDF/);
  await assert.rejects(instance.extract({ ...request, filename: " " }), /identity/);
  await assert.rejects(instance.extract({ ...request, content: new Uint8Array() }), /no document bytes/);
  await assert.rejects(instance.extract({ ...request, content: new Uint8Array(5) }), /size limit/);
  assert.equal(calls, 0);
});

test("GROBID rejects malformed TEI and HTTP errors", async () => {
  await assert.rejects(provider(async () => new Response("not XML")).extract(request), /malformed/);
  await assert.rejects(provider(async () => new Response("unavailable", { status: 503 })).extract(request), /HTTP 503/);
});

test("GROBID health check uses the documented local liveness endpoint", async () => {
  let url = "";
  const fetcher = async (input: URL | RequestInfo) => {
    url = String(input);
    return new Response("true");
  };
  const result = await new GrobidHttpProvider({ endpoint: "http://localhost:8070", fetch: fetcher }).healthCheck();
  assert.equal(url, "http://localhost:8070/api/isalive");
  assert.deepEqual(result, { available: true, status: "true" });
});

test("GROBID validates bounded configuration", () => {
  assert.throws(() => new GrobidHttpProvider({ endpoint: "https://grobid.example", timeoutMs: 0 }), /timeout/);
  assert.throws(() => new GrobidHttpProvider({ endpoint: "https://grobid.example", maxResponseBytes: 10 }), /response limit/);
});
