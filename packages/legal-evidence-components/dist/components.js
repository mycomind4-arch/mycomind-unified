import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import * as React from "react";
const statusLabels = {
    observed: "Observed", "not-located": "Not located", "insufficient-evidence": "Insufficient evidence",
    "awaiting-trigger": "Awaiting trigger", satisfied: "Satisfied", disputed: "Disputed", unverified: "Unverified"
};
export function ProceduralStatusBadge({ status, className = "" }) {
    return _jsx("span", { className: `le-status le-status--${status} ${className}`, role: "status", children: statusLabels[status] });
}
export function SourceCitation({ source, onOpen }) {
    const body = _jsxs(_Fragment, { children: [_jsx("strong", { children: source.title }), source.publisher && _jsx("span", { children: source.publisher }), source.locator && _jsx("span", { children: source.locator }), source.capturedAt && _jsx("time", { dateTime: source.capturedAt, children: source.capturedAt }), source.excerpt && _jsx("q", { children: source.excerpt }), source.hash && _jsxs("code", { children: ["SHA-256: ", source.hash] })] });
    return _jsxs("article", { className: "le-source", children: [onOpen ? _jsx("button", { type: "button", onClick: () => onOpen(source), children: body }) : _jsx("div", { children: body }), source.url && _jsx("a", { href: source.url, target: "_blank", rel: "noreferrer", children: "Open source" })] });
}
export function EvidenceExhibitCard({ item, onSelect }) {
    return _jsxs("article", { className: "le-exhibit", children: [_jsxs("header", { children: [_jsxs("span", { className: "le-eyebrow", children: ["EXHIBIT \u00B7 ", item.id] }), item.status && _jsx(ProceduralStatusBadge, { status: item.status })] }), _jsx("h3", { children: onSelect ? _jsx("button", { type: "button", onClick: () => onSelect(item), children: item.title }) : item.title }), item.description && _jsx("p", { children: item.description }), _jsxs("footer", { children: [item.date && _jsx("time", { children: item.date }), item.source && _jsxs("span", { children: ["Source: ", item.source] })] }), item.tags?.length ? _jsx("ul", { className: "le-tags", children: item.tags.map(tag => _jsx("li", { children: tag }, tag)) }) : null] });
}
export function EvidenceTimeline({ events, onSelect }) {
    const sorted = [...events].sort((a, b) => a.date.localeCompare(b.date));
    return _jsx("ol", { className: "le-timeline", "aria-label": "Evidence and procedural timeline", children: sorted.map(event => _jsxs("li", { className: `le-timeline__item le-timeline__item--${event.kind ?? "event"}`, children: [_jsx("time", { dateTime: event.date, children: event.date }), _jsxs("div", { children: [_jsx("h3", { children: onSelect ? _jsx("button", { type: "button", onClick: () => onSelect(event), children: event.title }) : event.title }), event.description && _jsx("p", { children: event.description }), event.source && _jsxs("small", { children: ["Source: ", event.source] }), event.status && _jsx(ProceduralStatusBadge, { status: event.status })] })] }, event.id)) });
}
const relationLabels = { supports: "Supports", contradicts: "Contradicts", context: "Context", unresolved: "Unresolved" };
export function ClaimEvidenceMatrix({ rows, onEvidenceSelect }) {
    return _jsx("div", { className: "le-matrix-wrap", children: _jsxs("table", { className: "le-matrix", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { scope: "col", children: "Claim / issue" }), _jsx("th", { scope: "col", children: "Linked evidence" })] }) }), _jsx("tbody", { children: rows.map(row => _jsxs("tr", { children: [_jsx("th", { scope: "row", children: row.claim }), _jsx("td", { children: row.evidence.length ? _jsx("ul", { children: row.evidence.map(e => _jsxs("li", { children: [_jsx("span", { className: `le-relation le-relation--${e.relation}`, children: relationLabels[e.relation] }), " ", onEvidenceSelect ? _jsx("button", { type: "button", onClick: () => onEvidenceSelect(row.id, e.id), children: e.label }) : e.label, e.source && _jsxs("small", { children: [" \u2014 ", e.source] })] }, e.id)) }) : _jsx("span", { className: "le-muted", children: "No evidence linked" }) })] }, row.id)) })] }) });
}
export function CaseAuditTrail({ entries }) {
    const sorted = [...entries].sort((a, b) => b.timestamp.localeCompare(a.timestamp));
    return _jsx("ol", { className: "le-audit", children: sorted.map(entry => _jsxs("li", { children: [_jsxs("div", { children: [_jsx("strong", { children: entry.action }), _jsxs("span", { children: [" by ", entry.actor] }), _jsx("time", { dateTime: entry.timestamp, children: entry.timestamp })] }), entry.detail && _jsx("p", { children: entry.detail }), entry.reference && _jsx("code", { children: entry.reference })] }, entry.id)) });
}
export function SourceProvenancePanel({ records, title = "Source provenance" }) {
    return _jsxs("section", { className: "le-provenance", "aria-label": title, children: [_jsx("h3", { children: title }), _jsx("dl", { children: records.map((record, index) => _jsxs(React.Fragment, { children: [_jsx("dt", { children: record.label }), _jsxs("dd", { children: [record.value, record.detail && _jsx("small", { children: record.detail })] })] }, index)) })] });
}
export function DocumentComparison({ columns, title = "Document comparison" }) {
    return _jsxs("section", { className: "le-comparison", "aria-label": title, children: [_jsx("h3", { children: title }), _jsx("div", { children: columns.map(column => _jsxs("article", { children: [_jsx("h4", { children: column.title }), _jsx("div", { children: column.content }), column.note && _jsx("p", { className: "le-muted", children: column.note })] }, column.id)) })] });
}
export function DocumentAnnotationList({ annotations, onSelect }) {
    return _jsx("ol", { className: "le-annotations", children: annotations.map(annotation => _jsxs("li", { children: [_jsx("blockquote", { children: annotation.quote }), _jsx("p", { children: annotation.note }), _jsxs("footer", { children: [annotation.page != null && _jsxs("span", { children: ["Page ", annotation.page] }), annotation.author && _jsx("span", { children: annotation.author }), annotation.createdAt && _jsx("time", { children: annotation.createdAt }), onSelect && _jsx("button", { type: "button", onClick: () => onSelect(annotation), children: "Go to annotation" })] })] }, annotation.id)) });
}
//# sourceMappingURL=components.js.map