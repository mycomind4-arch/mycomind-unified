import { localOllamaModel } from './agents/ollama-local';

const MAX_CHAPTER_CHARS = 60_000;
const MAX_CHUNK_CHARS = 3_600;

export function splitPolishChunks(text: string, maxChars = MAX_CHUNK_CHARS): string[] {
  const paragraphs = text.split(/\n\s*\n/).map(part => part.trim()).filter(Boolean);
  const chunks: string[] = [];
  let current = '';
  const addPart = (part: string) => {
    if (!part) return;
    if (part.length > maxChars) {
      const sentences = part.split(/(?<=[.!?])\s+/);
      let fragment = '';
      for (const sentence of sentences) {
        if (fragment && fragment.length + sentence.length + 1 > maxChars) {
          if (current) { chunks.push(current); current = ''; }
          chunks.push(fragment);
          fragment = '';
        }
        if (!fragment && sentence.length > maxChars) {
          for (let i = 0; i < sentence.length; i += maxChars) {
            if (current) { chunks.push(current); current = ''; }
            chunks.push(sentence.slice(i, i + maxChars));
          }
        } else {
          fragment = fragment ? fragment + ' ' + sentence : sentence;
        }
      }
      if (fragment) addPart(fragment);
      return;
    }
    const candidate = current ? current + '\n\n' + part : part;
    if (candidate.length > maxChars && current) {
      chunks.push(current);
      current = part;
    } else current = candidate;
  };
  for (const paragraph of paragraphs) addPart(paragraph);
  if (current) chunks.push(current);
  return chunks;
}

export async function polishChapterLocally(text: string, sectionTitle: string, bookTitle = '') {
  const source = text.trim();
  if (!source) throw new Error('This chapter has no text to polish.');
  if (source.length > MAX_CHAPTER_CHARS) throw new Error('This chapter is too long for the local polishing pass (60,000 characters maximum). Try polishing it in smaller sections.');
  const chunks = splitPolishChunks(source);
  if (!chunks.length) throw new Error('This chapter has no readable text to polish.');

  const revised: string[] = [];
  const model = localOllamaModel();
  for (let index = 0; index < chunks.length; index++) {
    const prompt = [
      'You are a careful professional book copyeditor. Edit the supplied manuscript passage only.',
      'Improve grammar, punctuation, clarity, sentence flow, paragraph rhythm, and consistency while preserving the author’s voice, meaning, point of view, tense, character names, facts, and level of detail.',
      'Do not invent scenes, facts, dialogue, explanations, headings, or chapter labels. Do not summarize, shorten substantially, or add commentary.',
      'Keep dialogue as dialogue. Keep paragraph breaks where they support the scene; use clean blank lines between paragraphs.',
      'The passage may contain exact tokens such as [[MYCOMIND_IMAGE_0]]. These are protected image anchors: reproduce every token exactly once, unchanged, on its own line, and keep it in its original relative position. Never remove, rename, duplicate, or move an image anchor.',
      'Return only the edited manuscript passage. No Markdown fences, preamble, notes, or explanations.',
      'Book: ' + (bookTitle || 'Untitled book'),
      'Book section: ' + sectionTitle,
      'Passage ' + (index + 1) + ' of ' + chunks.length,
      'MANUSCRIPT PASSAGE:',
      chunks[index]
    ].join('\n\n');

    const response = await fetch((process.env.MYCOMIND_OLLAMA_URL || 'http://127.0.0.1:11434').replace(/\/$/, '') + '/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        stream: false,
        keep_alive: '10m',
        messages: [
          { role: 'system', content: 'You edit prose conservatively. Protect all image anchor tokens exactly. Return only the revised passage.' },
          { role: 'user', content: prompt }
        ],
        options: { num_ctx: 4096, num_predict: 1400, temperature: 0.15 }
      }),
      signal: AbortSignal.timeout(180_000)
    });
    const payload = await response.json().catch(() => ({})) as { message?: { content?: string }; error?: string };
    if (!response.ok) throw new Error(payload.error || 'Local Qwen request failed (' + response.status + ').');
    const output = payload.message?.content?.trim() || '';
    if (!output) throw new Error('Local Qwen returned an empty result for passage ' + (index + 1) + '.');
    revised.push(output.replace(/^\s*```(?:text|markdown)?\s*/i, '').replace(/\s*```\s*$/, '').trim());
  }

  return { text: revised.join('\n\n'), model, chunks: chunks.length };
}
