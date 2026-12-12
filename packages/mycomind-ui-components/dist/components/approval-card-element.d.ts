export interface ApprovalCardElementOptions {
    title: string;
    description?: string;
    details?: string;
    timestamp?: string;
    approveLabel?: string;
    rejectLabel?: string;
    onApprove: () => void | Promise<void>;
    onReject: () => void | Promise<void>;
}
declare const HTMLElementBase: typeof HTMLElement;
export declare class ApprovalCardElement extends HTMLElementBase {
    private options?;
    configure(options: ApprovalCardElementOptions): void;
    connectedCallback(): void;
    private render;
}
declare global {
    interface HTMLElementTagNameMap {
        "mycomind-approval-card": ApprovalCardElement;
    }
}
export {};
//# sourceMappingURL=approval-card-element.d.ts.map