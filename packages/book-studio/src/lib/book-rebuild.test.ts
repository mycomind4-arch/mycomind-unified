import { describe, expect, it } from 'vitest';
import { parseEditorialJSON, splitForEditorialReview } from './book-rebuild';

describe('book rebuild editorial pipeline', () => {
  it('splits long chapters without dropping text', () => {
    const source = ['A'.repeat(60), 'B'.repeat(60), 'C'.repeat(60)].join('\n\n');
    const chunks = splitForEditorialReview(source, 80);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.join('\n\n')).toBe(source);
    expect(chunks.every((chunk) => chunk.length <= 80)).toBe(true);
  });

  it('accepts only exact source-anchored editorial proposals', () => {
    const source = 'The old house stood beside the river.';
    const result = parseEditorialJSON(JSON.stringify({
      summary: 'One clarity improvement.',
      findings: [{ severity: 'note', category: 'clarity', explanation: 'Consider a more specific image.' }],
      proposedChanges: [
        { originalText: 'old house', replacementText: 'weathered farmhouse', rationale: 'More specific.' },
        { originalText: 'a castle', replacementText: 'the fortress', rationale: 'Not in source.' },
      ],
    }), source);
    expect(result.proposals).toHaveLength(1);
    expect(result.proposals[0].originalText).toBe('old house');
  });

  it('rejects malformed or unstructured model output', () => {
    expect(() => parseEditorialJSON('I think the writing is good.', 'source text')).toThrow(/structured editorial report/);
  });
});
