import type { CampaignDraft, CampaignMetrics, NewsletterAudience, NewsletterSubscriber } from "./types.js";
/**
 * Server-side provider boundary. Implementations must keep API keys and SMTP credentials
 * on the server; never pass secrets into browser components.
 */
export interface NewsletterProviderAdapter {
    listAudiences(): Promise<NewsletterAudience[]>;
    listSubscribers(audienceId: string): Promise<NewsletterSubscriber[]>;
    createDraft(draft: CampaignDraft): Promise<{
        id: string;
    }>;
    scheduleCampaign(campaignId: string, scheduledAt: string): Promise<void>;
    sendTest(campaignId: string, recipient: string): Promise<void>;
    getCampaignMetrics(campaignId: string): Promise<CampaignMetrics>;
    unsubscribe(subscriberId: string): Promise<void>;
}
export interface NewsletterProviderCapabilities {
    provider: string;
    supportsScheduling: boolean;
    supportsSegments: boolean;
    supportsAutomation: boolean;
    supportsPublicArchive: boolean;
    supportsTransactionalEmail: boolean;
}
/** Capability descriptors keep provider-specific behavior out of shared UI. */
export declare const NEWSLETTER_PROVIDER_CAPABILITIES: Record<string, NewsletterProviderCapabilities>;
//# sourceMappingURL=providers.d.ts.map