import { END, START, StateGraph, StateSchema } from '@langchain/langgraph';
import { SqliteSaver } from '@langchain/langgraph-checkpoint-sqlite';
import { z } from 'zod/v4';
import { dbPath } from './db';

const RECOVERY_INSTRUCTION = [
  'RECOVERY INSTRUCTION — The previous pass ended without a user-facing response.',
  'Inspect the current workspace and conversation state first.',
  'Determine whether any requested work was actually completed; do not repeat or overwrite completed work.',
  'If the task remains incomplete, continue it safely and verify the result.',
  'Then return a concise, useful final response. If blocked, state the exact blocker and what remains.'
].join(' ');

const WorkflowState = new StateSchema({
  runId: z.string(),
  conversationId: z.string(),
  projectId: z.string(),
  taskClass: z.string(),
  prompt: z.string(),
  coordinatedPrompt: z.string().default(''),
  answer: z.string().default(''),
  executionPasses: z.number().default(0),
  status: z.enum(['queued', 'preparing', 'executing', 'recovering', 'responded', 'failed']).default('queued'),
  verificationStatus: z.enum(['verified', 'unverified', 'not_applicable', 'failed']).default('unverified'),
  verificationSummary: z.string().default(''),
  verificationEvidence: z.array(z.object({
    kind: z.string(),
    description: z.string(),
    reference: z.string().optional()
  })).default([]),
  error: z.string().nullable().default(null)
});

export type AgentWorkflowInput = {
  runId: string;
  conversationId: string;
  projectId: string;
  taskClass: string;
  prompt: string;
};

export type AgentVerification = {
  status: 'verified' | 'unverified' | 'not_applicable' | 'failed';
  summary: string;
  evidence?: Array<{ kind: string; description: string; reference?: string }> ;
};

export type AgentWorkflowTelemetry = {
  trace<T>(name: string, attributes: Record<string, string | number | boolean>, operation: () => Promise<T>): Promise<T>;
};

export type AgentWorkflowHandlers = {
  prepare: () => Promise<string>;
  execute: (prompt: string, pass: number) => Promise<string>;
  /** Independent task verifier. Omission is explicitly unverified, never a pass. */
  verify?: (answer: string) => Promise<AgentVerification>;
  onStage?: (stage: string, details?: Record<string, unknown>) => void;
  /** Optional test/host override; production defaults to the OpenTelemetry API bridge. */
  telemetry?: AgentWorkflowTelemetry;
};

export type AgentWorkflowResult = {
  answer: string;
  executionPasses: number;
  status: 'responded';
  verification: AgentVerification;
};

let sqliteCheckpointer: SqliteSaver | undefined;

/** One shared SQLite checkpointer; it stores execution state, not long-term agent memory. */
export function getAgentWorkflowCheckpointer(): SqliteSaver {
  sqliteCheckpointer ??= SqliteSaver.fromConnString(dbPath);
  return sqliteCheckpointer;
}

/**
 * Build a small, reusable graph around MyCoMind's existing execution engine.
 * Provider routing, MCP tools, specialist delegation, permissions and approvals
 * remain owned by MyCoMind; the graph coordinates their lifecycle.
 */
export function buildAgentWorkflowGraph(handlers: AgentWorkflowHandlers, checkpointer: SqliteSaver = getAgentWorkflowCheckpointer()) {
  const graph = new StateGraph(WorkflowState)
    .addNode('prepare', async () => {
      handlers.onStage?.('prepare');
      const coordinatedPrompt = await handlers.prepare();
      return { coordinatedPrompt, status: 'executing' as const };
    })
    .addNode('execute', async state => {
      handlers.onStage?.('execute', { pass: state.executionPasses + 1 });
      const answer = await handlers.execute(state.coordinatedPrompt, state.executionPasses + 1);
      return { answer: answer.trim(), executionPasses: state.executionPasses + 1 };
    })
    .addNode('check_response', async state => {
      const hasResponse = Boolean(state.answer.trim());
      handlers.onStage?.(hasResponse ? 'verification_required' : state.executionPasses < 2 ? 'recovery_required' : 'failed', {
        pass: state.executionPasses
      });
      return hasResponse
        ? {}
        : state.executionPasses < 2
          ? { status: 'recovering' as const }
          : { status: 'failed' as const, error: 'The agent completed without a final response after one recovery attempt.' };
    })
    .addNode('verify', async state => {
      let verification: AgentVerification;
      try {
        verification = handlers.verify
          ? await handlers.verify(state.answer.trim())
          : { status: 'unverified', summary: 'No independent task verifier was configured for this run. A non-empty response is not proof of task completion.' };
      } catch (error) {
        verification = { status: 'failed', summary: error instanceof Error ? error.message : 'Independent verification failed.' };
      }
      handlers.onStage?.('verification_finished', {
        status: verification.status,
        summary: verification.summary.slice(0, 500),
        evidenceCount: verification.evidence?.length || 0
      });
      return {
        status: 'responded' as const,
        verificationStatus: verification.status,
        verificationSummary: verification.summary.slice(0, 2000),
        verificationEvidence: verification.evidence || [],
        error: null
      };
    })
    .addNode('recover', async state => {
      handlers.onStage?.('recover', { pass: state.executionPasses });
      return {
        coordinatedPrompt: state.coordinatedPrompt + '\n\n' + RECOVERY_INSTRUCTION,
        status: 'executing' as const
      };
    })
    .addEdge(START, 'prepare')
    .addEdge('prepare', 'execute')
    .addEdge('execute', 'check_response')
    .addConditionalEdges('check_response', state => {
      if (state.status === 'failed') return END;
      if (state.answer.trim()) return 'verify';
      return 'recover';
    })
    .addEdge('verify', END)
    .addEdge('recover', 'execute');

  return graph.compile({ checkpointer });
}

async function resolveWorkflowTelemetry(handlers: AgentWorkflowHandlers): Promise<AgentWorkflowTelemetry> {
  if (handlers.telemetry) return handlers.telemetry;
  try {
    // Keep the optional control-plane dependency lazy; no exporter is required for normal operation.
    const telemetryModulePath: string = '../../../packages/studio-control-plane/src/telemetry.js';
    const telemetryModule = await import(telemetryModulePath) as {
      createOpenTelemetry(options?: { tracerName?: string }): Promise<AgentWorkflowTelemetry>;
    };
    return await telemetryModule.createOpenTelemetry({ tracerName: 'mycomind-agent-workflow' });
  } catch {
    return { trace: async (_name, _attributes, operation) => operation() };
  }
}

export async function runAgentWorkflow(input: AgentWorkflowInput, handlers: AgentWorkflowHandlers, checkpointer: SqliteSaver = getAgentWorkflowCheckpointer()): Promise<AgentWorkflowResult> {
  const telemetry = await resolveWorkflowTelemetry(handlers);
  const instrumentedHandlers: AgentWorkflowHandlers = {
    ...handlers,
    prepare: () => telemetry.trace('mycomind.agent.prepare', { 'mycomind.task_class': input.taskClass }, () => handlers.prepare()),
    execute: (prompt, pass) => telemetry.trace('mycomind.agent.execute', {
      'mycomind.task_class': input.taskClass,
      'mycomind.execution_pass': pass
    }, () => handlers.execute(prompt, pass)),
    ...(handlers.verify ? {
      verify: (answer: string) => telemetry.trace('mycomind.agent.verify', {
        'mycomind.task_class': input.taskClass
      }, () => handlers.verify!(answer))
    } : {})
  };
  const graph = buildAgentWorkflowGraph(instrumentedHandlers, checkpointer);
  const state = await telemetry.trace('mycomind.agent.workflow', {
    'mycomind.task_class': input.taskClass
  }, () => graph.invoke({
    ...input,
    coordinatedPrompt: '',
    answer: '',
    executionPasses: 0,
    status: 'queued',
    verificationStatus: 'unverified',
    verificationSummary: '',
    verificationEvidence: [],
    error: null
  }, {
    configurable: { thread_id: input.runId },
    durability: 'sync'
  }));

  if (state.status !== 'responded' || !state.answer.trim()) {
    throw new Error(state.error || 'The agent workflow did not produce a final response.');
  }
  return {
    answer: state.answer.trim(),
    executionPasses: state.executionPasses,
    status: 'responded',
    verification: {
      status: state.verificationStatus,
      summary: state.verificationSummary,
      evidence: state.verificationEvidence
    }
  };
}
