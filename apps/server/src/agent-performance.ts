import { randomUUID } from 'node:crypto';
import { LangfuseOtelExporter } from '@mycomind/observability-engine';
import { sqlite } from './db';

export type AgentRunStatus = 'succeeded' | 'failed' | 'cancelled';
export type AgentRunStart = {
  agentId?: string; conversationId: string; provider: string; model?: string; taskClass: string;
  maxConcurrentAgents: number; maxSpecialists: number;
};
const cleanError = (value: string) => value
  .replace(/(?:Bearer\s+)[A-Za-z0-9._~-]+/gi, 'Bearer [redacted]')
  .replace(/(api[_-]?key|token|secret|password)\s*[:=]\s*[^\s,;]+/gi, '$1=[redacted]')
  .slice(0, 1000);
function errorCode(message: string) {
  const text = message.toLowerCase();
  if (/rate.?limit|quota|resource_exhausted/.test(text)) return 'provider_rate_limit';
  if (/timeout|timed out|execution limit/.test(text)) return 'timeout';
  if (/cancel|abort/.test(text)) return 'cancelled';
  if (/auth|unauthorized|credential|sign.?in/.test(text)) return 'provider_auth';
  if (/not available|unavailable|not connected|not configured/.test(text)) return 'provider_unavailable';
  if (/tool|mcp|permission|approval/.test(text)) return 'tool_or_permission';
  return 'agent_error';
}
export function startAgentRun(input: AgentRunStart) {
  const id = randomUUID();
  sqlite.prepare("INSERT INTO agent_runs (id,agent_id,conversation_id,provider,model,task_class,status,started_at,max_concurrent_agents,max_specialists) VALUES (?,?,?,?,?,?,'running',?,?,?)")
    .run(id, input.agentId || null, input.conversationId, input.provider, input.model || null, input.taskClass,
      new Date().toISOString(), input.maxConcurrentAgents, input.maxSpecialists);
  return id;
}
export function recordAgentRunEvent(runId: string, event: { kind: string; payload: Record<string, any> }) {
  const now = new Date().toISOString();
  if (event.kind === 'agent_activity' && Array.isArray(event.payload.agents)) {
    const upsert = sqlite.prepare('INSERT INTO agent_run_specialists (run_id,specialist_id,name,role,status,updated_at) VALUES (?,?,?,?,?,?) ON CONFLICT(run_id,specialist_id) DO UPDATE SET name=excluded.name,role=excluded.role,status=excluded.status,updated_at=excluded.updated_at');
    for (const agent of event.payload.agents) {
      if (!agent || typeof agent.id !== 'string') continue;
      upsert.run(runId, agent.id.slice(0, 160), String(agent.name || 'Specialist').slice(0, 100),
        String(agent.role || '').slice(0, 100), String(agent.status || 'working').slice(0, 40), now);
    }
    const count = sqlite.prepare('SELECT COUNT(*) AS count FROM agent_run_specialists WHERE run_id=?').get(runId) as { count: number };
    sqlite.prepare('UPDATE agent_runs SET specialists_spawned=? WHERE id=?').run(count.count, runId);
  }
  if (event.kind === 'command' && ['started','in_progress'].includes(String(event.payload.status || ''))) {
    sqlite.prepare('UPDATE agent_runs SET tool_calls=tool_calls+1 WHERE id=?').run(runId);
  }
  if (event.kind === 'file_change' && Array.isArray(event.payload.changes)) {
    sqlite.prepare('UPDATE agent_runs SET files_changed=files_changed+? WHERE id=?').run(event.payload.changes.length, runId);
  }
  if (event.kind === 'error') {
    const message = String(event.payload.message || 'Agent error');
    sqlite.prepare('UPDATE agent_runs SET error_code=?,error_message=? WHERE id=?').run(errorCode(message), cleanError(message), runId);
  }
}
export function finishAgentRun(runId: string, input: { status: AgentRunStatus; provider: string; model?: string; durationMs: number; error?: string | null }) {
  const message = input.error ? cleanError(input.error) : null;
  const finishedAt = new Date().toISOString();
  sqlite.prepare("UPDATE agent_runs SET status=?,provider=?,model=?,duration_ms=?,finished_at=?,error_code=COALESCE(error_code,?),error_message=COALESCE(error_message,?) WHERE id=? AND status='running'")
    .run(input.status, input.provider, input.model || null, Math.max(0, Math.floor(input.durationMs)),
      finishedAt, message ? errorCode(message) : null, message, runId);
  exportAgentRunToLangfuse(runId, finishedAt);
}

function exportAgentRunToLangfuse(runId: string, finishedAt: string) {
  const publicKey = process.env.LANGFUSE_PUBLIC_KEY?.trim();
  const secretKey = process.env.LANGFUSE_SECRET_KEY?.trim();
  if (!publicKey || !secretKey) return;
  const row = sqlite.prepare('SELECT agent_id,provider,model,task_class,status,started_at,duration_ms,specialists_spawned,tool_calls,files_changed,error_code FROM agent_runs WHERE id=?').get(runId) as {
    agent_id: string | null; provider: string; model: string | null; task_class: string; status: AgentRunStatus;
    started_at: string; duration_ms: number | null; specialists_spawned: number; tool_calls: number; files_changed: number; error_code: string | null;
  } | undefined;
  if (!row) return;
  try {
    const exporter = new LangfuseOtelExporter({
      baseUrl: process.env.LANGFUSE_BASE_URL?.trim() || 'https://cloud.langfuse.com',
      publicKey,
      secretKey,
      timeoutMs: 5000
    });
    void exporter.exportSpan({
      name: 'mycomind.agent.run', traceId: runId, spanId: runId + ':agent-run',
      startedAt: row.started_at, endedAt: finishedAt, durationMs: Math.max(0, row.duration_ms || 0),
      status: row.status === 'succeeded' ? 'ok' : 'error',
      attributes: {
        provider: row.provider, ...(row.model ? { model: row.model } : {}), taskClass: row.task_class,
        ...(row.agent_id ? { agentId: row.agent_id } : {}), runId, status: row.status,
        ...(row.error_code ? { errorCode: row.error_code } : {}),
        specialistCount: row.specialists_spawned, toolCalls: row.tool_calls, filesChanged: row.files_changed
      },
      events: []
    }).catch(error => console.warn('[langfuse] Metadata-only trace export failed:', error instanceof Error ? error.message : 'unknown error'));
  } catch (error) {
    console.warn('[langfuse] Trace exporter configuration is invalid:', error instanceof Error ? error.message : 'unknown error');
  }
}
export function listAgentRunMetrics(agentId: string, days = 30, limit = 30) {
  const safeDays = Number.isFinite(days) ? Math.max(1, Math.min(365, Math.floor(days))) : 30;
  const safeLimit = Number.isFinite(limit) ? Math.max(1, Math.min(100, Math.floor(limit))) : 30;
  const since = new Date(Date.now() - safeDays * 86_400_000).toISOString();
  const summary = sqlite.prepare("SELECT COUNT(*) AS totalRuns,SUM(CASE WHEN status='succeeded' THEN 1 ELSE 0 END) AS successfulRuns,SUM(CASE WHEN status='failed' THEN 1 ELSE 0 END) AS failedRuns,SUM(CASE WHEN status='cancelled' THEN 1 ELSE 0 END) AS cancelledRuns,ROUND(AVG(CASE WHEN duration_ms IS NOT NULL THEN duration_ms END)) AS averageDurationMs,SUM(specialists_spawned) AS specialistsSpawned,SUM(tool_calls) AS toolCalls,SUM(files_changed) AS filesChanged FROM agent_runs WHERE agent_id=? AND started_at>=?").get(agentId, since) as Record<string, number | null>;
  const providers = sqlite.prepare("SELECT provider,COUNT(*) AS runs,SUM(CASE WHEN status='succeeded' THEN 1 ELSE 0 END) AS successfulRuns FROM agent_runs WHERE agent_id=? AND started_at>=? GROUP BY provider ORDER BY runs DESC").all(agentId, since);
  const recentRuns = sqlite.prepare('SELECT id,conversation_id,provider,model,task_class,status,started_at,finished_at,duration_ms,max_concurrent_agents,max_specialists,specialists_spawned,tool_calls,files_changed,error_code,error_message FROM agent_runs WHERE agent_id=? ORDER BY started_at DESC LIMIT ?').all(agentId, safeLimit);
  const feedback = sqlite.prepare('SELECT category,COUNT(*) AS count,ROUND(AVG(rating),2) AS averageRating FROM agent_feedback WHERE agent_id=? AND created_at>=? GROUP BY category ORDER BY count DESC').all(agentId, since);
  return { days: safeDays, summary, providers, recentRuns, feedback };
}
export function getAgentPerformanceSummary(days = 30) {
  const safeDays = Number.isFinite(days) ? Math.max(1, Math.min(365, Math.floor(days))) : 30;
  const since = new Date(Date.now() - safeDays * 86_400_000).toISOString();
  return sqlite.prepare("SELECT a.id,a.name,a.role,a.enabled,COUNT(r.id) AS totalRuns,SUM(CASE WHEN r.status='succeeded' THEN 1 ELSE 0 END) AS successfulRuns,SUM(CASE WHEN r.status='failed' THEN 1 ELSE 0 END) AS failedRuns,ROUND(AVG(r.duration_ms)) AS averageDurationMs,SUM(r.specialists_spawned) AS specialistsSpawned,SUM(r.tool_calls) AS toolCalls,(SELECT ROUND(AVG(f.rating),2) FROM agent_feedback f WHERE f.agent_id=a.id AND f.created_at>=?) AS averageOwnerRating FROM agents a LEFT JOIN agent_runs r ON r.agent_id=a.id AND r.started_at>=? GROUP BY a.id ORDER BY totalRuns DESC,a.name COLLATE NOCASE").all(since, since);
}
export function recordAgentFeedback(input: { agentId: string; runId?: string; rating: number; category: string; note?: string }) {
  const existing = input.runId ? sqlite.prepare('SELECT id FROM agent_feedback WHERE agent_id=? AND run_id=? AND category=?').get(input.agentId, input.runId, input.category) as { id: string } | undefined : undefined;
  const id = existing?.id || randomUUID();
  const note = cleanError(input.note || '');
  if (existing) sqlite.prepare('UPDATE agent_feedback SET rating=?,note=?,created_at=? WHERE id=?').run(input.rating, note, new Date().toISOString(), id);
  else sqlite.prepare('INSERT INTO agent_feedback (id,agent_id,run_id,rating,category,note,created_at) VALUES (?,?,?,?,?,?,?)')
    .run(id, input.agentId, input.runId || null, input.rating, input.category, note, new Date().toISOString());
  return sqlite.prepare('SELECT * FROM agent_feedback WHERE id=?').get(id);
}
export function buildAgentImprovementSignals(agentId: string, days = 30) {
  const metrics = listAgentRunMetrics(agentId, days, 10);
  const summary = metrics.summary;
  const total = Number(summary.totalRuns || 0);
  const failures = Number(summary.failedRuns || 0);
  const feedback = metrics.feedback as Array<{ category: string; count: number; averageRating: number }>;
  const signals: Array<{ priority: 'high'|'medium'|'low'; source: string; recommendation: string }> = [];
  if (!total) signals.push({ priority: 'low', source: 'insufficient_data', recommendation: 'Run a few representative tasks before changing this agent profile.' });
  if (total >= 3 && failures / total >= 0.25) signals.push({ priority: 'high', source: 'failure_rate', recommendation: 'Review recent failed runs by provider and error code; fix recurring availability, timeout or tool-permission causes before increasing the agent budget.' });
  for (const item of feedback.filter(item => item.averageRating < 3)) {
    signals.push({ priority: item.averageRating < 2 ? 'high' : 'medium', source: 'owner_feedback:' + item.category, recommendation: 'Review owner feedback in the ' + item.category + ' category and update the agent instructions only after reproducing the issue.' });
  }
  if (total >= 5 && Number(summary.averageDurationMs || 0) > 10 * 60_000) signals.push({ priority: 'medium', source: 'latency', recommendation: 'Inspect long-running tasks and provider handoffs; split independent work only when it reduces total completion time.' });
  if (Number(summary.specialistsSpawned || 0) > 0 && failures > 0) signals.push({ priority: 'medium', source: 'delegation', recommendation: 'Compare specialist-assisted failures with single-agent runs before changing delegation budgets.' });
  return { agentId, days: metrics.days, generatedAt: new Date().toISOString(), signals };
}
