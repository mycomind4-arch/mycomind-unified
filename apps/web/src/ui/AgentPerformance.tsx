import { useEffect, useState } from 'react';
import { Activity, RefreshCw, Star, TrendingUp } from 'lucide-react';

type AgentRow = {
  id: string; name: string; role: string; enabled: number; totalRuns: number;
  successfulRuns: number; failedRuns: number; averageDurationMs: number | null;
  specialistsSpawned: number; toolCalls: number; averageOwnerRating: number | null;
};
type Run = {
  id: string; provider: string; model: string | null; task_class: string; status: string;
  started_at: string; duration_ms: number | null; specialists_spawned: number;
  tool_calls: number; files_changed: number; error_code: string | null; error_message: string | null;
};
type Signal = { priority: string; source: string; recommendation: string };
const duration = (value?: number | null) => value == null ? '—' : value < 60_000 ? Math.round(value / 1000) + 's' : Math.round(value / 60_000) + 'm';
const successRate = (row: AgentRow) => row.totalRuns ? Math.round((row.successfulRuns / row.totalRuns) * 100) + '%' : '—';

export default function AgentPerformance() {
  const [agents, setAgents] = useState<AgentRow[]>([]);
  const [selected, setSelected] = useState('');
  const [runs, setRuns] = useState<Run[]>([]);
  const [signals, setSignals] = useState<Signal[]>([]);
  const [days, setDays] = useState(30);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState('');
  const refresh = async (agentId = selected, windowDays = days) => {
    setLoading(true);
    try {
      const response = await fetch('/api/agent-performance?days=' + windowDays);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load agent performance.');
      const next = data.agents || [];
      setAgents(next);
      const target = agentId || next[0]?.id || '';
      if (!agentId && target) setSelected(target);
      if (target) {
        const [metrics, improvement] = await Promise.all([
          fetch('/api/agents/' + target + '/metrics?days=' + windowDays),
          fetch('/api/agents/' + target + '/improvements?days=' + windowDays)
        ]);
        const m = await metrics.json(); const i = await improvement.json();
        if (metrics.ok) setRuns(m.recentRuns || []);
        if (improvement.ok) setSignals(i.signals || []);
      } else { setRuns([]); setSignals([]); }
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Performance data is unavailable.'); }
    finally { setLoading(false); }
  };
  useEffect(() => { void refresh('', days); }, [days]);
  useEffect(() => { if (selected) void refresh(selected, days); }, [selected]);
  async function rateRun(runId: string, rating: number) {
    try {
      const response = await fetch('/api/agents/' + selected + '/feedback', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ runId, rating, category: 'quality' })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not save feedback.');
      setNotice('Owner feedback saved. It will inform the improvement review.');
      await refresh(selected, days);
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Could not save feedback.'); }
  }
  const selectedAgent = agents.find(agent => agent.id === selected);
  return <div className="plugins-page agent-performance-page">
    <div className="plugins-intro"><Activity size={24}/><h1>Agent performance</h1><p>Track completed work, provider reliability, specialist activity and owner feedback. Recommendations are advisory; profiles are never silently rewritten.</p></div>
    <div className="approval-toolbar">
      <div><b>{agents.reduce((sum, agent) => sum + Number(agent.totalRuns || 0), 0)} recorded runs</b><small>Local conversation telemetry · last {days} days</small></div>
      <div className="approval-filter">
        <button className={days===7?'selected':''} onClick={()=>setDays(7)}>7 days</button>
        <button className={days===30?'selected':''} onClick={()=>setDays(30)}>30 days</button>
        <button className={days===90?'selected':''} onClick={()=>setDays(90)}>90 days</button>
        <button className="icon-quiet" onClick={()=>void refresh(selected,days)} title="Refresh performance"><RefreshCw size={14}/></button>
      </div>
    </div>
    {notice?<div className="plugin-empty">{notice}</div>:null}
    <div className="provider-grid agent-performance-grid">
      {agents.map(agent=><button key={agent.id} className={'provider-card agent-performance-card '+(selected===agent.id?'selected':'')} onClick={()=>setSelected(agent.id)}>
        <div className="provider-title"><b>{agent.name}</b><span className="provider-tag">{agent.id==='mycomind-main'?'coordinator':agent.enabled?'enabled':'disabled'}</span></div>
        <p>{agent.role} · {agent.totalRuns} runs · {successRate(agent)} success</p>
        <small className="provider-help">Avg {duration(agent.averageDurationMs)} · {agent.specialistsSpawned || 0} specialists · owner rating {agent.averageOwnerRating ?? '—'}</small>
      </button>)}
    </div>
    {loading?<div className="plugin-empty">Loading performance data…</div>:null}
    {selectedAgent?<section className="provider-card agent-performance-detail">
      <div className="provider-title"><b>{selectedAgent.name} · recent runs</b><span className="provider-tag">{selectedAgent.totalRuns} total</span></div>
      {runs.length===0?<p className="plugin-empty">No completed agent runs recorded in this period. Start a conversation with this agent to build its baseline.</p>:runs.map(run=><div className="agent-run-row" key={run.id}>
        <div className="agent-run-main">
          <b>{run.task_class}</b><span className={'preview-state '+(run.status==='succeeded'?'ready':run.status==='failed'?'failed':'')}>{run.status}</span>
          <small>{new Date(run.started_at).toLocaleString()} · {run.provider} · {duration(run.duration_ms)}</small>
          <small>{run.specialists_spawned} specialists · {run.tool_calls} commands · {run.files_changed} file changes</small>
          {run.error_code?<small className="preview-error">{run.error_code}: {run.error_message}</small>:null}
        </div>
        <div className="agent-run-rating" title="Rate this run">
          <small>Rate</small>
          {[1,2,3,4,5].map(rating=><button key={rating} onClick={()=>void rateRun(run.id,rating)} aria-label={'Rate '+rating+' out of 5'}><Star size={13} fill="none"/><span>{rating}</span></button>)}
        </div>
      </div>)}
    </section>:null}
    {selectedAgent?<section className="provider-card agent-improvement">
      <div className="provider-title"><b><TrendingUp size={16}/> Improvement signals</b><span className="provider-tag">advisory only</span></div>
      {signals.length===0?<p>No improvement flags for this period. Keep collecting representative tasks and owner feedback.</p>:signals.map((signal,index)=><div className="agent-signal" key={signal.source+index}><span className={'approval-risk '+signal.priority}>{signal.priority.toUpperCase()}</span><div><b>{signal.source.replace(/_/g,' ')}</b><p>{signal.recommendation}</p></div></div>)}
    </section>:null}
  </div>;
}
