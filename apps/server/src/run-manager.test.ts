import { afterEach, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { sqlite } from './db';
import { getRun, getRunEvents, recoverInterruptedRuns } from './run-manager';

const ids: string[] = [];
afterEach(() => {
  for (const id of ids.splice(0)) {
    sqlite.prepare('DELETE FROM events WHERE run_id=?').run(id);
    sqlite.prepare('DELETE FROM runs WHERE id=?').run(id);
  }
});

describe('interrupted run recovery', () => {
  it('marks non-terminal persisted runs failed and records a terminal event', () => {
    const id = randomUUID();
    ids.push(id);
    sqlite.prepare("INSERT INTO runs (id,project_id,prompt,status,attempt,started_at,mode) VALUES (?,?,?,'building',0,?,'codex')")
      .run(id, 'recovery-test-project', 'Test interrupted recovery', new Date().toISOString());

    expect(recoverInterruptedRuns()).toBeGreaterThanOrEqual(1);
    expect(getRun(id)).toMatchObject({ status: 'failed', ended_at: expect.any(String) });
    expect(getRun(id)?.error).toContain('Backend restarted');
    expect(getRunEvents(id).map(event => event.kind)).toContain('run.finished');
  });
});
