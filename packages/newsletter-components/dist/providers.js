/** Capability descriptors keep provider-specific behavior out of shared UI. */
export const NEWSLETTER_PROVIDER_CAPABILITIES = {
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
//# sourceMappingURL=providers.js.map