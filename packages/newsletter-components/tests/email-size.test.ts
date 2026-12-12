import { describe, expect, it } from "vitest";
import { estimateEmailSize, EMAIL_SIZE_LIMIT_BYTES } from "../src/email-size.js";

describe("Ghost email-size utility", () => {
  it("estimates UTF-8 message size and clipping threshold", () => {
    const result = estimateEmailSize("<p>hello</p>", "https://example.com");
    expect(result.overLimit).toBe(false);
    expect(result.sizeKb).toBe(0);
    expect(EMAIL_SIZE_LIMIT_BYTES).toBe(102400);
  });

  it("accounts for tracked-link rewriting", () => {
    const result = estimateEmailSize(`<a href="https://a.co">Read</a>`.padEnd(102400, " "), "https://example.com");
    expect(result.sizeKb).toBeGreaterThanOrEqual(100);
  });
});
