import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  importPdfToMcdf: vi.fn(),
  saveMcdfArchive: vi.fn(),
}));

vi.mock('@mycomind/pdf-engine', () => ({ importPdfToMcdf: mocks.importPdfToMcdf }));
vi.mock('./mcdf-storage', () => ({ saveMcdfArchive: mocks.saveMcdfArchive }));

import { importPdfFile } from './pdf-import';

const sourceHash = 'a'.repeat(64);

describe('Book Studio shared MCDF PDF import', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.saveMcdfArchive.mockResolvedValue(undefined);
    mocks.importPdfToMcdf.mockResolvedValue({
      document: { id: 'mcdf-1' },
      archiveBytes: new Uint8Array([1, 2, 3]),
      assets: [],
      pageCount: 1,
      sha256: sourceHash,
      extractionMethod: 'native-text',
      ocrPageCount: 0,
      embeddedImageCount: 0,
      metadata: { title: 'My Sample Book', author: 'Test Author' },
      pages: [{
        pageNumber: 1,
        widthPt: 612,
        heightPt: 792,
        rotation: 0,
        textItems: [
          { str: 'Chapter One', transform: [1, 0, 0, 18, 72, 700], width: 100, height: 18, hasEOL: true },
          { str: 'A complete manuscript paragraph from the original PDF.', transform: [1, 0, 0, 11, 72, 660], width: 280, height: 11, hasEOL: true },
        ],
        images: [],
      }],
    });
  });

  it('uses the shared engine and preserves the source MCDF archive separately from book JSON', async () => {
    const file = new File(['%PDF-1.7 test bytes'], 'sample.pdf', { type: 'application/pdf' });
    const book = await importPdfFile(file);

    expect(mocks.importPdfToMcdf).toHaveBeenCalledOnce();
    expect(mocks.importPdfToMcdf.mock.calls[0][1]).toBe('sample.pdf');
    expect(mocks.saveMcdfArchive).toHaveBeenCalledWith(sourceHash, new Uint8Array([1, 2, 3]));
    expect(book.title).toBe('My Sample Book');
    expect(book.author).toBe('Test Author');
    expect(book.sections).toHaveLength(1);
    expect(book.sections[0].title).toBe('Chapter One');
    expect(book.sections[0].content).toContain('complete manuscript paragraph');
    expect(book.sections[0].sourcePages).toEqual([1]);
    expect(book.sourceDocument?.mcdfArchiveKey).toBe(sourceHash);
    expect(book.sourceDocument?.mcdfSchemaVersion).toBe(1);
  });

  it('does not return a book if immutable MCDF archive persistence fails', async () => {
    mocks.saveMcdfArchive.mockRejectedValueOnce(new Error('IndexedDB quota exceeded'));
    const file = new File(['%PDF-1.7 test bytes'], 'sample.pdf', { type: 'application/pdf' });
    await expect(importPdfFile(file)).rejects.toThrow('IndexedDB quota exceeded');
  });
});
