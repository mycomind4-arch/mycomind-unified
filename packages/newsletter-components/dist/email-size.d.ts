/** Gmail clips a message behind "View entire message" from this size on. */
export declare const EMAIL_SIZE_LIMIT_BYTES: number;
export interface EmailSizeEstimate {
    overLimit: boolean;
    /** The estimated size, rounded to whole kilobytes of 1024 bytes. */
    sizeKb: number;
}
/**
 * Estimates the size of the email a post would be sent as, from its rendered
 * preview and the site URL its tracked links are rewritten under.
 */
export declare function estimateEmailSize(html: string, siteUrl: string): EmailSizeEstimate;
//# sourceMappingURL=email-size.d.ts.map