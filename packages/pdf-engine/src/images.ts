import { PDFDocument } from "pdf-lib";

export type PdfImageInput = { name: string; type: string; bytes: Uint8Array };
export type ImagesToPdfOptions = { maxTotalBytes?: number; maxDimension?: number };

/** Convert PNG/JPEG images into a multi-page PDF, preserving aspect ratio and source order. */
export async function imagesToPdf(images: readonly PdfImageInput[], options: ImagesToPdfOptions = {}): Promise<Uint8Array> {
  if (!images.length) throw new Error("Choose at least one PNG or JPEG image.");
  const totalBytes = images.reduce((total, image) => total + image.bytes.byteLength, 0);
  const maxTotalBytes = options.maxTotalBytes ?? 100 * 1024 * 1024;
  if (totalBytes > maxTotalBytes) throw new Error(`The selected images exceed the configured size limit.`);
  const maxDimension = options.maxDimension ?? 1440;
  const document = await PDFDocument.create();
  document.setTitle("Images converted to PDF");
  for (const file of images) {
    const type = file.type.toLowerCase();
    if (type !== "image/png" && type !== "image/jpeg") throw new Error(`Unsupported image: ${file.name}. Choose PNG or JPEG files.`);
    const image = type === "image/png" ? await document.embedPng(file.bytes) : await document.embedJpg(file.bytes);
    const scale = Math.min(1, maxDimension / Math.max(image.width, image.height));
    const width = Math.max(1, image.width * scale);
    const height = Math.max(1, image.height * scale);
    const page = document.addPage([width, height]);
    page.drawImage(image, { x: 0, y: 0, width, height });
  }
  return new Uint8Array(await document.save());
}
