import test from "node:test";
import assert from "node:assert/strict";
import { FirecrawlLocalClient, startFirecrawlLocal } from "../src/index.js";

function fakeFetch(expected) {
  const calls = [];
  const fetchImpl = async (url, options = {}) => {
    calls.push({ url, options });
    const next = expected.shift() ?? { status: 200, body: {} };
    return {
      ok: next.status >= 200 && next.status < 300,
      status: next.status,
      text: async () => JSON.stringify(next.body),
    };
  };
  return { fetchImpl, calls };
}

test("only accepts loopback API endpoints", () => {
  assert.throws(() => new FirecrawlLocalClient({ baseUrl: "https://firecrawl.dev" }), /loopback/);
});

test("health check uses local API", async () => {
  const { fetchImpl, calls } = fakeFetch([{ status: 200, body: { status: "ok" } }]);
  const client = new FirecrawlLocalClient({ fetchImpl });
  assert.deepEqual(await client.health(), { status: "ok" });
  assert.equal(calls[0].url, "http://127.0.0.1:3002/health");
});

test("waits for the local service to become ready", async () => {
  const { fetchImpl, calls } = fakeFetch([
    { status: 503, body: { error: "starting" } },
    { status: 200, body: { status: "ok" } },
  ]);
  const client = new FirecrawlLocalClient({ fetchImpl });
  assert.deepEqual(await client.waitUntilReady({ timeoutMs: 1000, intervalMs: 1 }), { status: "ok" });
  assert.equal(calls.length, 2);
});

test("scrape posts markdown request and optional bearer token", async () => {
  const { fetchImpl, calls } = fakeFetch([{ status: 200, body: { success: true, markdown: "hello" } }]);
  const client = new FirecrawlLocalClient({ fetchImpl, token: "local-token" });
  const result = await client.scrape("https://example.org", { formats: ["markdown"] });
  assert.equal(result.markdown, "hello");
  assert.equal(calls[0].options.method, "POST");
  assert.equal(calls[0].options.headers.authorization, "Bearer local-token");
  assert.deepEqual(JSON.parse(calls[0].options.body), {
    url: "https://example.org/", formats: ["markdown"],
  });
});

test("map and crawl lifecycle use local v2 routes", async () => {
  const { fetchImpl, calls } = fakeFetch([
    { status: 200, body: { links: ["https://example.org/a"] } },
    { status: 200, body: { id: "crawl_1" } },
    { status: 200, body: { status: "completed" } },
    { status: 200, body: { success: true } },
  ]);
  const client = new FirecrawlLocalClient({ fetchImpl });
  await client.map("https://example.org");
  await client.crawl("https://example.org", { limit: 10 });
  await client.getCrawl("crawl_1");
  await client.cancelCrawl("crawl_1");
  assert.deepEqual(calls.map(x => x.url), [
    "http://127.0.0.1:3002/v2/map",
    "http://127.0.0.1:3002/v2/crawl",
    "http://127.0.0.1:3002/v2/crawl/crawl_1",
    "http://127.0.0.1:3002/v2/crawl/crawl_1",
  ]);
  assert.equal(calls[3].options.method, "DELETE");
});

test("rejects malformed target URLs", () => {
  const client = new FirecrawlLocalClient({ fetchImpl: async () => { throw new Error("should not fetch"); } });
  assert.throws(() => client.scrape("file:///etc/passwd"), /http\(s\)/);
});

test("reports API errors", async () => {
  const { fetchImpl } = fakeFetch([{ status: 503, body: { error: "busy" } }]);
  const client = new FirecrawlLocalClient({ fetchImpl });
  await assert.rejects(() => client.health(), /busy/);
});

test("launcher forces cloud fallback off and loopback binding", () => {
  let observed;
  const fakeSpawn = (...args) => { observed = args; return { pid: 123 }; };
  const child = startFirecrawlLocal({ spawnImpl: fakeSpawn, env: { PATH: "/bin" }, port: 3456 });
  assert.equal(child.pid, 123);
  assert.equal(observed[0], "firecrawl-local");
  assert.deepEqual(observed[1], ["serve", "--host", "127.0.0.1", "--port", "3456"]);
  assert.equal(observed[2].env.FIRECRAWL_CLOUD, "off");
});
