import { afterAll, afterEach, describe, expect, it } from 'vitest';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runAntigravityAdapter } from './antigravity';
import type { AdapterEvent } from './fake';

const tempDir = mkdtempSync(join(tmpdir(), 'mycomind-agy-adapter-test-'));
const logFile = join(tempDir, 'invocations.jsonl');

function writeFakeAgy(name: string, body: string): string {
  const path = join(tempDir, name);
  writeFileSync(path, `#!/usr/bin/env node\n${body}\n`, 'utf8');
  chmodSync(path, 0o755);
  return path;
}

afterEach(() => {
  delete process.env.MYCOMIND_AGY_PATH;
  delete process.env.MYCOMIND_AGY_MODEL;
  delete process.env.MYCOMIND_SELF_WORKSPACE;
});

afterAll(() => {
  rmSync(tempDir, { recursive: true, force: true });
});

describe('Antigravity CLI adapter', () => {
  it('stops when reported specialist assignments exceed the configured budget', async () => {
    const binary = writeFakeAgy('agy-budget', `
const readline = require('node:readline');
const rl = readline.createInterface({ input: process.stdin });
rl.on('line', () => {
  for (const id of ['first', 'first', 'second']) {
    console.log(JSON.stringify({ event: 'step_update', step_update: {
      state: 'ACTIVE', subagent_info: { subagents: [{ conversation_id: id, role: 'Researcher' }] }
    }}));
  }
  setInterval(() => {}, 1000);
});
`);
    process.env.MYCOMIND_AGY_PATH = binary;
    const seen: AdapterEvent[] = [];
    await expect(async () => {
      for await (const event of runAntigravityAdapter('Test delegation', tempDir, null, new AbortController().signal, () => {}, { maxSpecialists: 1 })) seen.push(event);
    }).rejects.toThrow('Specialist assignment budget exceeded (1)');
    expect(seen.filter(event => event.kind === 'agent_activity')).toHaveLength(2);
  }, 20000);

  it('stops when provider-reported concurrent specialists exceed the configured ceiling', async () => {
    const binary = writeFakeAgy('agy-concurrency-budget', `
const readline = require('node:readline');
const rl = readline.createInterface({ input: process.stdin });
rl.on('line', () => {
  console.log(JSON.stringify({ event: 'step_update', step_update: {
    state: 'ACTIVE',
    subagent_info: { subagents: [
      { conversation_id: 'worker-1', role: 'Researcher', state: 'ACTIVE' },
      { conversation_id: 'worker-2', role: 'Reviewer', state: 'ACTIVE' }
    ] }
  }}));
  setInterval(() => {}, 1000);
});
`);
    process.env.MYCOMIND_AGY_PATH = binary;
    await expect(async () => {
      for await (const _event of runAntigravityAdapter('Test concurrent delegation ceiling', tempDir, null, new AbortController().signal, () => {}, { maxSpecialists: 2, maxConcurrentAgents: 1 })) {}
    }).rejects.toThrow('Concurrent specialist budget exceeded (1)');
  }, 20000);

  it('keeps a stable specialist identity when the provider reveals its conversation ID in a later update', async () => {
    const binary = writeFakeAgy('agy-stable-specialist-id', `
const readline = require('node:readline');
const rl = readline.createInterface({ input: process.stdin });
rl.on('line', () => {
  console.log(JSON.stringify({ event: 'step_update', step_update: { state: 'ACTIVE', subagent_info: { subagents: [{ role: 'Researcher', state: 'ACTIVE' }] } } }));
  console.log(JSON.stringify({ event: 'step_update', step_update: { state: 'DONE', subagent_info: { subagents: [{ conversation_id: 'researcher-session-1', role: 'Researcher', state: 'COMPLETED' }] } } }));
  console.log(JSON.stringify({ event: 'result', result: { status: 'SUCCESS', response: 'Research complete.' } }));
});
`);
    process.env.MYCOMIND_AGY_PATH = binary;
    const events: AdapterEvent[] = [];
    for await (const event of runAntigravityAdapter('Test stable specialist identity', tempDir, null, new AbortController().signal, () => {}, { maxSpecialists: 1 })) events.push(event);
    const updates = events.filter(event => event.kind === 'agent_activity');
    expect(updates).toHaveLength(2);
    if (updates[0].kind !== 'agent_activity' || updates[1].kind !== 'agent_activity') throw new Error('Expected specialist activity events.');
    expect(updates[0].payload.agents[0].id).toBe('antigravity-researcher-0');
    expect(updates[1].payload.agents[0].id).toBe(updates[0].payload.agents[0].id);
    expect(updates[0].payload.agents[0].status).toBe('working');
    expect(updates[1].payload.agents[0].status).toBe('completed');
  });

  it('streams tool, file_change (including PascalCase Path), subagent, and final message events and resumes sessions', async () => {
    const fakeAgy = writeFakeAgy('agy-ok', `
const fs = require('node:fs');
const readline = require('node:readline');
fs.appendFileSync(${JSON.stringify(logFile)}, JSON.stringify({ argv: process.argv.slice(2) }) + '\\n');
const rl = readline.createInterface({ input: process.stdin });
rl.on('line', () => {
  console.log(JSON.stringify({ event: 'init', conversation_id: 'agy-conv-42' }));
  console.log(JSON.stringify({
    event: 'step_update',
    step_update: {
      step_type: 'tool',
      tool_name: 'run_command',
      state: 'DONE',
      tool_info: { parameters: { CommandLine: 'git status' }, output: 'clean', exit_code: 0 }
    }
  }));
  console.log(JSON.stringify({
    event: 'step_update',
    step_update: {
      step_type: 'tool',
      tool_name: 'edit_file',
      state: 'DONE',
      tool_info: { parameters: { Path: '/tmp/example.ts' } }
    }
  }));
  console.log(JSON.stringify({
    event: 'step_update',
    step_update: {
      state: 'ACTIVE',
      subagent_info: { subagents: [{ conversation_id: 'sub-1', role: 'Researcher' }] }
    }
  }));
  console.log(JSON.stringify({
    event: 'result',
    result: { conversation_id: 'agy-conv-42', status: 'SUCCESS', response: 'Done from Antigravity.' }
  }));
});
`);
    process.env.MYCOMIND_AGY_PATH = fakeAgy;
    process.env.MYCOMIND_SELF_WORKSPACE = tempDir;

    const seenIds: string[] = [];
    const events: AdapterEvent[] = [];
    for await (const event of runAntigravityAdapter('Hello', tempDir, 'prev-agy-conv', new AbortController().signal, id => seenIds.push(id), { maxConcurrentAgents: 2, taskHandoffId: 'handoff-test' }, 'self')) {
      events.push(event);
    }

    expect(seenIds).toContain('agy-conv-42');
    expect(events).toEqual(expect.arrayContaining([
      { kind: 'command', payload: { command: 'git status', status: 'completed', output: 'clean', exitCode: 0 } },
      { kind: 'file_change', payload: { changes: [{ path: '/tmp/example.ts', kind: 'update' }] } },
      { kind: 'agent_activity', payload: { action: 'subagent_update', agents: [{ id: 'sub-1', name: 'Researcher', role: 'Researcher', status: 'working' }] } },
      { kind: 'message', payload: { text: 'Done from Antigravity.' } }
    ]));

    const invocation = JSON.parse(readFileSync(logFile, 'utf8').trim()) as { argv: string[] };
    expect(invocation.argv).toContain('--conversation');
    expect(invocation.argv).toContain('prev-agy-conv');
    expect(invocation.argv).toContain('--sandbox');
    expect(invocation.argv).toContain('--add-dir');
    expect(invocation.argv).toContain(tempDir);
    const settingsIndex = invocation.argv.indexOf('--settings');
    expect(settingsIndex).toBeGreaterThan(-1);
    const sessionSettings = JSON.parse(invocation.argv[settingsIndex + 1]);
    expect(sessionSettings.permissions.allow).toContain('mcp(mycomind-self/mycomind_filesystem_list_roots)');
    expect(sessionSettings.permissions.allow).toContain('mcp(mycomind-self/mycomind_browser_navigate)');
    expect(sessionSettings.permissions.allow).toContain('mcp(mycomind-self/mycomind_desktop_input)');
    expect(sessionSettings.permissions.allow).toContain('mcp(mycomind-self/mycomind_web_search)');
    expect(sessionSettings.permissions.allow).toContain('mcp(mycomind-self/mycomind_research_run)');
    expect(sessionSettings.permissions.allow).toContain('mcp(mycomind-self/mycomind_research_resume)');
    expect(sessionSettings.permissions.allow).toContain('mcp(mycomind-self/mycomind_research_get_job)');
    expect(sessionSettings.permissions.allow).toContain('mcp(mycomind-self/mycomind_research_check_claim)');
    expect(sessionSettings.permissions.allow).toContain('mcp(mycomind-self/mycomind_research_save_report)');
    expect(sessionSettings.permissions.allow).toContain('mcp(mycomind-self/mycomind_research_search_reports)');
    expect(sessionSettings.permissions.allow).toContain('mcp(mycomind-self/mycomind_research_get_report)');
    expect(sessionSettings.permissions.allow).toContain('mcp(mycomind-self/mycomind_workspace_request_check)');
    expect(sessionSettings.permissions.allow).toContain('mcp(mycomind-self/mycomind_library_search)');
    expect(sessionSettings.permissions.allow).toContain('mcp(mycomind-self/mycomind_library_list)');
    expect(sessionSettings.permissions.allow).toContain('mcp(mycomind-self/mycomind_library_inspect)');
    expect(sessionSettings.permissions.allow).toContain('mcp(mycomind-self/mycomind_library_read_file)');
    expect(sessionSettings.permissions.allow).toContain('mcp(mycomind-self/mycomind_library_stage)');
    expect(sessionSettings.permissions.allow).toContain('mcp(mycomind-self/mycomind_mycomind-library_e524c6df92f814a32fe4)');
    expect(sessionSettings.permissions.allow).toContain('mcp(mycomind-self/mycomind_mycomind-library_42e8f26a9cb7f8000432)');
    expect(sessionSettings.permissions.allow).toContain('mcp(mycomind-self/mycomind_mycomind-library_e2f87250f225854d79c8)');
    expect(sessionSettings.permissions.allow).toContain('mcp(mycomind-self/mycomind_mycomind-library_c8e3f47cce70460cf233)');
    expect(sessionSettings.permissions.allow).toContain('mcp(mycomind-self/mycomind_mycomind-library_1940a738c4b5b9c196d0)');
    expect(sessionSettings.permissions.allow).not.toContain('mcp(mycomind-self/github)');
  });

  it('maps MycoMind model IDs to a supported Antigravity model during automatic provider failover', async () => {
    const fakeAgy = writeFakeAgy('agy-model-fallback', `
const fs = require('node:fs');
const readline = require('node:readline');
fs.appendFileSync(${JSON.stringify(logFile)}, JSON.stringify({ argv: process.argv.slice(2) }) + '\\n');
const rl = readline.createInterface({ input: process.stdin });
rl.on('line', () => console.log(JSON.stringify({ event: 'result', result: { status: 'SUCCESS', response: 'Fallback model accepted.' } })));
`);
    process.env.MYCOMIND_AGY_PATH = fakeAgy;
    for await (const _event of runAntigravityAdapter('Test model mapping', tempDir, null, new AbortController().signal, () => {}, { model: 'gpt-6-luna' })) {}
    const lines = readFileSync(logFile, 'utf8').trim().split('\n');
    const invocation = JSON.parse(lines[lines.length - 1]) as { argv: string[] };
    const modelIndex = invocation.argv.indexOf('--model');
    expect(modelIndex).toBeGreaterThan(-1);
    expect(invocation.argv[modelIndex + 1]).toBe('Gemini Helium (High)');
    expect(invocation.argv).not.toContain('gpt-6-luna');
  });

  it('allows approved self-workspace MCP tools in conversation sessions without adding the source directory directly', async () => {
    const fakeAgy = writeFakeAgy('agy-conversation', [
      "const fs = require('node:fs');",
      "const readline = require('node:readline');",
      "fs.appendFileSync(" + JSON.stringify(logFile) + ", JSON.stringify({ argv: process.argv.slice(2) }) + '\\n');",
      "const rl = readline.createInterface({ input: process.stdin });",
      "rl.on('line', () => console.log(JSON.stringify({ event: 'result', result: { status: 'SUCCESS', response: 'Conversation MCP permissions loaded.' } })));"
    ].join('\n'));
    process.env.MYCOMIND_AGY_PATH = fakeAgy;
    process.env.MYCOMIND_SELF_WORKSPACE = tempDir;

    for await (const _event of runAntigravityAdapter('Check scoped MCP access', tempDir, null, new AbortController().signal, () => {}, {}, 'conversation:12345678-1234-1234-1234-123456789abc')) {}

    const lines = readFileSync(logFile, 'utf8').trim().split('\n');
    const invocation = JSON.parse(lines[lines.length - 1]) as { argv: string[] };
    expect(invocation.argv).toContain('--settings');
    const settingsIndex = invocation.argv.indexOf('--settings');
    const sessionSettings = JSON.parse(invocation.argv[settingsIndex + 1]);
    expect(sessionSettings.permissions.allow).toContain('mcp(mycomind-self/mycomind_filesystem_write_file)');
    expect(sessionSettings.permissions.allow).toContain('mcp(mycomind-self/mycomind_browser_navigate)');
    expect(invocation.argv).not.toContain('--add-dir');
  });

  it('passes the active managed project ID to the self MCP gateway for project-scoped tools', async () => {
    const fakeAgy = writeFakeAgy('agy-project-context', `
const fs = require('node:fs');
const readline = require('node:readline');
fs.appendFileSync(${JSON.stringify(logFile)}, JSON.stringify({ projectId: process.env.MYCOMIND_ACTIVE_PROJECT_ID || null, conversationId: process.env.MYCOMIND_ACTIVE_CONVERSATION_ID || null }) + '\\n');
const rl = readline.createInterface({ input: process.stdin });
rl.on('line', () => console.log(JSON.stringify({ event: 'result', result: { status: 'SUCCESS', response: 'Scoped project context passed.' } })));
`);
    process.env.MYCOMIND_AGY_PATH = fakeAgy;
    process.env.MYCOMIND_SELF_WORKSPACE = tempDir;
    const events: AdapterEvent[] = [];
    for await (const event of runAntigravityAdapter('Use project-scoped library tools', tempDir, null, new AbortController().signal, () => {}, {}, '12345678-1234-1234-1234-123456789abc')) events.push(event);
    const lines = readFileSync(logFile, 'utf8').trim().split('\n');
    const invocation = JSON.parse(lines[lines.length - 1]) as { projectId: string | null; conversationId: string | null };
    expect(invocation.projectId).toBe('12345678-1234-1234-1234-123456789abc');
    expect(invocation.conversationId).toBeNull();
    expect(events).toContainEqual({ kind: 'message', payload: { text: 'Scoped project context passed.' } });
  });

  it('passes the selected isolated account environment to the Antigravity CLI', async () => {
    const body = [
      "const fs = require('node:fs');",
      "const readline = require('node:readline');",
      "fs.appendFileSync(" + JSON.stringify(logFile) + ", JSON.stringify({ home: process.env.HOME, userProfile: process.env.USERPROFILE, appData: process.env.JETSKI_APP_DATA_DIR }) + '\\n');",
      "const rl = readline.createInterface({ input: process.stdin });",
      "rl.on('line', () => console.log(JSON.stringify({ event: 'result', result: { status: 'SUCCESS', response: 'Isolated profile used.' } })));"
    ].join('\n');
    const fakeAgy = writeFakeAgy('agy-isolated-profile', body);
    process.env.MYCOMIND_AGY_PATH = fakeAgy;

    for await (const _event of runAntigravityAdapter(
      'Check profile isolation', tempDir, null, new AbortController().signal, () => {}, {},
      'conversation:12345678-1234-1234-1234-123456789abc',
      { HOME: '/tmp/mycomind-profile-home', USERPROFILE: '/tmp/mycomind-profile-home', JETSKI_APP_DATA_DIR: '/tmp/mycomind-profile-data' }
    )) {}

    const lines = readFileSync(logFile, 'utf8').trim().split('\n');
    const invocation = JSON.parse(lines[lines.length - 1]) as { home: string; userProfile: string; appData: string };
    expect(invocation).toEqual({
      home: '/tmp/mycomind-profile-home',
      userProfile: '/tmp/mycomind-profile-home',
      appData: '/tmp/mycomind-profile-data'
    });
  });

  it('surfaces stderr and stream error details on early exit without EPIPE crash', async () => {
    const fakeAgy = writeFakeAgy('agy-quota', `
process.stderr.write('API error: 429 - RESOURCE_EXHAUSTED\\n');
process.exit(1);
`);
    process.env.MYCOMIND_AGY_PATH = fakeAgy;

    const run = async () => {
      for await (const _event of runAntigravityAdapter('Hi', tempDir, null, new AbortController().signal, () => {})) {}
    };

    await expect(run()).rejects.toThrow(/RESOURCE_EXHAUSTED/);
  });
});
