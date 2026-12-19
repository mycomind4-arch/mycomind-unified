import { spawn } from "node:child_process";

const LOOPBACK = new Set(["localhost", "127.0.0.1", "::1"]);

function normalizeBaseUrl(value) {
  const url = new URL(value);
  if (!["http:", "https:"].includes(url.protocol) || !LOOPBACK.has(url.hostname)) {
    throw new TypeError("Firecrawl Local must be addressed through a loopback URL.");
  }
  if (url.username || url.password) throw new TypeError("Do not embed credentials in the URL.");
  return url.toString().replace(/\/$/, "");
}

function validateTarget(value) {
  const url = new URL(value);
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
    throw new TypeError("Target must be an http(s) URL without embedded credentials.");
  }
  return url.toString();
}

export class FirecrawlLocalClient {
  constructor({ baseUrl = process.env.FIRECRAWL_LOCAL_URL ?? "http://127.0.0.1:3002",
                token = process.env.FIRECRAWL_LOCAL_TOKEN, fetchImpl = globalThis.fetch } = {}) {
    if (typeof fetchImpl !== "function") throw new TypeError("A Fetch-compatible implementation is required.");
    this.baseUrl = normalizeBaseUrl(baseUrl);
    this.token = token;
    this.fetch = fetchImpl;
  }

  async request(path, { method = "GET", body } = {}) {
    const headers = { accept: "application/json" };
    if (body !== undefined) headers["content-type"] = "application/json";
    if (this.token) headers.authorization = "Bearer " + this.token;
    const response = await this.fetch(this.baseUrl + path, {
      method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const raw = await response.text();
    let data;
    try { data = raw ? JSON.parse(raw) : {}; } catch { data = { raw }; }
    if (!response.ok) {
      const message = data?.error ?? data?.message ?? ("HTTP " + response.status);
      throw new Error("Firecrawl Local " + method + " " + path + " failed: " + message);
    }
    return data;
  }

  health() { return this.request("/health"); }

  async waitUntilReady({ timeoutMs = 15000, intervalMs = 250 } = {}) {
    if (timeoutMs < 1 || intervalMs < 1) throw new RangeError("Timeout and interval must be positive.");
    const deadline = Date.now() + timeoutMs;
    let lastError;
    while (Date.now() < deadline) {
      try { return await this.health(); }
      catch (error) {
        lastError = error;
        await new Promise(resolve => setTimeout(resolve, intervalMs));
      }
    }
    throw new Error("Firecrawl Local did not become ready before timeout.", { cause: lastError });
  }

  scrape(url, { formats = ["markdown"], ...options } = {}) {
    return this.request("/v2/scrape", {
      method: "POST", body: { url: validateTarget(url), formats, ...options },
    });
  }

  map(url, options = {}) {
    return this.request("/v2/map", {
      method: "POST", body: { url: validateTarget(url), ...options },
    });
  }

  crawl(url, options = {}) {
    return this.request("/v2/crawl", {
      method: "POST", body: { url: validateTarget(url), ...options },
    });
  }

  getCrawl(id) {
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(id)) throw new TypeError("Invalid crawl id.");
    return this.request("/v2/crawl/" + encodeURIComponent(id));
  }

  cancelCrawl(id) {
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(id)) throw new TypeError("Invalid crawl id.");
    return this.request("/v2/crawl/" + encodeURIComponent(id), { method: "DELETE" });
  }
}

export function startFirecrawlLocal({ binary = "firecrawl-local", port = 3002,
                                      spawnImpl = spawn, env = process.env } = {}) {
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new RangeError("port must be 1..65535");
  return spawnImpl(binary, ["serve", "--host", "127.0.0.1", "--port", String(port)], {
    env: { ...env, FIRECRAWL_CLOUD: "off" },
    stdio: "inherit",
  });
}
