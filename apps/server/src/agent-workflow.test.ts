import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SqliteSaver } from '@langchain/langgraph-checkpoint-sqlite';
import { buildAgentWorkflowGraph, runAgentWorkflow } from './agent-workflow';

function createCheckpointer() {
  const directory = mkdtempSync(join(tmpdir(), 'mycomind-langgraph-'));
  const path = join(directory, 'checkpoints.sqlite');
  const saver = SqliteSaver.fromConnString(path);
  return {
    saver,
    reopen: () => SqliteSaver.fromConnString(path),
    cleanup: () => {
      try { saver.db.close(); } catch { /* already closed */ }
      rmSync(directory, { recursive: true, force: true });
    }
  };
}

const input = {
  runId: 'workflow-test-run',
  conversationId: 'conversation-test',
  projectId: 'project-test',
  taskClass: 'implementation',
  prompt: 'Build and verify a small feature.'
};

describe('LangGraph-backed agent workflow', () => {
  it('runs prepare, execute and verify, then persists its final state in SQLite', async () => {
    const store = createCheckpointer();
    try {
      const result = await runAgentWorkflow(input, {
        prepare: async () => 'coordinated task prompt',
        execute: async prompt => {
          expect(prompt).toBe('coordinated task prompt');
          return 'Feature completed and verified.';
        }
      }, store.saver);

      expect(result).toEqual({
        answer: 'Feature completed and verified.',
        executionPasses: 1,
        status: 'responded',
        verification: { status: 'unverified', summary: 'No independent task verifier was configured for this run. A non-empty response is not proof of task completion.', evidence: [] }
      });

      store.saver.db.close();
      const reopened = store.reopen();
      try {
        const graph = buildAgentWorkflowGraph({
          prepare: async () => '',
          execute: async () => ''
        }, reopened);
        const snapshot = await graph.getState({
          configurable: { thread_id: input.runId }
        });
        expect(snapshot.values.status).toBe('responded');
        expect(snapshot.values.verificationStatus).toBe('unverified');
        expect(snapshot.values.answer).toBe('Feature completed and verified.');
        expect(snapshot.values.executionPasses).toBe(1);
      } finally {
        reopened.db.close();
      }
    } finally {
      store.cleanup();
    }
  });

  it('routes an empty response through one recovery pass before completing', async () => {
    const store = createCheckpointer();
    try {
      const prompts: string[] = [];
      const result = await runAgentWorkflow({ ...input, runId: 'workflow-recovery-run' }, {
        prepare: async () => 'initial prompt',
        execute: async prompt => {
          prompts.push(prompt);
          return prompts.length === 1 ? '' : 'Recovered response.';
        }
      }, store.saver);

      expect(result.answer).toBe('Recovered response.');
      expect(result.executionPasses).toBe(2);
      expect(prompts[1]).toContain('RECOVERY INSTRUCTION');
    } finally {
      store.cleanup();
    }
  });

  it('fails cleanly when both execution passes return no answer', async () => {
    const store = createCheckpointer();
    try {
      await expect(runAgentWorkflow({ ...input, runId: 'workflow-failure-run' }, {
        prepare: async () => 'initial prompt',
        execute: async () => ''
      }, store.saver)).rejects.toThrow('after one recovery attempt');
    } finally {
      store.cleanup();
    }
  });

  it('records independent verification separately from response delivery', async () => {
    const store = createCheckpointer();
    try {
      const result = await runAgentWorkflow({ ...input, runId: 'workflow-verified-run' }, {
        prepare: async () => 'task prompt',
        execute: async () => 'Implementation report.',
        verify: async answer => ({
          status: 'verified',
          summary: 'Typecheck and focused acceptance checks passed.',
          evidence: [{ kind: 'test', description: 'Focused acceptance suite passed', reference: 'test-run-123' }]
        })
      }, store.saver);
      expect(result.status).toBe('responded');
      expect(result.verification.status).toBe('verified');
      expect(result.verification.summary).toContain('acceptance checks passed');
    expect(result.verification.evidence).toEqual([{ kind: 'test', description: 'Focused acceptance suite passed', reference: 'test-run-123' }]);
    } finally {
      store.cleanup();
    }
  });

  it('does not mistake a failed verifier for a successful task', async () => {
    const store = createCheckpointer();
    try {
      const result = await runAgentWorkflow({ ...input, runId: 'workflow-verifier-failed-run' }, {
        prepare: async () => 'task prompt',
        execute: async () => 'I completed the task.',
        verify: async () => ({ status: 'failed', summary: 'Required build check failed.' })
      }, store.saver);
      expect(result.status).toBe('responded');
      expect(result.verification.status).toBe('failed');
    } finally {
      store.cleanup();
    }
  });

  it('keeps the workflow scoped to the run thread and namespace', async () => {
    const store = createCheckpointer();
    try {
      const graph = buildAgentWorkflowGraph({
        prepare: async () => 'scoped prompt',
        execute: async () => 'Scoped result.'
      }, store.saver);
      await graph.invoke({
        ...input,
        coordinatedPrompt: '',
        answer: '',
        executionPasses: 0,
        status: 'queued',
        verificationStatus: 'unverified',
        verificationSummary: '',
        error: null
      }, {
        configurable: { thread_id: 'isolated-run' },
        durability: 'sync'
      });
      const otherThread = await graph.getState({
        configurable: { thread_id: 'different-run' }
      });
      expect(otherThread.values).toEqual({});
    } finally {
      store.cleanup();
    }
  });

  it('emits privacy-minimized OpenTelemetry spans for workflow stages', async () => {
    const store = createCheckpointer();
    try {
      const spans: Array<{ name: string; attributes: Record<string, string | number | boolean> }> = [];
      const result = await runAgentWorkflow({ ...input, runId: 'workflow-otel-run' }, {
        prepare: async () => 'instrumented prompt',
        execute: async () => 'Instrumented response.',
        verify: async () => ({ status: 'verified', summary: 'Workflow stage instrumentation test passed.' }),
        telemetry: {
          trace: async <T>(name: string, attributes: Record<string, string | number | boolean>, operation: () => Promise<T>) => {
            spans.push({ name, attributes });
            return operation();
          }
        }
      }, store.saver);

      expect(result.verification.status).toBe('verified');
      expect(spans.map(span => span.name)).toEqual([
        'mycomind.agent.workflow',
        'mycomind.agent.prepare',
        'mycomind.agent.execute',
        'mycomind.agent.verify'
      ]);
      expect(spans.every(span => Object.keys(span.attributes).every(key => !/prompt|conversation|project|user/i.test(key)))).toBe(true);
      expect(spans.every(span => span.attributes['mycomind.task_class'] === 'implementation')).toBe(true);
    } finally {
      store.cleanup();
    }
  });
});
