const SpanStatusCode = Object.freeze({ OK: 1, ERROR: 2 });
const noOpTracer = { startActiveSpan: async (_name, callback) => callback({ setAttribute() {}, setStatus() {}, recordException() {}, end() {} }) };

/**
 * Thin tracing boundary; export configuration belongs to deployment, not agent code.
 * Source: https://opentelemetry.io/docs/languages/js/instrumentation/
 */
export function createTelemetry({ tracer = noOpTracer } = {}) {
  return {
    async trace(name, attributes, operation) {
      return tracer.startActiveSpan(name, async (span) => {
        try {
          for (const [key, value] of Object.entries(attributes)) span.setAttribute(key, value);
          const result = await operation();
          span.setStatus({ code: SpanStatusCode.OK });
          return result;
        } catch (error) {
          span.recordException?.(error);
          span.setStatus({ code: SpanStatusCode.ERROR, message: error.message });
          throw error;
        } finally {
          span.end();
        }
      });
    }
  };
}

/** Load the optional OpenTelemetry API only when a host explicitly enables it. */
export async function createOpenTelemetry({ tracerName = "studio-control-plane" } = {}) {
  const { trace } = await import("@opentelemetry/api");
  return createTelemetry({ tracer: trace.getTracer(tracerName) });
}
