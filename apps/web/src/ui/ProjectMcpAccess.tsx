import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, AlertCircle, CheckCircle2, ChevronDown, ChevronRight, Plug, RefreshCw, Search, ShieldCheck, Unplug } from 'lucide-react';

type McpTool = { name: string; description: string; inputSchema: unknown };
type McpServer = { id: string; name: string; connected: boolean; enabled: boolean; tools: McpTool[] };
type Invocation = { id: string; server_id: string; tool_name: string; status: string; duration_ms: number; error_code?: string | null; created_at: string };
type Props = { projectId: string; onOpenPlugins: () => void };

export function ProjectMcpAccess({ projectId, onOpenPlugins }: Props) {
  const [servers, setServers] = useState<McpServer[]>([]);
  const [invocations, setInvocations] = useState<Invocation[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [auditOpen, setAuditOpen] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [accessResponse, auditResponse] = await Promise.all([
        fetch(`/api/projects/${projectId}/mcp-access`),
        fetch(`/api/projects/${projectId}/mcp-invocations`)
      ]);
      const accessData = await accessResponse.json();
      const auditData = await auditResponse.json();
      if (!accessResponse.ok) throw new Error(accessData.error || 'Could not load connected MCP tools.');
      if (!auditResponse.ok) throw new Error(auditData.error || 'Could not load MCP activity.');
      setServers(Array.isArray(accessData.servers) ? accessData.servers : []);
      setInvocations(Array.isArray(auditData.invocations) ? auditData.invocations : []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'MCP tools are unavailable.');
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => { void refresh(); }, [refresh]);

  const connectedCount = servers.filter(server => server.connected).length;
  const totalTools = servers.reduce((count, server) => count + server.tools.length, 0);
  const filtered = useMemo(() => servers.map(server => ({
    ...server,
    tools: server.tools.filter(tool => !query.trim() || `${tool.name} ${tool.description}`.toLowerCase().includes(query.trim().toLowerCase()))
  })).filter(server => !query.trim() || server.tools.length || server.name.toLowerCase().includes(query.trim().toLowerCase())), [servers, query]);

  return <section className="project-mcp-panel">
    <div className="project-mcp-heading">
      <div className="project-mcp-heading-icon"><ShieldCheck size={16}/></div>
      <div><h2>Shared local plugin access</h2><p>Every connected plugin and every tool it exposes is available to all MycoMind projects and local agents.</p></div>
      <div className="project-mcp-heading-actions"><span>{totalTools} tools</span><button className="icon-quiet" onClick={() => void refresh()} disabled={loading} title="Refresh connected tools"><RefreshCw size={14}/></button></div>
    </div>
    <div className="project-mcp-policy"><CheckCircle2 size={13}/><span>Single-user local mode · no project allowlists · tools are shared automatically when a plugin connects</span></div>
    {error ? <div className="project-mcp-error"><AlertCircle size={14}/>{error}</div> : null}
    <label className="project-mcp-search"><Search size={13}/><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Find a connected tool…"/></label>
    {loading ? <div className="project-mcp-loading">Discovering connected local plugins…</div> : filtered.length ? <div className="project-mcp-servers">
      {filtered.map(server => <details className="project-mcp-server" key={server.id} open={Boolean(query) || server.connected}>
        <summary className="project-mcp-server-head"><div><b>{server.name}</b><small>{server.id} · {server.tools.length} {server.tools.length === 1 ? 'tool' : 'tools'}</small></div><span className={'project-mcp-state ' + (server.connected ? 'connected' : 'offline')}>{server.connected ? 'shared / connected' : 'disconnected'}</span></summary>
        {server.connected ? (server.tools.length ? <div className="project-mcp-tools">
          {server.tools.map(tool => <div className="project-mcp-tool" key={tool.name}><div className="project-mcp-tool-copy"><b>{tool.name}</b><small>{tool.description || 'No description supplied by this plugin.'}</small></div><span className="project-mcp-available"><CheckCircle2 size={11}/> Available</span></div>)}
        </div> : <div className="project-mcp-empty">This connected plugin exposes no tools.</div>) : <div className="project-mcp-empty"><Unplug size={13}/> Reconnect this plugin in Plugins to make its tools available.</div>}
      </details>)}
    </div> : <div className="project-mcp-empty"><Plug size={14}/> {query ? 'No tools match that search.' : 'No plugins are registered yet.'}</div>}
    <button className="project-mcp-link" onClick={onOpenPlugins}>Manage all local plugin connections <ChevronRight size={13}/></button>
    <div className="project-mcp-audit-head"><button onClick={() => setAuditOpen(value => !value)}><Activity size={14}/><span>Recent tool activity ({invocations.length})</span>{auditOpen ? <ChevronDown size={13}/> : <ChevronRight size={13}/>}</button></div>
    {auditOpen ? <div className="project-mcp-audit">{invocations.length > 0 ? <>{invocations.map(item => <div className="project-mcp-audit-row" key={item.id}><span className={'audit-dot ' + item.status}/><b>{item.tool_name}</b><small>{item.server_id}</small><span>{item.status}</span><time>{new Date(item.created_at).toLocaleString()}</time></div>)}</> : <div className="project-mcp-empty">No tool activity has been recorded for this project yet.</div>}</div> : null}
  </section>;
}
