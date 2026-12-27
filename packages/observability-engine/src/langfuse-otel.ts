import { createHash } from "node:crypto";
import type { LogRecord, SpanRecord, TelemetryExporter } from "./index.js";

export type LangfuseOtelConfig = {
  baseUrl: string;
  publicKey: string;
  secretKey: string;
  timeoutMs?: number;
  fetcher?: typeof fetch;
};

const SAFE_METADATA_KEYS = new Set([
  "provider", "model", "taskClass", "agentId", "runId", "capabilityId",
  "toolName", "status", "errorCode", "durationMs", "specialistCount",
  "toolCalls", "filesChanged", "environment", "release"
]);

function stableHex(value: string, length: 32 | 16): string {
  return createHash("sha256").update(value).digest("hex").slice(0, length);
}

function toUnixNano(value: string): string {
  const milliseconds = Date.parse(value);
  if (!Number.isFinite(milliseconds)) throw new Error("Span timestamp is invalid.");
  return (BigInt(milliseconds) * 1_000_000n).toString();
}

function safeMetadata(attributes: Readonly<Record<string, unknown>>) {
  return Object.entries(attributes)
    .filter(([key, value]) => SAFE_METADATA_KEYS.has(key) && (
      typeof value === "string" || typeof value === "number" || typeof value === "boolean"
    ))
    .filter(([, value]) => typeof value !== "string" || value.length <= 160)
    .map(([key, value]) => ({
      key: `langfuse.observation.metadata.${key}`,
      value: typeof value === "string" ? { stringValue: value } :
        typeof value === "boolean" ? { boolValue: value } : { intValue: String(value) }
    }));
}

export function spanToLangfuseOtel(span: SpanRecord) {
  return {
    traceId: stableHex(span.traceId, 32),
    spanId: stableHex(span.spanId, 16),
    ...(span.parentSpanId ? { parentSpanId: stableHex(span.parentSpanId, 16) } : {}),
    name: span.name.slice(0, 160),
    startTimeUnixNano: toUnixNano(span.startedAt),
    endTimeUnixNano: toUnixNano(span.endedAt),
    attributes: [
      { key: "langfuse.observation.type", value: { stringValue: "span" } },
      ...safeMetadata(span.attributes)
    ],
    status: { code: span.status === "error" ? 2 : 1 }
  };
}

/** Sends metadata-only OTLP/HTTP traces to Langfuse. No prompt, input, output or event payload is exported. */
export class LangfuseOtelExporter implements TelemetryExporter {
  private readonly endpoint: string;
  private readonly fetcher: typeof fetch;
  constructor(private readonly config: LangfuseOtelConfig) {
    const url = new URL(config.baseUrl);
    const loopback = ["localhost", "127.0.0.1", "::1"].includes(url.hostname);
    if (url.protocol !== "https:" && !(url.protocol === "http:" && loopback)) {
      throw new Error("Langfuse endpoint must use HTTPS (or HTTP on loopback for local self-hosting).");
    }
    if (url.username || url.password || url.search || url.hash || (url.pathname !== "/" && url.pathname !== "")) throw new Error("Langfuse endpoint must not contain credentials, query parameters or fragments.");
    if (!config.publicKey.trim() || !config.secretKey.trim()) throw new Error("Langfuse project and secret keys are required.");
    this.endpoint = new URL("/api/public/otel/v1/traces", url.origin).toString();
    this.fetcher = config.fetcher || fetch;
  }

  async exportLog(_record: LogRecord): Promise<void> {
    // Logs and arbitrary messages remain local; only explicitly allowlisted spans are exported.
  }

  async exportSpan(span: SpanRecord): Promise<void> {
    const payload = {
      resourceSpans: [{
        resource: { attributes: [{ key: "service.name", value: { stringValue: "MycoMind" } }] },
        scopeSpans: [{
          scope: { name: "mycomind-observability-engine" },
          spans: [spanToLangfuseOtel(span)]
        }]
      }]
    };
    const response = await this.fetcher(this.endpoint, {
      method: "POST",
      redirect: "error",
      headers: {
        Authorization: `Bearer ${this.config.secretKey}`,
        "langfuse-project-id": this.config.publicKey,
        "x-langfuse-ingestion-version": "4",
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(this.config.timeoutMs ?? 5000)
    });
    if (!response.ok) throw new Error(`Langfuse trace export failed (HTTP ${response.status}).`);
  }
}
