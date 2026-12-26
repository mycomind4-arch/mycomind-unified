/** @vitest-environment jsdom */
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MarkdownMessage } from './MarkdownMessage';

describe('MarkdownMessage', () => {
  it('renders GitHub-flavored Markdown, tables, code and safe external links', () => {
    render(<MarkdownMessage content={'## Findings\n\n- First item\n- Second item\n\n| Check | Result |\n| --- | --- |\n| Tests | Passed |\n\n```ts\nconst answer = 42;\n```\n\n[Source](https://example.com/source)'} />);
    expect(screen.getByRole('heading', { name: 'Findings' })).toBeTruthy();
    expect(screen.getByText('First item')).toBeTruthy();
    expect(screen.getByRole('table')).toBeTruthy();
    expect(screen.getByText('const answer = 42;')).toBeTruthy();
    const link = screen.getByRole('link', { name: 'Source' });
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toContain('noopener');
  });

  it('renders inline image and safe video previews', () => {
    render(<MarkdownMessage content={'![Diagram](https://example.com/diagram.png)\n\n[Clip](https://example.com/clip.mp4)'} />);
    expect(screen.getByRole('img', { name: 'Diagram' })).toBeTruthy();
    expect(screen.getByLabelText('Video preview')).toBeTruthy();
  });
});
