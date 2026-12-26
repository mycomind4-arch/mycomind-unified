import { MessageSquare, Search } from 'lucide-react';

type ConversationSearchResult = {
  id: string;
  title: string;
  agent_id: string | null;
  message_id: string;
  role: string;
  snippet: string;
  created_at: string;
};

type Props = {
  query: string;
  onQueryChange: (value: string) => void;
  results: ConversationSearchResult[];
  busy: boolean;
  onOpen: (conversationId: string) => void;
};

export function ConversationSearch({ query, onQueryChange, results, busy, onOpen }: Props) {
  return <section className="conversation-search-page">
    <header className="conversation-search-header">
      <div className="conversation-search-mark"><Search size={20}/></div>
      <div><h1>Search conversations</h1><p>Find previous decisions, answers and work by title or message content.</p></div>
    </header>
    <label className="conversation-search-input"><Search size={16}/><input aria-label="Search conversations" autoFocus value={query} onChange={event => onQueryChange(event.target.value)} placeholder="Search your conversation history…"/><kbd>⌘ K</kbd></label>
    {query.trim().length < 2 ? <p className="conversation-search-hint">Enter at least two characters to search your history.</p> : busy ? <p className="conversation-search-hint">Searching conversation history…</p> : results.length === 0 ? <p className="conversation-search-hint">No matching conversations found.</p> : <div className="conversation-search-results">{results.map(result => <button type="button" className="conversation-search-result" key={result.message_id} onClick={() => onOpen(result.id)}><span className="conversation-search-result-icon"><MessageSquare size={15}/></span><span className="conversation-search-result-body"><b>{result.title}</b><span>{result.role === 'user' ? 'You' : 'MycoMind'} · {result.snippet}</span><small>{new Date(result.created_at).toLocaleString()}</small></span></button>)}</div>}
  </section>;
}
