import * as React from "react";
import type { AutomationStep, CampaignDraft, CampaignMetrics, DeliverabilityCheck, NewsletterAudience, NewsletterFooterSettings, NewsletterSubscriber, NewsletterTemplate, SegmentRule } from "./types.js";
import { parseSubscriberCsv } from "./csv.js";
export declare function SubscriberStatusBadge({ status }: {
    status: "subscribed" | "pending" | "unsubscribed" | "bounced";
}): React.JSX.Element;
export declare function CampaignStatusBadge({ status }: {
    status: "draft" | "scheduled" | "sending" | "sent" | "paused" | "failed";
}): React.JSX.Element;
export declare function NewsletterTemplateCard({ template, selected, onSelect }: {
    template: NewsletterTemplate;
    selected?: boolean;
    onSelect?: (id: string) => void;
}): React.JSX.Element;
export declare function NewsletterTemplateGallery({ templates, selectedId, onSelect }: {
    templates: NewsletterTemplate[];
    selectedId?: string;
    onSelect: (id: string) => void;
}): React.JSX.Element;
export declare function CampaignComposer({ value, audiences, onChange, onSave }: {
    value: CampaignDraft;
    audiences: NewsletterAudience[];
    onChange: (value: CampaignDraft) => void;
    onSave?: () => void;
}): React.JSX.Element;
export declare function SubscriberTable({ subscribers, selectedIds, onSelectionChange }: {
    subscribers: NewsletterSubscriber[];
    selectedIds?: string[];
    onSelectionChange?: (ids: string[]) => void;
}): React.JSX.Element;
export declare function SegmentBuilder({ rules, onChange }: {
    rules: SegmentRule[];
    onChange: (rules: SegmentRule[]) => void;
}): React.JSX.Element;
export declare function NewsletterPreview({ html, title }: {
    html: string;
    title?: string;
}): React.JSX.Element;
export declare function CampaignMetricsPanel({ metrics }: {
    metrics: CampaignMetrics;
}): React.JSX.Element;
export declare function AutomationSequence({ steps, onReorder }: {
    steps: AutomationStep[];
    onReorder?: (steps: AutomationStep[]) => void;
}): React.JSX.Element;
export declare function NewsletterArchiveGrid({ posts }: {
    posts: Array<{
        id: string;
        title: string;
        excerpt: string;
        date: string;
        href: string;
    }>;
}): React.JSX.Element;
export declare function SignupFormPreview({ title, description, onSubscribe }: {
    title?: string;
    description?: string;
    onSubscribe: (email: string, consent: boolean) => void;
}): React.JSX.Element;
export declare function EmailFooterSettingsForm({ value, onChange }: {
    value: NewsletterFooterSettings;
    onChange: (value: NewsletterFooterSettings) => void;
}): React.JSX.Element;
export declare function UnsubscribePreferenceCenter({ topics, selectedTopicIds, onChange, onUnsubscribeAll }: {
    topics: Array<{
        id: string;
        label: string;
        description?: string;
    }>;
    selectedTopicIds: string[];
    onChange: (selectedIds: string[]) => void;
    onUnsubscribeAll: () => void;
}): React.JSX.Element;
export declare function CampaignApprovalPanel({ subject, audienceCount, scheduledAt, checks, onApprove }: {
    subject: string;
    audienceCount: number;
    scheduledAt?: string;
    checks: DeliverabilityCheck[];
    onApprove: () => void;
}): React.JSX.Element;
export declare function SubscriberProfileCard({ subscriber, onUnsubscribe }: {
    subscriber: NewsletterSubscriber;
    onUnsubscribe?: (id: string) => void;
}): React.JSX.Element;
export declare function CsvImportPreview({ csvText, onImport }: {
    csvText: string;
    onImport: (rows: ReturnType<typeof parseSubscriberCsv>["rows"]) => void;
}): React.JSX.Element;
export declare function DeliverabilityChecklist({ checks }: {
    checks: DeliverabilityCheck[];
}): React.JSX.Element;
export declare function EmailSubjectField({ value, fallback, onChange, onCommit, maxLength }: {
    value: string | null;
    fallback: string;
    onChange: (value: string | null) => void;
    onCommit: () => void;
    maxLength?: number;
}): React.JSX.Element;
export declare function EmailHeaderPreview({ to, from, subject }: {
    to?: string;
    from?: string | null;
    subject?: string | null;
}): React.JSX.Element;
export declare function EmailSizeWarning({ html, siteUrl }: {
    html: string;
    siteUrl: string;
}): React.JSX.Element | null;
export declare function JourneyBuilderStepper({ steps, activeIndex, onStepClick }: {
    steps: Array<{
        id: string;
        label: string;
    }>;
    activeIndex: number;
    onStepClick?: (index: number) => void;
}): React.JSX.Element;
export declare function TestSendForm({ onSend }: {
    onSend: (email: string) => void;
}): React.JSX.Element;
//# sourceMappingURL=components.d.ts.map