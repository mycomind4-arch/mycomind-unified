import { randomUUID } from 'node:crypto';
import { sqlite } from './db';

export type ResearchScope = { kind: 'global' | 'project' | 'conversation'; id: string };
export type ResearchSource = { id: string; url: string; title: string; retrievedAt: string; excerpt?: string; locator?: string };
export type ResearchClaim = { id: string; text: string; sourceIds: string[]; status: 'supported' | 'contradicted' | 'unresolved' };
export type ResearchJob = { id:string; scope:ResearchScope; question:string; subQuestions:string[]; status:'running'|'complete'|'partial'|'failed'; workstreams:Array<Record<string,unknown>>; sources:Array<Record<string,unknown>>; createdAt:string; updatedAt:string };
export type ResearchReport = {
  id: string; scope: ResearchScope; title: string; question: string;
  summary: string; sources: ResearchSource[]; claims: ResearchClaim[];
  openQuestions: string[]; createdAt: string; updatedAt: string;
};

sqlite.exec(`
CREATE TABLE IF NOT EXISTS research_reports (
 id TEXT PRIMARY KEY, scope_kind TEXT NOT NULL, scope_id TEXT NOT NULL,
 title TEXT NOT NULL, question TEXT NOT NULL, summary TEXT NOT NULL,
 payload_json TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_research_scope ON research_reports(scope_kind,scope_id,updated_at);
CREATE TABLE IF NOT EXISTS research_jobs (id TEXT PRIMARY KEY, scope_kind TEXT NOT NULL, scope_id TEXT NOT NULL, status TEXT NOT NULL, payload_json TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_research_jobs_scope ON research_jobs(scope_kind,scope_id,updated_at);
`);

function checkScope(scope: ResearchScope) {
  if (!scope || !['global','project','conversation'].includes(scope.kind) || !scope.id?.trim())
    throw new Error('A research scope is required.');
}

export function createResearchJob(scope: ResearchScope, question: string, subQuestions: string[]): ResearchJob {
  checkScope(scope);
  if (question.trim().length < 5 || question.length > 2000 || !subQuestions.length || subQuestions.length > 8 || subQuestions.some(q=>q.trim().length < 3 || q.length > 500))
    throw new Error('Invalid research job plan.');
  const now=new Date().toISOString();
  const job:ResearchJob={id:randomUUID(),scope:{...scope},question:question.trim(),subQuestions:subQuestions.map(q=>q.trim()),status:'running',workstreams:[],sources:[],createdAt:now,updatedAt:now};
  sqlite.prepare('INSERT INTO research_jobs VALUES (?,?,?,?,?,?,?)').run(job.id,scope.kind,scope.id,job.status,JSON.stringify(job),now,now);
  return job;
}
export function getResearchJob(scope:ResearchScope,id:string):ResearchJob|null {
  checkScope(scope);
  const row=sqlite.prepare('SELECT payload_json FROM research_jobs WHERE id=? AND scope_kind=? AND scope_id=?').get(id,scope.kind,scope.id) as {payload_json:string}|undefined;
  return row?JSON.parse(row.payload_json) as ResearchJob:null;
}
export function updateResearchJob(scope:ResearchScope,id:string,patch:Partial<Pick<ResearchJob,'status'|'workstreams'|'sources'>>):ResearchJob {
  const current=getResearchJob(scope,id);
  if(!current) throw new Error('Research job not found in the current scope.');
  const updated:ResearchJob={...current,...patch,updatedAt:new Date().toISOString()};
  sqlite.prepare('UPDATE research_jobs SET status=?,payload_json=?,updated_at=? WHERE id=? AND scope_kind=? AND scope_id=?').run(updated.status,JSON.stringify(updated),updated.updatedAt,id,scope.kind,scope.id);
  return updated;
}
export function saveResearchReport(scope: ResearchScope, input: Omit<ResearchReport,'id'|'scope'|'createdAt'|'updatedAt'>): ResearchReport {
  checkScope(scope);
  if (!input.title?.trim() || !input.question?.trim()) throw new Error('Title and question are required.');
  if (input.title.length > 240 || input.question.length > 2000 || input.summary.length > 12000 ||
      input.sources.length > 100 || input.claims.length > 200 || input.openQuestions.length > 50)
    throw new Error('Research report exceeds a supported size limit.');
  const ids = new Set(input.sources.map(s=>s.id));
  const validSources = input.sources.every(source => {
    try {
      const url = new URL(source.url);
      return Boolean(source.id?.trim() && source.title?.trim() && source.title.length <= 500 &&
        ['http:','https:'].includes(url.protocol) && !url.username && !url.password &&
        Number.isFinite(Date.parse(source.retrievedAt)) && (source.excerpt?.length || 0) <= 4000 &&
        (source.locator?.length || 0) <= 500);
    } catch { return false; }
  });
  const claimIds = new Set(input.claims.map(claim=>claim.id));
  const validClaims = claimIds.size === input.claims.length && input.claims.every(claim =>
    Boolean(claim.id?.trim() && claim.text?.trim() && claim.text.length <= 2000 &&
      ['supported','contradicted','unresolved'].includes(claim.status) &&
      claim.sourceIds.length <= 30 && new Set(claim.sourceIds).size === claim.sourceIds.length &&
      claim.sourceIds.every(id=>ids.has(id))));
  if (ids.size !== input.sources.length || !validSources || !validClaims ||
      input.openQuestions.some(question=>question.length > 1000))
    throw new Error('Invalid research sources, claims or source references.');
  const now = new Date().toISOString();
  const report: ResearchReport = {...input, id:randomUUID(), scope:{...scope}, createdAt:now, updatedAt:now};
  sqlite.prepare('INSERT INTO research_reports VALUES (?,?,?,?,?,?,?,?,?)').run(
    report.id,scope.kind,scope.id,report.title,report.question,report.summary,JSON.stringify(report),now,now);
  return report;
}
export function getResearchReport(scope: ResearchScope, id: string): ResearchReport | null {
  checkScope(scope);
  const row = sqlite.prepare('SELECT payload_json FROM research_reports WHERE id=? AND scope_kind=? AND scope_id=?').get(id,scope.kind,scope.id) as {payload_json:string}|undefined;
  return row ? JSON.parse(row.payload_json) as ResearchReport : null;
}
export function listResearchReports(scope: ResearchScope, query = '', limit = 20): ResearchReport[] {
  checkScope(scope);
  const term = query.trim().slice(0,300);
  const rows = sqlite.prepare('SELECT payload_json FROM research_reports WHERE scope_kind=? AND scope_id=? AND (?=\'\' OR instr(lower(title || \' \' || question || \' \' || summary),lower(?))>0) ORDER BY updated_at DESC LIMIT ?')
    .all(scope.kind,scope.id,term,term,Math.max(1,Math.min(100,Math.floor(limit)||20))) as {payload_json:string}[];
  return rows.map(r=>JSON.parse(r.payload_json) as ResearchReport);
}
