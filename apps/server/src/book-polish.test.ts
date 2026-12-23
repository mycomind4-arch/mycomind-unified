import { afterEach, describe, expect, it, vi } from 'vitest';
import { polishChapterLocally, splitPolishChunks } from './book-polish';

afterEach(() => vi.unstubAllGlobals());

describe('local chapter polishing', () => {
  it('groups paragraphs without exceeding the requested chunk size', () => {
    const chunks = splitPolishChunks('First paragraph.\n\nSecond paragraph.\n\nThird paragraph.', 36);
    expect(chunks).toHaveLength(2);
    expect(chunks.join('\n\n')).toContain('Third paragraph.');
    expect(chunks.every(chunk => chunk.length <= 36)).toBe(true);
  });

  it('splits an oversized paragraph at sentence boundaries', () => {
    const chunks = splitPolishChunks('One sentence is here. Another sentence is here. A third sentence is here.', 28);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.join(' ')).toContain('A third sentence is here.');
  });

  it('calls only the local Ollama chat endpoint and returns the revised passage', async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => new Response(JSON.stringify({ message: { content: 'A polished passage.' } }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const result = await polishChapterLocally('An original passage.', 'Chapter One');
    expect(result).toMatchObject({ text: 'A polished passage.', model: 'qwen2.5-coder:1.5b', chunks: 1 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain('127.0.0.1:11434/api/chat');
    const request = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(request.model).toBe('qwen2.5-coder:1.5b');
    expect(request.options.num_ctx).toBe(4096);
  });
});
