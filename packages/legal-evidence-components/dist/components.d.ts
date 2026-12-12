import * as React from "react";
export type EvidenceStatus = "observed" | "not-located" | "insufficient-evidence" | "awaiting-trigger" | "satisfied" | "disputed" | "unverified";
export declare function ProceduralStatusBadge({ status, className }: {
    status: EvidenceStatus;
    className?: string;
}): React.JSX.Element;
export interface SourceCitationData {
    id: string;
    title: string;
    sourceType?: string;
    locator?: string;
    url?: string;
    capturedAt?: string;
    publisher?: string;
    excerpt?: string;
    hash?: string;
}
export declare function SourceCitation({ source, onOpen }: {
    source: SourceCitationData;
    onOpen?: (source: SourceCitationData) => void;
}): React.JSX.Element;
export interface EvidenceItem {
    id: string;
    title: string;
    description?: string;
    date?: string;
    source?: string;
    status?: EvidenceStatus;
    tags?: string[];
}
export declare function EvidenceExhibitCard({ item, onSelect }: {
    item: EvidenceItem;
    onSelect?: (item: EvidenceItem) => void;
}): React.JSX.Element;
export interface TimelineEvent {
    id: string;
    title: string;
    date: string;
    description?: string;
    kind?: "event" | "deadline" | "filing" | "response";
    status?: EvidenceStatus;
    source?: string;
}
export declare function EvidenceTimeline({ events, onSelect }: {
    events: TimelineEvent[];
    onSelect?: (event: TimelineEvent) => void;
}): React.JSX.Element;
export interface ClaimEvidenceRow {
    id: string;
    claim: string;
    evidence: Array<{
        id: string;
        label: string;
        relation: "supports" | "contradicts" | "context" | "unresolved";
        source?: string;
    }>;
}
export declare function ClaimEvidenceMatrix({ rows, onEvidenceSelect }: {
    rows: ClaimEvidenceRow[];
    onEvidenceSelect?: (claimId: string, evidenceId: string) => void;
}): React.JSX.Element;
export interface AuditEntry {
    id: string;
    action: string;
    actor: string;
    timestamp: string;
    detail?: string;
    reference?: string;
}
export declare function CaseAuditTrail({ entries }: {
    entries: AuditEntry[];
}): React.JSX.Element;
export interface ProvenanceRecord {
    label: string;
    value: string;
    detail?: string;
}
export declare function SourceProvenancePanel({ records, title }: {
    records: ProvenanceRecord[];
    title?: string;
}): React.JSX.Element;
export interface ComparisonColumn {
    id: string;
    title: string;
    content: React.ReactNode;
    note?: string;
}
export declare function DocumentComparison({ columns, title }: {
    columns: ComparisonColumn[];
    title?: string;
}): React.JSX.Element;
export interface Annotation {
    id: string;
    page?: number;
    quote: string;
    note: string;
    author?: string;
    createdAt?: string;
}
export declare function DocumentAnnotationList({ annotations, onSelect }: {
    annotations: Annotation[];
    onSelect?: (annotation: Annotation) => void;
}): React.JSX.Element;
//# sourceMappingURL=components.d.ts.map