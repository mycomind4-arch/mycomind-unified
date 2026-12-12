import type { SubscriberImportRow } from "./types.js";
/** RFC-4180-style parser for ordinary CSV exports, including quoted commas and newlines. */
export declare function parseCsv(text: string): string[][];
export declare function parseSubscriberCsv(text: string): {
    rows: SubscriberImportRow[];
    errors: string[];
};
//# sourceMappingURL=csv.d.ts.map