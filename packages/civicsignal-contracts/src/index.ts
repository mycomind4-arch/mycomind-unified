/**
 * CivicSignal canonical contracts.
 *
 * These types normalize data exchanged by Advanced Search, Ruthless
 * Investigator, and future government-data connectors. They describe
 * provenance and analytical status; they do not certify that a source,
 * statement, or conclusion is true.
 */

export type SourceCategory =
  | "government"
  | "court"
  | "regulatory"
  | "campaign_finance"
  | "corporate_filing"
  | "news"
  | "academic"
  | "other"
  | "unclassified";

export type EvidenceKind =
  | "OBSERVATION"
  | "MEASUREMENT"
  | "DOCUMENTED_EVENT"
  | "STATEMENT"
  | "PROJECTION"
  | "ESTIMATE"
  | "INFERENCE"
  | "TESTIMONY"
  | "FINANCIAL_RECORD"
  | "GOVERNMENT_RECORD"
  | "ACADEMIC_FINDING"
  | "DATASET"
  | "CORRESPONDENCE"
  | "SECONDARY_REPORT"
  | "LIMITATION"
  | "ATTRIBUTION"
  | "UNKNOWN";

export type ClaimStatus =
  | "UNREVIEWED"
  | "SUPPORTED"
  | "CONTRADICTED"
  | "DISPUTED"
  | "EXPLAINED"
  | "UNRESOLVED"
  | "RETRACTED";

export type EvidenceRelation = "SUPPORTS" | "CONTRADICTS" | "CONTEXT";

export interface Source {
  id: string;
  provider: string;
  category: SourceCategory;
  /** Original source-system classification, retained without reinterpretation. */
  sourceTypeOriginal?: string;
  title: string;
  url?: string;
  publisher?: string;
  publishedAt?: string;
  retrievedAt: string;
  documentHash?: string;
  /** Source-quality dimensions are descriptive inputs, not a truth score. */
  quality?: {
    authority?: number;
    proximity?: number;
    specificity?: number;
    independence?: number;
    transparency?: number;
    recency?: number;
    trackRecord?: number;
  };
  citesSourceIds?: string[];
  citedBySourceIds?: string[];
  isPrimary?: boolean;
  addedBy?: string;
}

export interface Document {
  id: string;
  sourceId: string;
  title: string;
  mimeType?: string;
  storageKey?: string;
  extractedTextRef?: string;
  pageCount?: number;
  documentHash?: string;
}

export interface EvidenceLocator {
  page?: number;
  section?: string;
  paragraph?: string;
  urlFragment?: string;
  externalLocator?: string;
}

export interface Evidence {
  id: string;
  sourceId: string;
  documentId?: string;
  locator?: EvidenceLocator;
  content: string;
  kind: EvidenceKind;
  capturedAt: string;
  extractedBy?: string;
  supportsClaimId?: string;
  contradictsClaimId?: string;
  lineage: {
    rootSourceIds: string[];
    derivedFromEvidenceIds: string[];
    independenceClaim?: boolean;
  };
}

export interface ClaimEvidenceLink {
  evidenceId: string;
  relation: EvidenceRelation;
}

export interface Claim {
  id: string;
  text: string;
  status: ClaimStatus;
  evidence: ClaimEvidenceLink[];
  createdAt?: string;
  createdBy?: string;
  claimTypeOriginal?: string;
  hypothesisId?: string;
  dependsOnClaimIds?: string[];
}

export type HypothesisSupport =
  | "NONE"
  | "WEAK"
  | "MODERATE"
  | "STRONG"
  | "INSUFFICIENT_EVIDENCE";

export interface ExpectedEvidenceItem {
  id: string;
  description: string;
  status: "FOUND" | "MISSING" | "NEGATIVE" | "UNKNOWN";
  evidenceId?: string;
  negativeEvidenceId?: string;
}

export interface HypothesisAgentAssessment {
  agentId: string;
  modelId: string;
  assessment: "SUPPORTS" | "WEAKENS" | "UNCERTAIN";
  reasoning: string;
  timestamp: string;
}

export interface HypothesisIteration {
  iteration: number;
  timestamp: string;
  previousSupport: HypothesisSupport;
  newSupport: HypothesisSupport;
  reason: string;
}

export interface Hypothesis {
  id: string;
  statement: string;
  hypothesisTypeOriginal?: string;
  support: HypothesisSupport;
  supportingEvidenceIds: string[];
  contradictingEvidenceIds: string[];
  claimIds: string[];
  assumptions: string[];
  unknowns: string[];
  expectedEvidence?: ExpectedEvidenceItem[];
  agentAssessments?: HypothesisAgentAssessment[];
  iterations?: HypothesisIteration[];
  createdAt?: string;
  updatedAt?: string;
}

export type ContradictionStatus = "POTENTIAL" | "CONFIRMED" | "EXPLAINED" | "UNRESOLVED";

export interface Contradiction {
  id: string;
  leftId: string;
  rightId: string;
  description: string;
  status: ContradictionStatus;
  detectedAt: string;
  detectedBy?: string;
  resolution?: string;
  /** Automated detection must start as POTENTIAL; confirmation requires review. */
  reviewedBy?: string;
  reviewedAt?: string;
}

export interface Investigation {
  id: string;
  question: string;
  status: "DRAFT" | "ACTIVE" | "PAUSED" | "COMPLETED" | "FAILED";
  sourceIds: string[];
  documentIds: string[];
  evidenceIds: string[];
  claimIds: string[];
  hypothesisIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface DiscoveryRecord {
  id: string;
  provider: string;
  providerResultId?: string;
  sourceUrl?: string;
  mediaUrl?: string;
  title?: string;
  snippet?: string;
  caption?: string;
  discoveredAt: string;
  publishedAt?: string;
  sourceTypeOriginal?: string;
  queryJobId: string;
  providerScore?: number;
  signals?: {
    faceSimilarity?: number;
    visualSimilarity?: number;
    textRelevance?: number;
    sourceQuality?: number;
    temporalConsistency?: number;
    corroboration?: number;
  };
  entities?: Array<{
    type: "person" | "organization" | "location" | "event" | "username" | "date" | "other";
    value: string;
    confidence?: number;
  }>;
  provenance?: Array<{
    relation: "duplicate" | "derived-from" | "repost" | "embedded-in" | "same-source";
    targetObservationId: string;
  }>;
}

export interface AdvancedSearchObservation {
  id: string;
  provider: string;
  providerResultId?: string;
  sourceUrl?: string;
  mediaUrl?: string;
  title?: string;
  snippet?: string;
  caption?: string;
  discoveredAt: string;
  publishedAt?: string;
  sourceType?: string;
  queryJobId: string;
  providerScore?: number;
  signals?: {
    faceSimilarity?: number;
    visualSimilarity?: number;
    textRelevance?: number;
    sourceQuality?: number;
    temporalConsistency?: number;
    corroboration?: number;
  };
  entities?: Array<{
    type: "person" | "organization" | "location" | "event" | "username" | "date" | "other";
    value: string;
    confidence?: number;
  }>;
  provenance?: Array<{
    relation: "duplicate" | "derived-from" | "repost" | "embedded-in" | "same-source";
    targetObservationId: string;
  }>;
}

export interface RuthlessInvestigatorSource {
  id: string;
  title: string;
  url?: string;
  sourceType: EvidenceKind;
  quality: {
    authority: number;
    proximity: number;
    specificity: number;
    independence: number;
    transparency: number;
    recency: number;
    trackRecord: number;
  };
  citedBy: string[];
  cites: string[];
  isPrimary: boolean;
  addedBy: string;
  addedAt: number;
}

export interface RuthlessInvestigatorEvidence {
  id: string;
  text: string;
  type: EvidenceKind;
  sourceId: string;
  extractedBy: string;
  extractedAt: number;
  supportsClaimId?: string;
  contradictsClaimId?: string;
  independentConfirmation: boolean;
  rootSourceIds: string[];
}

export interface RuthlessInvestigatorClaim {
  id: string;
  text: string;
  type: string;
  supportingEvidence: string[];
  contradictingEvidence: string[];
  status: "UNVERIFIED" | "SUPPORTED" | "CONTRADICTED" | "DISPUTED" | "EXPLAINED";
  createdBy: string;
  createdAt: number;
  hypothesisId?: string;
  dependsOn?: string[];
}

export interface RuthlessInvestigatorHypothesis {
  id: string;
  statement: string;
  type: string;
  supportLevel: HypothesisSupport;
  supportingEvidence: string[];
  contradictingEvidence: string[];
  claims: string[];
  assumptions: string[];
  unknowns: string[];
  expectedEvidence: Array<{ id: string; description: string; status: "FOUND" | "MISSING" | "NEGATIVE" | "UNKNOWN"; evidenceId?: string; negativeEvidenceId?: string }>;
  agentAssessments: Array<{ agentId: string; modelId: string; assessment: "SUPPORTS" | "WEAKENS" | "UNCERTAIN"; reasoning: string; timestamp: number }>;
  iterations: Array<{ iteration: number; timestamp: number; previousSupport: HypothesisSupport; newSupport: HypothesisSupport; reason: string }>;
  createdAt: number;
  updatedAt: number;
}

const EVIDENCE_KINDS = new Set<string>([
  "OBSERVATION", "MEASUREMENT", "DOCUMENTED_EVENT", "STATEMENT",
  "PROJECTION", "ESTIMATE", "INFERENCE", "TESTIMONY",
  "FINANCIAL_RECORD", "GOVERNMENT_RECORD", "ACADEMIC_FINDING",
  "DATASET", "CORRESPONDENCE", "SECONDARY_REPORT", "LIMITATION",
  "ATTRIBUTION", "UNKNOWN"
]);

function isoTimestamp(value: number): string {
  const milliseconds = value > 1_000_000_000_000 ? value : value * 1000;
  return new Date(milliseconds).toISOString();
}

export function toDiscoveryRecord(input: AdvancedSearchObservation): DiscoveryRecord {
  return {
    id: input.id,
    provider: input.provider,
    providerResultId: input.providerResultId,
    sourceUrl: input.sourceUrl,
    mediaUrl: input.mediaUrl,
    title: input.title,
    snippet: input.snippet,
    caption: input.caption,
    discoveredAt: input.discoveredAt,
    publishedAt: input.publishedAt,
    sourceTypeOriginal: input.sourceType,
    queryJobId: input.queryJobId,
    providerScore: input.providerScore,
    signals: input.signals ? { ...input.signals } : undefined,
    entities: input.entities?.map((entity) => ({ ...entity })),
    provenance: input.provenance?.map((item) => ({ ...item }))
  };
}

export function toCanonicalSource(input: RuthlessInvestigatorSource): Source {
  return {
    id: input.id,
    provider: "ruthless-investigator",
    category: "unclassified",
    sourceTypeOriginal: input.sourceType,
    title: input.title,
    url: input.url,
    retrievedAt: isoTimestamp(input.addedAt),
    quality: { ...input.quality },
    citesSourceIds: [...input.cites],
    citedBySourceIds: [...input.citedBy],
    isPrimary: input.isPrimary,
    addedBy: input.addedBy
  };
}

export function toCanonicalEvidence(input: RuthlessInvestigatorEvidence): Evidence {
  return {
    id: input.id,
    sourceId: input.sourceId,
    content: input.text,
    kind: EVIDENCE_KINDS.has(input.type) ? input.type : "UNKNOWN",
    capturedAt: isoTimestamp(input.extractedAt),
    extractedBy: input.extractedBy,
    lineage: {
      rootSourceIds: [...input.rootSourceIds],
      derivedFromEvidenceIds: [],
      independenceClaim: input.independentConfirmation
    },
    supportsClaimId: input.supportsClaimId,
    contradictsClaimId: input.contradictsClaimId
  };

}

export function toCanonicalClaim(input: RuthlessInvestigatorClaim): Claim {
  const evidence: ClaimEvidenceLink[] = [
    ...input.supportingEvidence.map((evidenceId) => ({ evidenceId, relation: "SUPPORTS" as const })),
    ...input.contradictingEvidence.map((evidenceId) => ({ evidenceId, relation: "CONTRADICTS" as const }))
  ];
  return {
    id: input.id,
    text: input.text,
    status: input.status === "UNVERIFIED" ? "UNREVIEWED" : input.status,
    evidence,
    createdAt: isoTimestamp(input.createdAt),
    createdBy: input.createdBy,
    claimTypeOriginal: input.type,
    hypothesisId: input.hypothesisId,
    dependsOnClaimIds: input.dependsOn ? [...input.dependsOn] : undefined
  };
}

export function toCanonicalHypothesis(input: RuthlessInvestigatorHypothesis): Hypothesis {
  return {
    id: input.id,
    statement: input.statement,
    hypothesisTypeOriginal: input.type,
    support: input.supportLevel,
    supportingEvidenceIds: [...input.supportingEvidence],
    contradictingEvidenceIds: [...input.contradictingEvidence],
    claimIds: [...input.claims],
    assumptions: [...input.assumptions],
    unknowns: [...input.unknowns],
    expectedEvidence: input.expectedEvidence.map((item) => ({ ...item })),
    agentAssessments: input.agentAssessments.map((item) => ({ ...item, timestamp: isoTimestamp(item.timestamp) })),
    iterations: input.iterations.map((item) => ({ ...item, timestamp: isoTimestamp(item.timestamp) })),
    createdAt: isoTimestamp(input.createdAt),
    updatedAt: isoTimestamp(input.updatedAt)
  };
}

/** Create a contradiction candidate; this adapter deliberately cannot confirm it. */
export function createContradictionCandidate(input: Omit<Contradiction, "status" | "reviewedBy" | "reviewedAt">): Contradiction {
  return { ...input, status: "POTENTIAL" };
}
