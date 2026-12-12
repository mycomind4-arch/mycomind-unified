import * as React from "react";

export type EvidenceStatus = "observed" | "not-located" | "insufficient-evidence" | "awaiting-trigger" | "satisfied" | "disputed" | "unverified";
const statusLabels: Record<EvidenceStatus, string> = {
  observed: "Observed", "not-located": "Not located", "insufficient-evidence": "Insufficient evidence",
  "awaiting-trigger": "Awaiting trigger", satisfied: "Satisfied", disputed: "Disputed", unverified: "Unverified"
};
export function ProceduralStatusBadge({ status, className = "" }: { status: EvidenceStatus; className?: string }) {
  return <span className={`le-status le-status--${status} ${className}`} role="status">{statusLabels[status]}</span>;
}

export interface SourceCitationData {
  id: string; title: string; sourceType?: string; locator?: string; url?: string;
  capturedAt?: string; publisher?: string; excerpt?: string; hash?: string;
}
export function SourceCitation({ source, onOpen }: { source: SourceCitationData; onOpen?: (source: SourceCitationData) => void }) {
  const body = <><strong>{source.title}</strong>{source.publisher && <span>{source.publisher}</span>}{source.locator && <span>{source.locator}</span>}{source.capturedAt && <time dateTime={source.capturedAt}>{source.capturedAt}</time>}{source.excerpt && <q>{source.excerpt}</q>}{source.hash && <code>SHA-256: {source.hash}</code>}</>;
  return <article className="le-source">{onOpen ? <button type="button" onClick={() => onOpen(source)}>{body}</button> : <div>{body}</div>}{source.url && <a href={source.url} target="_blank" rel="noreferrer">Open source</a>}</article>;
}

export interface EvidenceItem { id: string; title: string; description?: string; date?: string; source?: string; status?: EvidenceStatus; tags?: string[] }
export function EvidenceExhibitCard({ item, onSelect }: { item: EvidenceItem; onSelect?: (item: EvidenceItem) => void }) {
  return <article className="le-exhibit"><header><span className="le-eyebrow">EXHIBIT · {item.id}</span>{item.status && <ProceduralStatusBadge status={item.status}/>}</header><h3>{onSelect ? <button type="button" onClick={() => onSelect(item)}>{item.title}</button> : item.title}</h3>{item.description && <p>{item.description}</p>}<footer>{item.date && <time>{item.date}</time>}{item.source && <span>Source: {item.source}</span>}</footer>{item.tags?.length ? <ul className="le-tags">{item.tags.map(tag => <li key={tag}>{tag}</li>)}</ul> : null}</article>;
}

export interface TimelineEvent { id: string; title: string; date: string; description?: string; kind?: "event" | "deadline" | "filing" | "response"; status?: EvidenceStatus; source?: string }
export function EvidenceTimeline({ events, onSelect }: { events: TimelineEvent[]; onSelect?: (event: TimelineEvent) => void }) {
  const sorted = [...events].sort((a,b) => a.date.localeCompare(b.date));
  return <ol className="le-timeline" aria-label="Evidence and procedural timeline">{sorted.map(event => <li key={event.id} className={`le-timeline__item le-timeline__item--${event.kind ?? "event"}`}><time dateTime={event.date}>{event.date}</time><div><h3>{onSelect ? <button type="button" onClick={() => onSelect(event)}>{event.title}</button> : event.title}</h3>{event.description && <p>{event.description}</p>}{event.source && <small>Source: {event.source}</small>}{event.status && <ProceduralStatusBadge status={event.status}/>}</div></li>)}</ol>;
}

export interface ClaimEvidenceRow { id: string; claim: string; evidence: Array<{ id: string; label: string; relation: "supports" | "contradicts" | "context" | "unresolved"; source?: string }> }
const relationLabels = { supports: "Supports", contradicts: "Contradicts", context: "Context", unresolved: "Unresolved" } as const;
export function ClaimEvidenceMatrix({ rows, onEvidenceSelect }: { rows: ClaimEvidenceRow[]; onEvidenceSelect?: (claimId: string, evidenceId: string) => void }) {
  return <div className="le-matrix-wrap"><table className="le-matrix"><thead><tr><th scope="col">Claim / issue</th><th scope="col">Linked evidence</th></tr></thead><tbody>{rows.map(row => <tr key={row.id}><th scope="row">{row.claim}</th><td>{row.evidence.length ? <ul>{row.evidence.map(e => <li key={e.id}><span className={`le-relation le-relation--${e.relation}`}>{relationLabels[e.relation]}</span> {onEvidenceSelect ? <button type="button" onClick={() => onEvidenceSelect(row.id,e.id)}>{e.label}</button> : e.label}{e.source && <small> — {e.source}</small>}</li>)}</ul> : <span className="le-muted">No evidence linked</span>}</td></tr>)}</tbody></table></div>;
}

export interface AuditEntry { id: string; action: string; actor: string; timestamp: string; detail?: string; reference?: string }
export function CaseAuditTrail({ entries }: { entries: AuditEntry[] }) {
  const sorted = [...entries].sort((a,b) => b.timestamp.localeCompare(a.timestamp));
  return <ol className="le-audit">{sorted.map(entry => <li key={entry.id}><div><strong>{entry.action}</strong><span> by {entry.actor}</span><time dateTime={entry.timestamp}>{entry.timestamp}</time></div>{entry.detail && <p>{entry.detail}</p>}{entry.reference && <code>{entry.reference}</code>}</li>)}</ol>;
}

export interface ProvenanceRecord { label: string; value: string; detail?: string }
export function SourceProvenancePanel({ records, title = "Source provenance" }: { records: ProvenanceRecord[]; title?: string }) {
  return <section className="le-provenance" aria-label={title}><h3>{title}</h3><dl>{records.map((record,index) => <React.Fragment key={index}><dt>{record.label}</dt><dd>{record.value}{record.detail && <small>{record.detail}</small>}</dd></React.Fragment>)}</dl></section>;
}

export interface ComparisonColumn { id: string; title: string; content: React.ReactNode; note?: string }
export function DocumentComparison({ columns, title = "Document comparison" }: { columns: ComparisonColumn[]; title?: string }) {
  return <section className="le-comparison" aria-label={title}><h3>{title}</h3><div>{columns.map(column => <article key={column.id}><h4>{column.title}</h4><div>{column.content}</div>{column.note && <p className="le-muted">{column.note}</p>}</article>)}</div></section>;
}

export interface Annotation { id: string; page?: number; quote: string; note: string; author?: string; createdAt?: string }
export function DocumentAnnotationList({ annotations, onSelect }: { annotations: Annotation[]; onSelect?: (annotation: Annotation) => void }) {
  return <ol className="le-annotations">{annotations.map(annotation => <li key={annotation.id}><blockquote>{annotation.quote}</blockquote><p>{annotation.note}</p><footer>{annotation.page != null && <span>Page {annotation.page}</span>}{annotation.author && <span>{annotation.author}</span>}{annotation.createdAt && <time>{annotation.createdAt}</time>}{onSelect && <button type="button" onClick={() => onSelect(annotation)}>Go to annotation</button>}</footer></li>)}</ol>;
}
