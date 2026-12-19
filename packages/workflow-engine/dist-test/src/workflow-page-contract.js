export const WORKFLOW_AUTHORITY_SECTIONS = [
    "overview",
    "when-to-use",
    "when-not-to-use",
    "official-sources",
    "deadlines",
    "documents",
    "information",
    "evidence",
    "how-it-works",
    "issues",
    "requirements",
    "common-mistakes",
    "scenarios",
    "checklists",
    "templates",
    "faq",
    "glossary",
    "related-workflows",
    "execution",
    "mailing-proof",
    "freshness",
];
export function isAuthorityPageReady(page) {
    return page.authoritySections.length === WORKFLOW_AUTHORITY_SECTIONS.length
        && page.maturity !== "placeholder";
}
export function canClaimSourceVerified(page) {
    return page.maturity === "source-verified"
        || page.maturity === "workflow-wired"
        || page.maturity === "gold"
        || page.maturity === "production-verified";
}
