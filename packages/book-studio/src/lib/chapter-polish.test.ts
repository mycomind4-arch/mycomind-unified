import { describe, expect, it } from 'vitest';
import { buildPolishedDocument, extractPolishSource } from './chapter-polish';

describe('chapter polish document conversion', () => {
  it('keeps image nodes as protected anchors through a revised passage', () => {
    const original = JSON.stringify({ type: 'doc', content: [
      { type: 'paragraph', content: [{ type: 'text', text: 'The first paragraph.' }] },
      { type: 'image', attrs: { src: 'data:image/png;base64,abc', alt: 'Map' } },
      { type: 'paragraph', content: [{ type: 'text', text: 'The last paragraph.' }] }
    ] });
    const extracted = extractPolishSource(original);
    expect(extracted.text).toContain('[[MYCOMIND_IMAGE_0]]');
    const result = JSON.parse(buildPolishedDocument(extracted.text.replace('The first paragraph.', 'The polished first paragraph.'), extracted.images));
    expect(result.content[1]).toMatchObject({ type: 'image', attrs: { alt: 'Map' } });
    expect(result.content[0].content[0].text).toBe('The polished first paragraph.');
  });

  it('refuses a revision that drops an image anchor', () => {
    const extracted = extractPolishSource(JSON.stringify({ type: 'doc', content: [
      { type: 'image', attrs: { src: 'data:image/png;base64,abc' } }
    ] }));
    expect(() => buildPolishedDocument('A revision with no image marker.', extracted.images)).toThrow(/did not preserve every chapter image anchor/);
  });

  it('supports imported plain-text sections', () => {
    expect(extractPolishSource('A plain text chapter.').text).toBe('A plain text chapter.');
  });
});
