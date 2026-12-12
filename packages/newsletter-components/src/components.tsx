import * as React from "react";
import type {
  AutomationStep, CampaignDraft, CampaignMetrics, DeliverabilityCheck, NewsletterAudience,
  NewsletterFooterSettings, NewsletterSubscriber, NewsletterTemplate, SegmentField, SegmentOperator, SegmentRule
} from "./types.js";
import { parseSubscriberCsv } from "./csv.js";
import { estimateEmailSize } from "./email-size.js";

const cx = (...values: Array<string | false | null | undefined>) => values.filter(Boolean).join(" ");

export function SubscriberStatusBadge({ status }: { status: "subscribed" | "pending" | "unsubscribed" | "bounced" }) {
  return <span className={cx("nl-status", `nl-subscriber-status--${status}`)}>{status}</span>;
}

export function CampaignStatusBadge({ status }: { status: "draft" | "scheduled" | "sending" | "sent" | "paused" | "failed" }) {
  return <span className={cx("nl-status", `nl-status--${status}`)}>{status}</span>;
}

export function NewsletterTemplateCard({ template, selected = false, onSelect }: {
  template: NewsletterTemplate; selected?: boolean; onSelect?: (id: string) => void;
}) {
  return <button type="button" className={cx("nl-template", selected && "is-selected")} aria-pressed={selected}
    onClick={() => onSelect?.(template.id)} disabled={!onSelect}>
    <span className="nl-template__art" style={{ "--nl-accent": template.accent ?? "#7665d8" } as React.CSSProperties}>
      <span className="nl-template__eyebrow">{template.category}</span><span className="nl-template__line" />
      <span className="nl-template__line nl-template__line--short" /><span className="nl-template__block" />
    </span>
    <span className="nl-template__meta"><strong>{template.name}</strong><small>{template.description}</small></span>
  </button>;
}

export function NewsletterTemplateGallery({ templates, selectedId, onSelect }: {
  templates: NewsletterTemplate[]; selectedId?: string; onSelect: (id: string) => void;
}) {
  return <section className="nl-stack" aria-label="Newsletter templates">
    <div className="nl-section-heading"><div><h3>Choose a starting point</h3><p>Templates are layout presets; your application owns saving and publishing.</p></div><span>{templates.length} templates</span></div>
    <div className="nl-template-grid">{templates.map(template => <NewsletterTemplateCard key={template.id} template={template} selected={selectedId === template.id} onSelect={onSelect} />)}</div>
  </section>;
}

export function CampaignComposer({ value, audiences, onChange, onSave }: {
  value: CampaignDraft; audiences: NewsletterAudience[]; onChange: (value: CampaignDraft) => void; onSave?: () => void;
}) {
  const update = <K extends keyof CampaignDraft>(key: K, next: CampaignDraft[K]) => onChange({ ...value, [key]: next });
  return <form className="nl-card nl-stack" onSubmit={event => { event.preventDefault(); onSave?.(); }}>
    <div className="nl-section-heading"><div><h3>Campaign setup</h3><p>Prepare the message before connecting a delivery provider.</p></div><CampaignStatusBadge status="draft" /></div>
    <div className="nl-form-grid">
      <label className="nl-field"><span>Internal campaign name</span><input value={value.name} onChange={e => update("name", e.target.value)} required /></label>
      <label className="nl-field"><span>Email subject</span><input value={value.subject} onChange={e => update("subject", e.target.value)} required maxLength={150} /></label>
      <label className="nl-field"><span>Preheader</span><input value={value.preheader} onChange={e => update("preheader", e.target.value)} maxLength={200} /></label>
      <label className="nl-field"><span>Audience</span><select value={value.audienceId} onChange={e => update("audienceId", e.target.value)} required><option value="">Choose audience</option>{audiences.map(a => <option key={a.id} value={a.id}>{a.name} · {a.subscriberCount.toLocaleString()}</option>)}</select></label>
      <label className="nl-field"><span>Sender name</span><input value={value.fromName} onChange={e => update("fromName", e.target.value)} required /></label>
      <label className="nl-field"><span>Sender email</span><input type="email" value={value.fromEmail} onChange={e => update("fromEmail", e.target.value)} required /></label>
      <label className="nl-field nl-field--wide"><span>Schedule (optional)</span><input type="datetime-local" value={value.scheduleAt} onChange={e => update("scheduleAt", e.target.value)} /></label>
    </div>
    <label className="nl-field"><span>HTML content</span><textarea rows={8} value={value.contentHtml} onChange={e => update("contentHtml", e.target.value)} placeholder="Compose in your rich-text editor, then pass the exported HTML here." /></label>
    <div className="nl-actions"><span className="nl-muted">Saving and delivery are handled by the host application.</span><button className="nl-button nl-button--primary" type="submit" disabled={!onSave}>Save draft</button></div>
  </form>;
}

export function SubscriberTable({ subscribers, selectedIds = [], onSelectionChange }: {
  subscribers: NewsletterSubscriber[]; selectedIds?: string[]; onSelectionChange?: (ids: string[]) => void;
}) {
  const [query, setQuery] = React.useState("");
  const [status, setStatus] = React.useState("all");
  const filtered = subscribers.filter(item => (status === "all" || item.status === status) &&
    `${item.email} ${item.name ?? ""} ${(item.tags ?? []).join(" ")}`.toLowerCase().includes(query.toLowerCase()));
  const toggle = (id: string, checked: boolean) => onSelectionChange?.(checked ? [...selectedIds, id] : selectedIds.filter(value => value !== id));
  return <section className="nl-card nl-stack">
    <div className="nl-section-heading"><div><h3>Subscribers</h3><p>Search, filter and select contacts for an audience action.</p></div><strong>{filtered.length.toLocaleString()} shown</strong></div>
    <div className="nl-toolbar"><label className="nl-field nl-field--grow"><span className="nl-sr-only">Search subscribers</span><input type="search" placeholder="Search email, name or tag…" value={query} onChange={e => setQuery(e.target.value)} /></label><label className="nl-field"><span className="nl-sr-only">Filter by status</span><select value={status} onChange={e => setStatus(e.target.value)}><option value="all">All statuses</option><option value="subscribed">Subscribed</option><option value="pending">Pending</option><option value="unsubscribed">Unsubscribed</option><option value="bounced">Bounced</option></select></label></div>
    <div className="nl-table-wrap"><table className="nl-table"><thead><tr><th scope="col">Select</th><th scope="col">Subscriber</th><th scope="col">Status</th><th scope="col">Tags</th><th scope="col">Joined</th></tr></thead>
      <tbody>{filtered.map(item => <tr key={item.id}><td><input aria-label={`Select ${item.email}`} type="checkbox" checked={selectedIds.includes(item.id)} disabled={!onSelectionChange} onChange={e => toggle(item.id, e.target.checked)} /></td><td><strong>{item.name || item.email}</strong>{item.name && <small>{item.email}</small>}</td><td><SubscriberStatusBadge status={item.status} /></td><td>{(item.tags ?? []).map(tag => <span className="nl-tag" key={tag}>{tag}</span>)}</td><td>{item.createdAt ? new Date(item.createdAt).toLocaleDateString() : "—"}</td></tr>)}</tbody>
    </table></div>
    {filtered.length === 0 && <p className="nl-empty">No subscribers match these filters.</p>}
  </section>;
}

const segmentFields: Array<{ value: SegmentField; label: string }> = [
  { value: "email", label: "Email" }, { value: "name", label: "Name" }, { value: "status", label: "Status" },
  { value: "tag", label: "Tag" }, { value: "createdAt", label: "Signup date" }, { value: "opens30d", label: "Opens (30 days)" }, { value: "clicks30d", label: "Clicks (30 days)" }
];
const segmentOperators: Array<{ value: SegmentOperator; label: string }> = [
  { value: "equals", label: "is" }, { value: "not_equals", label: "is not" }, { value: "contains", label: "contains" },
  { value: "not_contains", label: "does not contain" }, { value: "greater_than", label: "greater than" },
  { value: "less_than", label: "less than" }, { value: "before", label: "before" }, { value: "after", label: "after" }
];

export function SegmentBuilder({ rules, onChange }: { rules: SegmentRule[]; onChange: (rules: SegmentRule[]) => void }) {
  const update = (id: string, patch: Partial<SegmentRule>) => onChange(rules.map(rule => rule.id === id ? { ...rule, ...patch } : rule));
  const add = () => onChange([...rules, { id: `rule-${Date.now()}`, field: "email", operator: "contains", value: "" }]);
  return <section className="nl-card nl-stack"><div className="nl-section-heading"><div><h3>Audience segment</h3><p>Define reusable rules; the provider evaluates them against its contact data.</p></div><span>{rules.length} rules</span></div>
    {rules.length === 0 && <p className="nl-empty">No rules yet. Add a condition to define this segment.</p>}
    {rules.map((rule, index) => <div className="nl-rule" key={rule.id}><span className="nl-rule__join">{index === 0 ? "Where" : "And"}</span>
      <select aria-label="Segment field" value={rule.field} onChange={e => update(rule.id, { field: e.target.value as SegmentField })}>{segmentFields.map(field => <option key={field.value} value={field.value}>{field.label}</option>)}</select>
      <select aria-label="Segment operator" value={rule.operator} onChange={e => update(rule.id, { operator: e.target.value as SegmentOperator })}>{segmentOperators.map(op => <option key={op.value} value={op.value}>{op.label}</option>)}</select>
      <input aria-label="Segment value" value={rule.value} onChange={e => update(rule.id, { value: e.target.value })} />
      <button className="nl-button nl-button--quiet" type="button" onClick={() => onChange(rules.filter(item => item.id !== rule.id))} aria-label="Remove condition">Remove</button>
    </div>)}
    <div><button type="button" className="nl-button" onClick={add}>+ Add condition</button></div>
  </section>;
}

function previewDocument(html: string, title: string) {
  const safeTitle = title.replace(/[&<>"]/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[char] ?? char));
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: https:; style-src 'unsafe-inline'; font-src data:"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${safeTitle}</title><style>body{margin:0;padding:24px;background:#f4f4f5;color:#18181b;font:16px/1.6 Arial,sans-serif}.mail{max-width:620px;margin:auto;padding:32px;background:#fff;border-radius:12px;overflow-wrap:anywhere}img{max-width:100%;height:auto}</style></head><body><main class="mail">${html}</main></body></html>`;
}

export function NewsletterPreview({ html, title = "Newsletter preview" }: { html: string; title?: string }) {
  const [mode, setMode] = React.useState<"desktop" | "mobile">("desktop");
  return <section className="nl-card nl-stack"><div className="nl-section-heading"><div><h3>Message preview</h3><p>HTML is isolated in a sandboxed frame; scripts and forms are disabled.</p></div><div className="nl-toggle"><button type="button" aria-pressed={mode === "desktop"} onClick={() => setMode("desktop")}>Desktop</button><button type="button" aria-pressed={mode === "mobile"} onClick={() => setMode("mobile")}>Mobile</button></div></div>
    <div className={cx("nl-preview-frame", mode === "mobile" && "nl-preview-frame--mobile")}><iframe title={title} sandbox="" referrerPolicy="no-referrer" srcDoc={previewDocument(html, title)} /></div>
  </section>;
}

const metricLabels: Array<{ key: keyof CampaignMetrics; label: string }> = [
  { key: "sent", label: "Sent" }, { key: "delivered", label: "Delivered" }, { key: "opens", label: "Opens" },
  { key: "clicks", label: "Clicks" }, { key: "bounced", label: "Bounced" }, { key: "unsubscribed", label: "Unsubscribes" }
];
export function CampaignMetricsPanel({ metrics }: { metrics: CampaignMetrics }) {
  const openRate = metrics.delivered ? metrics.opens / metrics.delivered * 100 : 0;
  const clickRate = metrics.delivered ? metrics.clicks / metrics.delivered * 100 : 0;
  return <section className="nl-stack" aria-label="Campaign performance"><div className="nl-section-heading"><div><h3>Campaign performance</h3><p>Rates use delivered messages as the denominator.</p></div><span>{openRate.toFixed(1)}% open rate</span></div>
    <div className="nl-metric-grid">{metricLabels.map(metric => <article className="nl-metric" key={metric.key}><span>{metric.label}</span><strong>{metrics[metric.key].toLocaleString()}</strong></article>)}</div>
    <div className="nl-rate-row"><span>Open rate <strong>{openRate.toFixed(1)}%</strong></span><span>Click rate <strong>{clickRate.toFixed(1)}%</strong></span></div>
  </section>;
}

export function AutomationSequence({ steps, onReorder }: { steps: AutomationStep[]; onReorder?: (steps: AutomationStep[]) => void }) {
  const move = (index: number, delta: number) => {
    const next = [...steps]; const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]]; onReorder?.(next);
  };
  return <section className="nl-card nl-stack"><div className="nl-section-heading"><div><h3>Automation sequence</h3><p>Visualize a simple subscriber journey.</p></div><span>{steps.length} steps</span></div>
    <ol className="nl-sequence">{steps.map((step, index) => <li key={step.id}><span className={cx("nl-sequence__dot", `nl-sequence__dot--${step.kind}`)}>{index + 1}</span><div className="nl-sequence__body"><strong>{step.title}</strong>{step.description && <p>{step.description}</p>}<small>{step.kind} · {step.status ?? "draft"}</small></div><div className="nl-sequence__actions"><button type="button" aria-label={`Move ${step.title} up`} disabled={!onReorder || index === 0} onClick={() => move(index, -1)}>↑</button><button type="button" aria-label={`Move ${step.title} down`} disabled={!onReorder || index === steps.length - 1} onClick={() => move(index, 1)}>↓</button></div></li>)}</ol>
  </section>;
}

export function NewsletterArchiveGrid({ posts }: { posts: Array<{ id: string; title: string; excerpt: string; date: string; href: string }> }) {
  return <section className="nl-stack" aria-label="Published newsletter archive"><div className="nl-section-heading"><div><h3>Newsletter archive</h3><p>Public-facing archive cards for published issues.</p></div></div><div className="nl-archive-grid">{posts.map(post => <article className="nl-archive-card" key={post.id}><time dateTime={post.date}>{new Date(post.date).toLocaleDateString()}</time><h4>{post.title}</h4><p>{post.excerpt}</p><a href={post.href}>Read issue <span aria-hidden="true">→</span></a></article>)}</div></section>;
}

export function SignupFormPreview({ title = "Get the newsletter", description = "A thoughtful email, delivered occasionally.", onSubscribe }: {
  title?: string; description?: string; onSubscribe: (email: string, consent: boolean) => void;
}) {
  const [email, setEmail] = React.useState(""); const [consent, setConsent] = React.useState(false);
  return <form className="nl-signup" onSubmit={event => { event.preventDefault(); if (consent) onSubscribe(email.trim(), consent); }}>
    <h3>{title}</h3><p>{description}</p><label className="nl-field"><span>Email address</span><input type="email" value={email} onChange={e => setEmail(e.target.value)} required /></label>
    <label className="nl-consent"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} required /><span>I agree to receive this newsletter and understand I can unsubscribe at any time.</span></label>
    <button className="nl-button nl-button--primary" type="submit" disabled={!consent || !email.trim()}>Subscribe</button>
  </form>;
}

export function EmailFooterSettingsForm({ value, onChange }: {
  value: NewsletterFooterSettings; onChange: (value: NewsletterFooterSettings) => void;
}) {
  const update = <K extends keyof NewsletterFooterSettings>(key: K, next: NewsletterFooterSettings[K]) => onChange({ ...value, [key]: next });
  return <section className="nl-card nl-stack"><div className="nl-section-heading"><div><h3>Compliance footer</h3><p>Configure sender identity, postal address and unsubscribe destination.</p></div></div>
    <label className="nl-field"><span>Organization name</span><input value={value.organizationName} onChange={e => update("organizationName", e.target.value)} required /></label>
    <label className="nl-field"><span>Postal address</span><textarea rows={2} value={value.postalAddress} onChange={e => update("postalAddress", e.target.value)} required /></label>
    <label className="nl-field"><span>Unsubscribe URL</span><input type="url" value={value.unsubscribeUrl} onChange={e => update("unsubscribeUrl", e.target.value)} required /></label>
  </section>;
}

export function UnsubscribePreferenceCenter({ topics, selectedTopicIds, onChange, onUnsubscribeAll }: {
  topics: Array<{ id: string; label: string; description?: string }>;
  selectedTopicIds: string[];
  onChange: (selectedIds: string[]) => void;
  onUnsubscribeAll: () => void;
}) {
  const toggle = (id: string, checked: boolean) => onChange(checked ? [...selectedTopicIds, id] : selectedTopicIds.filter(item => item !== id));
  return <section className="nl-card nl-stack"><div className="nl-section-heading"><div><h3>Email preferences</h3><p>Choose which newsletter topics you want to receive.</p></div></div>
    <div className="nl-preference-list">{topics.map(topic => <label className="nl-preference" key={topic.id}>
      <input type="checkbox" checked={selectedTopicIds.includes(topic.id)} onChange={e => toggle(topic.id, e.target.checked)} />
      <span><strong>{topic.label}</strong>{topic.description && <small>{topic.description}</small>}</span>
    </label>)}</div>
    <button type="button" className="nl-button nl-button--quiet" onClick={onUnsubscribeAll}>Unsubscribe from all email</button>
  </section>;
}

export function CampaignApprovalPanel({ subject, audienceCount, scheduledAt, checks, onApprove }: {
  subject: string; audienceCount: number; scheduledAt?: string; checks: DeliverabilityCheck[]; onApprove: () => void;
}) {
  const [approved, setApproved] = React.useState(false);
  const blockers = checks.filter(check => check.status !== "passed");
  const checksComplete = checks.length > 0 && blockers.length === 0;
  return <section className="nl-card nl-stack"><div className="nl-section-heading"><div><h3>Final campaign approval</h3><p>AI and automation can prepare a campaign; a person approves it before delivery.</p></div><CampaignStatusBadge status="draft" /></div>
    <dl className="nl-approval-summary"><div><dt>Subject</dt><dd>{subject || "Missing subject"}</dd></div><div><dt>Recipients</dt><dd>{audienceCount.toLocaleString()}</dd></div><div><dt>Schedule</dt><dd>{scheduledAt ? new Date(scheduledAt).toLocaleString() : "Send time not set"}</dd></div></dl>
    {checks.length === 0 && <p className="nl-empty" role="status">Run pre-send checks before approval.</p>}
    {blockers.length > 0 && <p className="nl-empty" role="status">{blockers.length} pre-send check(s) still need attention.</p>}
    <label className="nl-consent"><input type="checkbox" checked={approved} onChange={e => setApproved(e.target.checked)} /><span>I reviewed the subject, audience, message and schedule and approve this campaign for the host application to submit.</span></label>
    <button type="button" className="nl-button nl-button--primary" disabled={!approved || !checksComplete} onClick={onApprove}>Approve campaign</button>
  </section>;
}

export function SubscriberProfileCard({ subscriber, onUnsubscribe }: {
  subscriber: NewsletterSubscriber; onUnsubscribe?: (id: string) => void;
}) {
  return <article className="nl-card nl-subscriber-profile"><div><h3>{subscriber.name || subscriber.email}</h3>{subscriber.name && <p>{subscriber.email}</p>}</div>
    <SubscriberStatusBadge status={subscriber.status} />
    <dl><div><dt>Joined</dt><dd>{subscriber.createdAt ? new Date(subscriber.createdAt).toLocaleDateString() : "—"}</dd></div><div><dt>Last engaged</dt><dd>{subscriber.lastEngagedAt ? new Date(subscriber.lastEngagedAt).toLocaleDateString() : "—"}</dd></div></dl>
    <div>{(subscriber.tags ?? []).map(tag => <span className="nl-tag" key={tag}>{tag}</span>)}</div>
    <button type="button" className="nl-button nl-button--quiet" disabled={!onUnsubscribe || subscriber.status !== "subscribed"} onClick={() => onUnsubscribe?.(subscriber.id)}>Unsubscribe contact</button>
  </article>;
}

export function CsvImportPreview({ csvText, onImport }: { csvText: string; onImport: (rows: ReturnType<typeof parseSubscriberCsv>["rows"]) => void }) {
  const parsed = React.useMemo(() => parseSubscriberCsv(csvText), [csvText]);
  return <section className="nl-card nl-stack"><div className="nl-section-heading"><div><h3>CSV import preview</h3><p>Review parsed contacts before your application saves them.</p></div><span>{parsed.rows.length} valid</span></div>
    {parsed.errors.length > 0 && <ul className="nl-import-errors">{parsed.errors.map((error, i) => <li key={i}>{error}</li>)}</ul>}
    <div className="nl-table-wrap"><table className="nl-table"><thead><tr><th>Email</th><th>Name</th><th>Tags</th></tr></thead><tbody>{parsed.rows.slice(0, 6).map(row => <tr key={row.email}><td>{row.email}</td><td>{row.name ?? "—"}</td><td>{(row.tags ?? []).join(", ") || "—"}</td></tr>)}</tbody></table></div>
    <button type="button" className="nl-button nl-button--primary" disabled={!parsed.rows.length} onClick={() => onImport(parsed.rows)}>Import {parsed.rows.length} valid contacts</button>
  </section>;
}

export function DeliverabilityChecklist({ checks }: { checks: DeliverabilityCheck[] }) {
  const tone = { passed: "success", warning: "warning", failed: "danger", pending: "neutral" } as const;
  return <section className="nl-card nl-stack"><div className="nl-section-heading"><div><h3>Pre-send checks</h3><p>Operational checks supplied by your delivery backend.</p></div><span>{checks.filter(item => item.status === "passed").length}/{checks.length} passed</span></div>
    <ul className="nl-checklist">{checks.map(check => <li key={check.id}><span className={`nl-check nl-check--${tone[check.status]}`}>{check.status === "passed" ? "✓" : check.status === "failed" ? "!" : "·"}</span><span><strong>{check.label}</strong>{check.detail && <small>{check.detail}</small>}</span><em>{check.status}</em></li>)}</ul>
  </section>;
}

export function EmailSubjectField({ value, fallback, onChange, onCommit, maxLength = 150 }: {
  value: string | null; fallback: string; onChange: (value: string | null) => void; onCommit: () => void; maxLength?: number;
}) {
  const errorId = React.useId();
  const effectiveValue = value ?? fallback;
  const invalid = effectiveValue.length > maxLength;
  const commit = () => { if (invalid) return; if (value === "") onChange(null); onCommit(); };
  return <label className="nl-field"><span>Email subject</span>
    <input aria-label="Email subject" aria-invalid={invalid} aria-describedby={invalid ? errorId : undefined}
      maxLength={maxLength} value={effectiveValue} placeholder={fallback}
      onChange={event => onChange(event.target.value)} onBlur={commit}
      onKeyDown={event => { if (event.key === "Enter" && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.blur(); } }} />
    {invalid && <small id={errorId} role="alert">Subject must be {maxLength} characters or fewer.</small>}
  </label>;
}

export function EmailHeaderPreview({ to, from, subject }: { to?: string; from?: string | null; subject?: string | null }) {
  return <dl className="nl-email-header" aria-label="Email header preview">
    <div><dt>To</dt><dd>{to || "Preview recipient"}</dd></div>
    <div><dt>From</dt><dd>{from || "Sender not set"}</dd></div>
    <div><dt>Subject</dt><dd>{subject || "(no subject)"}</dd></div>
  </dl>;
}

export function EmailSizeWarning({ html, siteUrl }: { html: string; siteUrl: string }) {
  const estimate = estimateEmailSize(html, siteUrl);
  if (!estimate.overLimit) return null;
  return <aside className="nl-size-warning" role="status">
    <strong>Long email: approximately {estimate.sizeKb} KB</strong>
    <span>Some inboxes may clip messages around 100 KB. Consider shortening the content.</span>
  </aside>;
}

export function JourneyBuilderStepper({ steps, activeIndex, onStepClick }: {
  steps: Array<{ id: string; label: string }>; activeIndex: number; onStepClick?: (index: number) => void;
}) {
  return <nav aria-label="Journey setup"><ol className="nl-journey-stepper">
    {steps.map((step, index) => <li key={step.id} className={index === activeIndex ? "is-active" : index < activeIndex ? "is-complete" : ""}>
      <button type="button" aria-current={index === activeIndex ? "step" : undefined} onClick={() => onStepClick?.(index)} disabled={!onStepClick}>
        <span>{index < activeIndex ? "✓" : index + 1}</span>{step.label}
      </button>
    </li>)}
  </ol></nav>;
}

export function TestSendForm({ onSend }: { onSend: (email: string) => void }) {
  const [email, setEmail] = React.useState("");
  return <form className="nl-inline-form" onSubmit={event => { event.preventDefault(); onSend(email.trim()); }}>
    <label className="nl-field"><span>Send a test to</span><input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" required /></label>
    <button type="submit" className="nl-button">Send test</button>
  </form>;
}
