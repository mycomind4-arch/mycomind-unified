import type { CampaignDraft, CampaignMetrics, NewsletterAudience, NewsletterSubscriber } from "./types.js";

/**
 * Server-side provider boundary. Implementations must keep API keys and SMTP credentials
 * on the server; never pass secrets into browser components.
 */
export interface NewsletterProviderAdapter {
  listAudiences(): Promise<NewsletterAudience[]>;
  listSubscribers(audienceId: string): Promise<NewsletterSubscriber[]>;
  createDraft(draft: CampaignDraft): Promise<{ id: string }>;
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
export const NEWSLETTER_PROVIDER_CAPABILITIES: Record<string, NewsletterProviderCapabilities> = {
  ghost: {
    provider: "Ghost",
    supportsScheduling: true,
    supportsSegments: false,
    supportsAutomation: false,
    supportsPublicArchive: true,
    supportsTransactionalEmail: false
  },
  listmonk: {
    provider: "listmonk",
    supportsScheduling: true,
    supportsSegments: true,
    supportsAutomation: false,
    supportsPublicArchive: false,
    supportsTransactionalEmail: true
  },
  dittofeed: {
    provider: "Dittofeed",
    supportsScheduling: true,
    supportsSegments: true,
    supportsAutomation: true,
    supportsPublicArchive: false,
    supportsTransactionalEmail: true
  },
  plunk: {
    provider: "Plunk",
    supportsScheduling: true,
    supportsSegments: false,
    supportsAutomation: true,
    supportsPublicArchive: false,
    supportsTransactionalEmail: true
  }
};
