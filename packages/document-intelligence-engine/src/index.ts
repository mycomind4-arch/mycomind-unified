export type ExtractionMethod = "pdf_text" | "docling" | "grobid" | "ocr_required" | "empty";
export interface ExtractedPage { pageNumber: number; text: string }
export interface SourceRef { documentId: string; documentName: string; page: number | null; excerpt: string; extractionMethod: ExtractionMethod; confidence: number }
export interface DocumentExtractionRequest { documentId: string; contentType: string; content: Uint8Array; filename: string }
export interface ExtractedTable { page?: number; rows: readonly (readonly string[])[] }
export type ProviderDocumentKind = "text_pdf" | "image_only_pdf" | "image" | "text" | "unknown";
export interface ProviderExtractedDocument { documentId: string; documentName: string; kind: ProviderDocumentKind; text: string; pages: readonly ExtractedPage[]; tables: readonly ExtractedTable[]; sourceRefs: readonly SourceRef[]; warnings: readonly string[]; metadata: Record<string, unknown> }
export interface DocumentIntelligenceProvider { readonly name: string; extract(request: DocumentExtractionRequest): Promise<ProviderExtractedDocument> }
export * from "./pdfjs-server.js";
export * from "./docling-provider.js";
export * from "./grobid-provider.js";
export * from "./vision.js";
export * from "./anthropic-vision-provider.js";
export * from "./extraction-schema.js";
