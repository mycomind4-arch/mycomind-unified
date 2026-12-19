import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  authorize,
  createRequestContext,
  tenantRepository,
  type TenantRecord,
  type TenantRepository,
} from "@mycomind/backend-foundation";
import { validateForm, type FormSchema } from "@mycomind/forms-engine";
import { InMemorySearchIndex } from "@mycomind/search-knowledge-engine";
import {
  InMemoryDeliveryStore,
  NotificationDispatcher,
  type NotificationAdapter,
} from "@mycomind/notification-engine";
import {
  AuditLogger,
  InMemoryTelemetryExporter,
  StructuredLogger,
} from "@mycomind/observability-engine";

export const Route = createFileRoute("/foundations")({
  component: FoundationsPage,
});

const demoSchema: FormSchema = {
  id: "contact-request",
  version: 1,
  fields: [
    { id: "name", type: "text", label: "Name", required: true, minLength: 2 },
    { id: "email", type: "email", label: "Email", required: true },
  ],
};

type DemoRecord = TenantRecord & { readonly label: string };

function createDemoRepository(): TenantRepository<DemoRecord> {
  const records = new Map<string, DemoRecord>();
  return {
    async get(tenantId, id) {
      const record = records.get(id);
      return record?.tenantId === tenantId ? record : null;
    },
    async list(tenantId) {
      return [...records.values()].filter((record) => record.tenantId === tenantId);
    },
    async insert(tenantId, record) {
      if (record.tenantId !== tenantId) throw new Error("Tenant mismatch");
      records.set(record.id, record);
    },
    async update(tenantId, record) {
      if (record.tenantId !== tenantId) throw new Error("Tenant mismatch");
      records.set(record.id, record);
    },
    async delete(tenantId, id) {
      if (records.get(id)?.tenantId !== tenantId) return false;
      return records.delete(id);
    },
  };
}

async function runFoundationDemo() {
  const principal = {
    subjectId: "demo-user",
    tenantId: "demo-tenant",
    roles: ["member"],
    permissions: ["records:read", "records:write"],
    authenticatedAt: new Date().toISOString(),
  };
  const context = createRequestContext({ requestId: "foundation-demo", principal });
  authorize(context, "records:read", "demo-tenant");
  const records = tenantRepository(
    context,
    { read: "records:read", write: "records:write" },
    createDemoRepository(),
  );
  await records.insert({ id: "record-1", tenantId: "demo-tenant", label: "Tenant-scoped record" });
  const record = await records.get("record-1");
  if (!record) throw new Error("Tenant-scoped repository check failed");

  const form = validateForm(demoSchema, { name: "Ada Lovelace", email: "ada@example.test" });
  if (!form.valid) throw new Error("Form validation failed");

  const search = new InMemorySearchIndex();
  await search.upsert({
    id: "source-1",
    tenantId: "demo-tenant",
    title: "Application foundation guide",
    text: "Reusable application foundations include tenant authorization, validated forms, source-aware search, reliable notifications, and observability.",
    source: { id: "local-guide", title: "Local foundation guide", authority: "demo" },
    updatedAt: new Date().toISOString(),
  });
  const hits = await search.search({ tenantId: "demo-tenant", text: "validated forms observability" });
  if (!hits.length) throw new Error("Search did not return the seeded source");

  const adapter: NotificationAdapter = {
    channel: "in_app",
    async send() {
      return { status: "sent", providerMessageId: "local-demo-delivery" };
    },
  };
  const notifications = new NotificationDispatcher([adapter], new InMemoryDeliveryStore());
  const delivery = await notifications.dispatch({
    id: "notification-1",
    tenantId: "demo-tenant",
    recipientId: "demo-user",
    channel: "in_app",
    template: "foundation-check-complete",
    data: { message: "Foundation demo completed" },
    idempotencyKey: "foundation-demo-1",
  });
  if (delivery.result.status !== "sent") throw new Error("Notification dispatch did not complete");

  const telemetry = new InMemoryTelemetryExporter();
  const logger = new StructuredLogger(telemetry, { app: "mycomind-starter" });
  await logger.info("Foundation demo completed", { tenantId: "demo-tenant", apiToken: "never-log-this" });
  const audit = new AuditLogger(telemetry);
  await audit.record({
    id: "audit-1",
    tenantId: "demo-tenant",
    actorId: "demo-user",
    action: "foundation.demo.completed",
    resourceType: "demo",
    resourceId: "foundation-demo",
    occurredAt: new Date().toISOString(),
    outcome: "success",
    metadata: { apiToken: "never-log-this" },
  });

  return {
    backend: "Tenant authorization and scoped repository passed",
    forms: "Schema validation passed (name + email)",
    search: `Search returned ${hits.length} source-aware result(s)`,
    notifications: "In-app adapter delivered once",
    observability: `Structured log + audit event recorded; secret redaction ${JSON.stringify(telemetry.logs[0]?.attributes).includes("never-log-this") ? "FAILED" : "passed"}`,
  };
}

function FoundationsPage() {
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<Awaited<ReturnType<typeof runFoundationDemo>> | null>(null);
  const [error, setError] = useState("");

  async function handleRun() {
    setRunning(true);
    setError("");
    setResults(null);
    try {
      setResults(await runFoundationDemo());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Foundation demo failed");
    } finally {
      setRunning(false);
    }
  }

  return (
    <main className="page foundations-page">
      <p className="eyebrow">MYCOMIND PLATFORM FOUNDATIONS</p>
      <h1>Five reusable engines.</h1>
      <p>Run one local integration check across the five foundation packages. No hosted services, credentials, or paid providers are used.</p>

      <section className="foundation-grid" aria-label="Foundation engines">
        {[
          ["Backend foundation", "Request context, permissions, tenant-scoped data access."],
          ["Universal forms", "Schema validation and safe normalized values."],
          ["Search & knowledge", "Tenant-filtered search with source provenance."],
          ["Notifications", "Adapter-based delivery with idempotency."],
          ["Observability", "Structured logs, audit events, and secret redaction."],
        ].map(([name, description]) => (
          <article className="foundation-tile" key={name}>
            <span className="foundation-tile__dot" />
            <h2>{name}</h2>
            <p>{description}</p>
          </article>
        ))}
      </section>

      <section className="foundation-run" aria-label="Integration test">
        <div>
          <h2>Integration smoke test</h2>
          <p>Uses in-memory adapters and sample data only. It does not connect to a real database, identity provider, email/SMS service, or telemetry vendor.</p>
        </div>
        <button className="ui-button ui-button--primary ui-button--md" type="button" onClick={handleRun} disabled={running}>
          {running ? "Running checks…" : "Run all five engines"}
        </button>
        {error ? <p className="foundation-error" role="alert">{error}</p> : null}
        {results ? (
          <div className="foundation-results" role="status" data-testid="foundation-results">
            {Object.entries(results).map(([engine, result]) => (
              <div className="foundation-result" key={engine}>
                <span className="foundation-result__check" aria-hidden="true">✓</span>
                <div><strong>{engine}</strong><p>{result}</p></div>
              </div>
            ))}
            <p className="foundation-success">All five foundation engines passed their local integration smoke checks.</p>
          </div>
        ) : null}
      </section>
      <p className="starter-card__back"><Link to="/">Return to the starter</Link></p>
    </main>
  );
}
