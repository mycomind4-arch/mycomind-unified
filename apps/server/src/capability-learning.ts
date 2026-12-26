import { sqlite } from './db';

sqlite.exec('CREATE TABLE IF NOT EXISTS capability_learnings (id TEXT PRIMARY KEY, project_id TEXT NOT NULL, run_id TEXT NOT NULL UNIQUE, task TEXT NOT NULL, summary TEXT NOT NULL, reusable_assets_json TEXT NOT NULL DEFAULT \'[]\', verification_json TEXT NOT NULL, created_at TEXT NOT NULL); CREATE INDEX IF NOT EXISTS idx_capability_learnings_project ON capability_learnings(project_id, created_at DESC);');

export type CapabilityCheck = { name: string; status: string };
export type VerifiedCapabilityLearning = {
  projectId: string;
  runId: string;
  task: string;
  summary?: string;
  reusableAssets?: string[];
  verificationStatus: string;
  checks: CapabilityCheck[];
};

function safeText(value: string, limit: number) {
  return value
    .replace(/\b(?:sk-[A-Za-z0-9_-]{12,}|ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|xox[baprs]-[A-Za-z0-9-]{12,})\b/g, '[REDACTED]')
    .replace(/\bBearer\s+\S+/gi, 'Bearer [REDACTED]')
    .replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g, '[EMAIL]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, limit);
}

export function recordVerifiedCapabilityLearning(input: VerifiedCapabilityLearning) {
  const checks = input.checks.filter(check => check.name && check.status === 'passed');
  if (input.verificationStatus !== 'verified' || checks.length === 0 || checks.length !== input.checks.length) return false;
  const task = safeText(input.task, 1200);
  if (!task || task.length < 12) return false;
  const summary = safeText(input.summary || 'Task completed and independently verified.', 1800);
  const assets = [...new Set((input.reusableAssets || []).map(value => safeText(value, 180)).filter(Boolean))].slice(0, 20);
  const verification = JSON.stringify(checks.slice(0, 40));
  const id = 'learning-' + input.runId;
  const result = sqlite.prepare('INSERT OR IGNORE INTO capability_learnings (id, project_id, run_id, task, summary, reusable_assets_json, verification_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(id, input.projectId, input.runId, task, summary, JSON.stringify(assets), verification, new Date().toISOString());
  return result.changes > 0;
}

export function searchCapabilityLearnings(query: string, limit = 5, projectId?: string) {
  if (!projectId?.trim()) return [];
  const terms = [...new Set(query.toLowerCase().match(/[a-z0-9]{3,}/g) || [])].slice(0, 16);
  if (!terms.length) return [];
  const rows = sqlite.prepare('SELECT project_id, run_id, task, summary, reusable_assets_json, verification_json, created_at FROM capability_learnings WHERE project_id=? ORDER BY created_at DESC LIMIT 300').all(projectId.trim()) as Array<{
    project_id: string; run_id: string; task: string; summary: string; reusable_assets_json: string; verification_json: string; created_at: string;
  }>;
  return rows.map(row => {
    const haystack = (row.task + ' ' + row.summary + ' ' + row.reusable_assets_json).toLowerCase();
    const score = terms.reduce((total, term) => total + (haystack.includes(term) ? 1 : 0), 0);
    return { ...row, score, reusableAssets: JSON.parse(row.reusable_assets_json) as string[] };
  }).filter(row => row.score > 0).sort((a, b) => b.score - a.score || b.created_at.localeCompare(a.created_at)).slice(0, Math.max(1, Math.min(10, limit)));
}

export function buildCapabilityLearningContext(query: string, projectId?: string, limit = 4) {
  if (!projectId?.trim()) return '';
  const matches = searchCapabilityLearnings(query, limit, projectId);
  if (!matches.length) return '';
  return [
    'VERIFIED CAPABILITY LEARNINGS (past successful tasks; use as leads, not as proof for the current task):',
    ...matches.map((item, index) => (index + 1) + '. Task: ' + item.task + '\n   Outcome: ' + item.summary + '\n   Reusable assets: ' + (item.reusableAssets.length ? item.reusableAssets.join(', ') : 'Inspect the referenced project implementation before reuse.') + '\n   Verification: ' + item.verification_json),
    'Re-check the current repository and rerun relevant tests. A past success does not certify the current change.'
  ].join('\n');
}
