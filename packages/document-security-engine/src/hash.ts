import { createHash } from "node:crypto";

/** SHA-256 of the exact bytes; use the same bytes for inspection and persistence. */
export function computeDocumentSha256(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}
