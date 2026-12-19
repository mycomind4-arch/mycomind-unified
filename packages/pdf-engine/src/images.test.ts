import { describe, expect, it } from "vitest";
import { imagesToPdf } from "./images";

describe("reusable image-to-PDF conversion", () => {
  it("rejects unsupported image formats with a useful error", async () => {
    await expect(imagesToPdf([{ name: "diagram.svg", type: "image/svg+xml", bytes: new Uint8Array([1]) }]))
      .rejects.toThrow("Choose PNG or JPEG files.");
  });

  it("enforces the configured aggregate byte limit", async () => {
    await expect(imagesToPdf([{ name: "large.png", type: "image/png", bytes: new Uint8Array([1, 2, 3]) }], { maxTotalBytes: 2 }))
      .rejects.toThrow("exceed the configured size limit.");
  });
});
