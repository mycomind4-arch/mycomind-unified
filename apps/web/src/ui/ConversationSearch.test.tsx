/** @vitest-environment jsdom */
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ConversationSearch } from './ConversationSearch';

const result = { id: 'c-1', title: 'Project Atlas', agent_id: null, message_id: 'm-1', role: 'assistant', snippet: 'The deployment checklist is ready.', created_at: '2026-12-26T10:00:00.000Z' };

describe('ConversationSearch', () => {
  it('shows matching conversation snippets and opens the selected conversation', () => {
    const onOpen = vi.fn();
    render(<ConversationSearch query="Atlas" onQueryChange={vi.fn()} results={[result]} busy={false} onOpen={onOpen}/>);
    expect(screen.getByText('Project Atlas')).toBeTruthy();
    expect(screen.getByText(/deployment checklist is ready/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Project Atlas/ }));
    expect(onOpen).toHaveBeenCalledWith('c-1');
  });
  it('shows a minimum query hint before searching', () => {
    render(<ConversationSearch query="a" onQueryChange={vi.fn()} results={[]} busy={false} onOpen={vi.fn()}/>);
    expect(screen.getByText(/at least two characters/)).toBeTruthy();
  });
});
