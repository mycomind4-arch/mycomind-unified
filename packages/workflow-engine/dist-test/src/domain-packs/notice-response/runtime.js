export const NOTICE_RESPONSE_STEPS = [
    { id: "notice", label: "Notice" },
    { id: "analysis", label: "Analysis" },
    { id: "response", label: "Response facts" },
    { id: "evidence", label: "Supporting documents" },
    { id: "draft", label: "Response draft" },
    { id: "review", label: "Review" },
    { id: "mail", label: "Pay & mail" },
];
export function completedNoticeResponseSteps(input) {
    const completed = [];
    if (input.hasCleanNotice)
        completed.push("notice");
    if (input.hasAnalysis)
        completed.push("analysis");
    if (input.hasResponseFacts)
        completed.push("response");
    if (input.hasEvidenceReview)
        completed.push("evidence");
    if (input.hasDraft)
        completed.push("draft");
    if (input.hasApproval)
        completed.push("review");
    return completed;
}
