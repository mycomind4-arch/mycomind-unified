export type SubscriberStatus = "subscribed" | "pending" | "unsubscribed" | "bounced";
export interface NewsletterSubscriber {
    id: string;
    email: string;
    name?: string;
    status: SubscriberStatus;
    tags?: string[];
    createdAt?: string;
    lastEngagedAt?: string;
}
export interface NewsletterAudience {
    id: string;
    name: string;
    subscriberCount: number;
}
export interface NewsletterTemplate {
    id: string;
    name: string;
    description: string;
    category: "digest" | "announcement" | "editorial" | "product" | "event";
    accent?: string;
    previewText?: string;
}
export interface CampaignDraft {
    id?: string;
    name: string;
    subject: string;
    preheader: string;
    fromName: string;
    fromEmail: string;
    audienceId: string;
    scheduleAt: string;
    contentHtml: string;
}
export type SegmentField = "email" | "name" | "status" | "tag" | "createdAt" | "opens30d" | "clicks30d";
export type SegmentOperator = "equals" | "not_equals" | "contains" | "not_contains" | "greater_than" | "less_than" | "before" | "after";
export interface SegmentRule {
    id: string;
    field: SegmentField;
    operator: SegmentOperator;
    value: string;
}
export interface NewsletterFooterSettings {
    organizationName: string;
    postalAddress: string;
    unsubscribeUrl: string;
}
export interface CampaignMetrics {
    sent: number;
    delivered: number;
    opens: number;
    clicks: number;
    bounced: number;
    unsubscribed: number;
}
export interface AutomationStep {
    id: string;
    title: string;
    description?: string;
    kind: "trigger" | "delay" | "email" | "condition" | "action";
    status?: "draft" | "active" | "paused";
}
export interface SubscriberImportRow {
    email: string;
    name?: string;
    tags?: string[];
}
export interface DeliverabilityCheck {
    id: string;
    label: string;
    detail?: string;
    status: "passed" | "warning" | "failed" | "pending";
}
//# sourceMappingURL=types.d.ts.map