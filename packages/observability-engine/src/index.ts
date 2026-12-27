/** Structured telemetry, safe audit events, metrics and health probes. */
export type LogLevel = "debug" | "info" | "warn" | "error";
export interface LogRecord { readonly level: LogLevel; readonly message: string; readonly timestamp: string; readonly attributes: Readonly<Record<string, unknown>> }
export interface TelemetryExporter { exportLog(record: LogRecord): Promise<void>; exportMetric?(metric: MetricRecord): Promise<void>; exportAudit?(event: AuditEvent): Promise<void>; exportSpan?(span: SpanRecord): Promise<void> }
const SECRET_KEY = /(password|secret|token|authorization|cookie|api.?key|private.?key|credential)/i;
export function redact(value: unknown, depth = 0): unknown {
  if (depth > 8) return "[TRUNCATED]";
  if (Array.isArray(value)) return value.map(item => redact(item, depth + 1));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([key, item]) => [key, SECRET_KEY.test(key) ? "[REDACTED]" : redact(item, depth + 1)]));
  }
  if (typeof value === "string" && value.length > 4000) return value.slice(0, 4000) + "[TRUNCATED]";
  return value;
}
export class StructuredLogger {
  constructor(private readonly exporter: TelemetryExporter, private readonly base: Readonly<Record<string, unknown>> = {}) {}
  async log(level: LogLevel, message: string, attributes: Record<string, unknown> = {}): Promise<void> {
    await this.exporter.exportLog({ level, message, timestamp: new Date().toISOString(), attributes: redact({ ...this.base, ...attributes }) as Record<string, unknown> });
  }
  debug(message: string, attributes?: Record<string, unknown>) { return this.log("debug", message, attributes); }
  info(message: string, attributes?: Record<string, unknown>) { return this.log("info", message, attributes); }
  warn(message: string, attributes?: Record<string, unknown>) { return this.log("warn", message, attributes); }
  error(message: string, attributes?: Record<string, unknown>) { return this.log("error", message, attributes); }
}

export interface SpanRecord {
  readonly name: string; readonly traceId: string; readonly spanId: string; readonly parentSpanId?: string;
  readonly startedAt: string; readonly endedAt: string; readonly durationMs: number;
  readonly status: "ok" | "error"; readonly attributes: Readonly<Record<string, unknown>>;
  readonly events: readonly { readonly name: string; readonly timestamp: string; readonly attributes: Readonly<Record<string, unknown>> }[];
  readonly error?: string;
}
export interface SpanHandle {
  setAttribute(key: string, value: unknown): void;
  addEvent(name: string, attributes?: Record<string, unknown>): void;
  recordException(error: unknown): void;
  end(status?: "ok" | "error"): Promise<void>;
}
let spanSequence = 0;
function newTraceId(): string { spanSequence += 1; return Date.now().toString(36) + spanSequence.toString(36).padStart(6, "0"); }
export class Tracer {
  constructor(private readonly exporter: TelemetryExporter) {}
  startSpan(name: string, options: { traceId?: string; parentSpanId?: string; attributes?: Record<string, unknown> } = {}): SpanHandle {
    if (!name.trim()) throw new Error("Span name is required");
    const traceId = options.traceId ?? newTraceId();
    const spanId = newTraceId();
    const started = Date.now();
    const startedAt = new Date(started).toISOString();
    const attributes: Record<string, unknown> = { ...(options.attributes ?? {}) };
    const events: { name: string; timestamp: string; attributes: Record<string, unknown> }[] = [];
    let status: "ok" | "error" = "ok";
    let errorMessage: string | undefined;
    let ended = false;
    const exporter = this.exporter;
    return {
      setAttribute(key, value) { if (!ended) attributes[key] = value; },
      addEvent(eventName, eventAttributes = {}) { if (!ended) events.push({ name: eventName, timestamp: new Date().toISOString(), attributes: redact(eventAttributes) as Record<string, unknown> }); },
      recordException(error) { if (!ended) { status = "error"; errorMessage = error instanceof Error ? error.name : "unknown_error"; } },
      async end(finalStatus) {
        if (ended) return;
        ended = true;
        if (finalStatus === "error" || status !== "error") { if (finalStatus) status = finalStatus; }
        const record: SpanRecord = {
          name, traceId, spanId, startedAt, endedAt: new Date().toISOString(), durationMs: Math.max(0, Date.now() - started),
          status, attributes: redact(attributes) as Record<string, unknown>, events,
          ...(options.parentSpanId ? { parentSpanId: options.parentSpanId } : {}),
          ...(errorMessage ? { error: errorMessage } : {})
        };
        await exporter.exportSpan?.(record);
      }
    };
  }
}

export interface MetricRecord { readonly name: string; readonly value: number; readonly unit: string; readonly timestamp: string; readonly attributes: Readonly<Record<string, string | number | boolean>> }
export class Metrics {
  constructor(private readonly exporter: TelemetryExporter) {}
  async record(name: string, value: number, unit = "count", attributes: Record<string, string | number | boolean> = {}): Promise<void> {
    if (!name.trim() || !Number.isFinite(value)) throw new Error("Metric name and finite value are required");
    await this.exporter.exportMetric?.({ name, value, unit, timestamp: new Date().toISOString(), attributes: redact(attributes) as Record<string, string | number | boolean> });
  }
}
export interface AuditEvent { readonly id: string; readonly tenantId: string; readonly actorId: string; readonly action: string; readonly resourceType: string; readonly resourceId: string; readonly occurredAt: string; readonly outcome: "success" | "failure" | "denied"; readonly correlationId?: string; readonly metadata?: Readonly<Record<string, unknown>> }
export interface AuditSink { append(event: AuditEvent): Promise<void> }
export class AuditLogger {
  constructor(private readonly sink: AuditSink) {}
  async record(event: AuditEvent): Promise<void> {
    if (!event.id || !event.tenantId || !event.actorId || !event.action || !event.resourceType || !event.resourceId) throw new Error("Audit event identity fields are required");
    await this.sink.append({ ...event, metadata: redact(event.metadata ?? {}) as Record<string, unknown> });
  }
}
export interface HealthCheck { readonly name: string; check(): Promise<{ readonly status: "ok" | "degraded" | "down"; readonly detail?: string }> }
export async function runHealthChecks(checks: readonly HealthCheck[], timeoutMs = 2000): Promise<{ readonly status: "ok" | "degraded" | "down"; readonly checks: readonly { name: string; status: "ok" | "degraded" | "down"; detail?: string }[] }> {
  const results = await Promise.all(checks.map(async check => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const result = await Promise.race([check.check(), new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("timeout")), timeoutMs); })]);
      return { name: check.name, ...result };
    } catch (error) { return { name: check.name, status: "down" as const, detail: error instanceof Error ? (error.message === "timeout" ? "timeout" : error.name) : "check_failed" }; }
    finally { if (timer) clearTimeout(timer); }
  }));
  const status = results.some(r => r.status === "down") ? "down" : results.some(r => r.status === "degraded") ? "degraded" : "ok";
  return { status, checks: results };
}
export class InMemoryTelemetryExporter implements TelemetryExporter, AuditSink {
  readonly logs: LogRecord[] = []; readonly metrics: MetricRecord[] = []; readonly audits: AuditEvent[] = []; readonly spans: SpanRecord[] = [];
  async exportLog(record: LogRecord) { this.logs.push(record); }
  async exportMetric(metric: MetricRecord) { this.metrics.push(metric); }
  async exportSpan(span: SpanRecord) { this.spans.push(span); }
  async exportAudit(event: AuditEvent) { this.audits.push(event); }
  async append(event: AuditEvent) { this.audits.push(event); }
}

export { LangfuseOtelExporter, spanToLangfuseOtel, type LangfuseOtelConfig } from "./langfuse-otel.js";
