import { describe, it, expect } from 'vitest';
import { createResearchJob, getResearchJob, updateResearchJob, saveResearchReport, getResearchReport, listResearchReports } from './research-library';

describe('research library', () => {
  const scope = { kind: 'project' as const, id: 'research-test' };
  const input = {
    title: 'Example research', question: 'What is known?', summary: 'A provisional finding.',
    sources: [{ id: 's1', url: 'https://example.org/', title: 'Example', retrievedAt: '2026-12-24T00:00:00Z' }],
    claims: [{ id: 'c1', text: 'A claim', sourceIds: ['s1'], status: 'unresolved' as const }],
    openQuestions: ['What remains unknown?']
  };
  it('persists and retrieves reports within the requested scope', () => {
    const report = saveResearchReport(scope, input);
    expect(getResearchReport(scope, report.id)).toEqual(report);
    expect(getResearchReport({ kind: 'project', id: 'other' }, report.id)).toBeNull();
    expect(listResearchReports(scope, 'Example').some(r => r.id === report.id)).toBe(true);
    expect(listResearchReports({ kind: 'project', id: 'other' }, 'Example')).toEqual([]);
  });
  it('rejects dangling citations and duplicate source IDs', () => {
    expect(() => saveResearchReport(scope, {...input, claims: [{...input.claims[0], sourceIds: ['missing']}]})).toThrow();
    expect(() => saveResearchReport(scope, {...input, sources: [...input.sources, ...input.sources]})).toThrow();
  });
  it('rejects unsafe source URLs and duplicate claim identifiers', () => {
    expect(() => saveResearchReport(scope, {...input, sources: [{...input.sources[0], url: 'javascript:alert(1)'}]})).toThrow();
    expect(() => saveResearchReport(scope, {...input, claims: [input.claims[0], input.claims[0]]})).toThrow();
  });
  it('persists resumable research jobs and isolates them by scope', () => {
    const job=createResearchJob(scope,'Investigate the example topic',['Primary evidence','Independent analysis']);
    expect(getResearchJob(scope,job.id)).toEqual(job);
    expect(getResearchJob({kind:'project',id:'other'},job.id)).toBeNull();
    const updated=updateResearchJob(scope,job.id,{workstreams:[{id:'workstream-1',results:[{url:'https://example.org'}]}]});
    expect(updated.workstreams).toHaveLength(1);
    expect(getResearchJob(scope,job.id)?.workstreams).toEqual(updated.workstreams);
  });
  it('rejects invalid research job plans', () => {
    expect(()=>createResearchJob(scope,'tiny',[])).toThrow();
    expect(()=>createResearchJob(scope,'Valid research question',Array.from({length:9},(_,i)=>'Question '+i))).toThrow();
  });
  it('requires an explicit scope', () => {
    expect(() => listResearchReports({kind:'project', id:''})).toThrow();
  });
});
