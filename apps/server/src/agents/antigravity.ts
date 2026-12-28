import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, join } from 'node:path';
import { createInterface } from 'node:readline';
import type { AdapterEvent } from './fake';
import { registerAgentSpawn } from './agent-runtime';

export function findAntigravityBinary(): string | null {
  const configured = process.env.MYCOMIND_AGY_PATH?.trim();
  if (configured && existsSync(configured)) return configured;
  const candidates = [
    join(homedir(), '.local', 'bin', 'agy'),
    ...(process.env.PATH || '').split(delimiter).filter(Boolean).map(directory => join(directory, 'agy'))
  ];
  return candidates.find(candidate => existsSync(candidate)) || null;
}

export async function* runAntigravityAdapter(
  prompt: string,
  workingDirectory: string,
  existingConversationId: string | null,
  signal: AbortSignal,
  onConversationId: (conversationId: string) => void,
  agentOptions: { maxConcurrentAgents?: number; maxSpecialists?: number; timeoutMs?: number; reasoningEffort?: 'low'|'medium'|'high'; model?: string; researchMode?: boolean; taskHandoffId?: string } = {},
  workspaceContext = '',
  accountEnvironment: NodeJS.ProcessEnv = {}
): AsyncGenerator<AdapterEvent> {
  const binary = findAntigravityBinary();
  if (!binary) throw new Error('Antigravity CLI (agy) is not installed or could not be found on PATH.');

  const configuredTimeout = Number(process.env.MYCOMIND_AGENT_TIMEOUT_MS);
  const defaultTimeoutMs = agentOptions.researchMode ? 30 * 60_000 : 15 * 60_000;
  const requestedTimeout = agentOptions.timeoutMs || configuredTimeout;
  const timeoutMs = Number.isFinite(requestedTimeout) && requestedTimeout > 0
    ? Math.min(30 * 60_000, Math.max(60_000, Math.floor(requestedTimeout)))
    : defaultTimeoutMs;
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  const specialistBudget = new AbortController();
  const specialistIds = new Set<string>();
  const specialistUiIds = new Map<string, string>();
  const specialistProviderUiIds = new Map<string, string>();
  const specialistBudgetIds = new Map<string, string>();
  const runSignal = AbortSignal.any([signal, timeoutSignal, specialistBudget.signal]);
  const args = [
    '--input-format', 'stream-json',
    '--output-format', 'stream-json',
    '--mode', 'auto',
    '--sandbox',
    '--print-timeout', `${Math.ceil(timeoutMs / 60_000)}m`
  ];
  const supportedModels = new Set([
    'Gemini Helium (High)', 'Gemini Helium (XHigh)', 'Gemini Helium (Medium)', 'Gemini Helium (Low)',
    'Gemini Hydrogen (High)', 'Gemini Hydrogen (XHigh)', 'Gemini Hydrogen (Medium)', 'Gemini Hydrogen (Low)'
  ]);
  const requestedModel = agentOptions.model?.trim();
  const configuredModel = process.env.MYCOMIND_AGY_MODEL?.trim();
  // MycoMind's internal model IDs (for example gpt-6-luna) are not Antigravity
  // CLI model names. Preserve supported explicit choices, then a supported
  // Antigravity setting, and otherwise use its available high-capability model.
  const model = requestedModel && supportedModels.has(requestedModel)
    ? requestedModel
    : configuredModel && supportedModels.has(configuredModel)
      ? configuredModel
      : requestedModel ? 'Gemini Helium (High)' : undefined;
  if (model) args.push('--model', model);
  if (existingConversationId) args.push('--conversation', existingConversationId);
  const selfWorkspace = process.env.MYCOMIND_SELF_WORKSPACE?.trim();
  if (selfWorkspace) {
    const selfMcpAllowRules = [
      'mycomind_filesystem_list_roots',
      'mycomind_filesystem_list_directory',
      'mycomind_filesystem_read_file',
      'mycomind_filesystem_write_file',
      'mycomind_filesystem_create_file',
      'mycomind_filesystem_create_directory',
      'mycomind_filesystem_move_file', 'mycomind_filesystem_copy_file', 'mycomind_filesystem_search', 'mycomind_filesystem_delete_file',
      'mycomind_memory_search',
      'mycomind_memory_save',
      'mycomind_web_search',
      'mycomind_research_run',
      'mycomind_research_resume',
      'mycomind_research_get_job',
      'mycomind_research_check_claim',
      'mycomind_research_save_report',
      'mycomind_research_search_reports',
      'mycomind_research_get_report',
      'mycomind_workspace_request_check', 'mycomind_local_process_start', 'mycomind_local_process_status', 'mycomind_local_process_list', 'mycomind_local_process_stop', 'mycomind_commander_status', 'mycomind_terminal_session_start', 'mycomind_terminal_session_write', 'mycomind_terminal_session_status', 'mycomind_terminal_session_list', 'mycomind_terminal_session_stop',
      // Library tools are first-party, project-scoped MCP capabilities. Keep
      // them explicitly allowlisted so Antigravity can inspect and stage
      // reusable components instead of falling back to hand-written clones.
      'mycomind_library_search',
      'mycomind_library_list',
      'mycomind_library_inspect',
      'mycomind_library_read_file',
      'mycomind_library_stage',
      // Antigravity exposes connected plugin tools under their generated MCP
      // tool IDs (not their underlying server function names).
      'mycomind_mycomind-library_e524c6df92f814a32fe4',
      'mycomind_mycomind-library_42e8f26a9cb7f8000432',
      'mycomind_mycomind-library_e2f87250f225854d79c8',
      'mycomind_mycomind-library_c8e3f47cce70460cf233',
      'mycomind_mycomind-library_1940a738c4b5b9c196d0',
      'mycomind_browser_open',
      'mycomind_browser_navigate',
      'mycomind_browser_inspect',
      'mycomind_browser_click',
      'mycomind_browser_fill',
      'mycomind_browser_press',
      'mycomind_browser_back',
      'mycomind_browser_forward',
      'mycomind_browser_reload',
      'mycomind_browser_scroll',
      'mycomind_browser_hover',
      'mycomind_browser_status',
      'mycomind_browser_tabs',
      'mycomind_browser_new_tab',
      'mycomind_browser_switch_tab',
      'mycomind_browser_close_tab',
      'mycomind_browser_close',
      'mycomind_browser_screenshot', 'mycomind_browser_download',
      'mycomind_desktop_apps_list', 'mycomind_desktop_app_inspect', 'mycomind_desktop_app_open', 'mycomind_desktop_app_activate', 'mycomind_desktop_accessibility_status', 'mycomind_desktop_permissions_request', 'mycomind_desktop_window_inspect', 'mycomind_desktop_element_press', 'mycomind_desktop_text_enter', 'mycomind_desktop_input', 'mycomind_desktop_window_screenshot', 'mycomind_desktop_window_raise'
    ].map(name => 'mcp(mycomind-self/' + name + ')');
    if (workspaceContext === 'self') args.push('--add-dir', selfWorkspace);
    // Conversation sessions may use the approved self-workspace MCP gateway, but do not receive native source-folder access.
    args.push('--settings', JSON.stringify({ permissions: { allow: selfMcpAllowRules } }));
  }

  const activeWorkspaceEnvironment = workspaceContext.startsWith('conversation:')
    ? { MYCOMIND_ACTIVE_CONVERSATION_ID: workspaceContext.slice('conversation:'.length) }
    : workspaceContext !== 'self' && /^[a-zA-Z0-9-]{8,80}$/.test(workspaceContext)
      ? { MYCOMIND_ACTIVE_PROJECT_ID: workspaceContext }
      : {};
  const child = spawn(binary, args, {
    cwd: workingDirectory,
    env: { ...process.env, ...accountEnvironment, ...activeWorkspaceEnvironment, PATH: `${join(homedir(), '.local', 'bin')}${delimiter}${process.env.PATH || ''}` },
    stdio: ['pipe', 'pipe', 'pipe'],
    signal: runSignal
  });
  let stderr = '';
  let lastStreamError = '';
  let spawnError: Error | null = null;
  child.stderr.setEncoding('utf8');
  child.stderr.on('data', chunk => { stderr = (stderr + String(chunk)).slice(-20000); });
  child.stdin.on('error', () => { /* Child may exit before consuming stdin; handled via close/error below. */ });
  child.on('error', error => { spawnError = error; });
  const closed = new Promise<{ code: number | null; signal: NodeJS.Signals | null }>(resolve => {
    child.once('close', (code, childSignal) => resolve({ code, signal: childSignal }));
  });

  let result: { conversation_id?: string; status?: string; response?: string; error?: string } | null = null;
  const stdout = createInterface({ input: child.stdout, crlfDelay: Infinity });
  const concurrencyGuidance = agentOptions.maxConcurrentAgents ? `\n\nUse no more than ${agentOptions.maxConcurrentAgents} concurrent specialist agents and at most ${agentOptions.maxSpecialists ?? agentOptions.maxConcurrentAgents} total specialist assignments for this task. Follow the configured ${agentOptions.reasoningEffort || 'medium'} reasoning effort and ${Math.round((agentOptions.timeoutMs || 900000) / 60000)} minute time budget.` : '';
  child.stdin.end(JSON.stringify({ event: 'user', message: { content: prompt + concurrencyGuidance } }) + '\n');

  try {
    for await (const line of stdout) {
      if (!line.trim()) continue;
      let event: Record<string, any>;
      try { event = JSON.parse(line) as Record<string, any>; }
      catch { continue; }

      if (event.event === 'init' && typeof event.conversation_id === 'string') {
        onConversationId(event.conversation_id);
      }

      if (event.event === 'step_update') {
        const update = event.step_update || {};
        if (update.step_type === 'tool') {
          const info = update.tool_info || {};
          const parameters = info.parameters || {};
          const toolName = String(update.tool_name || info.name || 'tool');
          const lowerName = toolName.toLowerCase();
          if (/(run_command|shell|terminal)/.test(lowerName)) {
            const command = String(parameters.CommandLine || parameters.command || toolName);
            const failed = Boolean(info.error);
            yield {
              kind: 'command',
              payload: {
                command,
                status: failed ? 'failed' : update.state === 'ACTIVE' ? 'started' : 'completed',
                ...(info.output || info.error?.message ? { output: String(info.output || info.error?.message).slice(-12000) } : {}),
                ...(Number.isInteger(info.exit_code) ? { exitCode: info.exit_code } : {})
              }
            };
          }
          const changedPath = String(parameters.Path || parameters.file_path || parameters.filePath || parameters.FilePath || parameters.TargetFile || parameters.target_file || parameters.path || '');
          if (changedPath && /(write|edit|delete|move|rename|replace|create|patch)/.test(lowerName)) {
            yield { kind: 'file_change', payload: { changes: [{ path: changedPath, kind: lowerName.includes('delete') ? 'delete' : lowerName.includes('create') ? 'add' : 'update' }] } };
          }
        }

        const subagents = update.subagent_info?.subagents;
        if (Array.isArray(subagents) && subagents.length) {
          const limit = Math.max(0, Math.min(6, Math.floor(agentOptions.maxSpecialists ?? agentOptions.maxConcurrentAgents ?? 6)));
          const roleOccurrences = new Map<string, number>();
          const agents = subagents.map((agent: Record<string, unknown>, index: number) => {
            const role = String(agent.role || agent.type_name || agent.name || agent.title || 'specialist');
            const identity = role.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'specialist';
            const occurrence = roleOccurrences.get(identity) || 0;
            roleOccurrences.set(identity, occurrence + 1);
            const identityKey = identity + ':' + occurrence;
            const providerId = String(agent.conversation_id || agent.agent_id || '');
            let stableId = providerId ? specialistProviderUiIds.get(providerId) : undefined;
            if (!stableId && providerId) {
              const pendingIdentityId = specialistBudgetIds.get(identityKey);
              stableId = pendingIdentityId || providerId;
              specialistProviderUiIds.set(providerId, stableId);
              specialistUiIds.set(identityKey, stableId);
              if (!pendingIdentityId && !registerAgentSpawn(specialistIds, providerId, limit)) {
                specialistBudget.abort();
                throw new Error(`Specialist assignment budget exceeded (${limit}). The run was stopped to prevent unbounded delegation.`);
              }
              if (pendingIdentityId) specialistBudgetIds.delete(identityKey);
            } else if (!providerId) {
              const existingStableId = specialistUiIds.get(identityKey);
              stableId = existingStableId || `antigravity-${identity}-${occurrence}`;
              if (!existingStableId) {
                specialistUiIds.set(identityKey, stableId);
                specialistBudgetIds.set(identityKey, stableId);
                if (!registerAgentSpawn(specialistIds, stableId, limit)) {
                  specialistBudget.abort();
                  throw new Error(`Specialist assignment budget exceeded (${limit}). The run was stopped to prevent unbounded delegation.`);
                }
              }
            }
            const resolvedStableId = stableId || `antigravity-${identity}-${occurrence}`;
            const rawStatus = String(agent.status || agent.state || update.state || '').toUpperCase();
            const status = /FAIL|ERROR/.test(rawStatus) ? 'failed' : /CANCEL/.test(rawStatus) ? 'cancelled' : /COMPLETE|DONE|SUCCESS/.test(rawStatus) ? 'completed' : /PEND|QUEUE|START/.test(rawStatus) ? 'starting' : /ACTIVE|RUN|WORK/.test(rawStatus) ? 'working' : update.state === 'ACTIVE' ? 'working' : 'completed';
            return {
              id: resolvedStableId,
              name: String(agent.name || agent.role || agent.type_name || `Antigravity specialist ${index + 1}`),
              role,
              status
            };
          });
          const maxConcurrent = Math.max(0, Math.min(6, Math.floor(agentOptions.maxConcurrentAgents ?? limit)));
          const activeCount = agents.filter(agent => agent.status === 'starting' || agent.status === 'working').length;
          if (activeCount > maxConcurrent) {
            specialistBudget.abort();
            throw new Error(`Concurrent specialist budget exceeded (${maxConcurrent}). The run was stopped after the provider reported too many active specialists.`);
          }
          yield { kind: 'agent_activity', payload: { action: 'subagent_update', agents } };
        }
      }

      if (event.event === 'error') {
        lastStreamError = String(event.error?.message || event.error || event.message || '').slice(0, 4000);
      }

      if (event.event === 'result') {
        result = event.result || null;
        if (result?.conversation_id) onConversationId(result.conversation_id);
      }
    }

    const exit = await closed;
    if (signal.aborted) throw new DOMException('Run cancelled', 'AbortError');
    if (timeoutSignal.aborted) throw new Error(`Antigravity exceeded its ${Math.round(timeoutMs / 60_000)} minute execution limit.`);
    if (spawnError) throw spawnError;
    if (!result) throw new Error(lastStreamError || stderr.trim() || 'Antigravity exited without a final result event.');
    if (result.status !== 'SUCCESS') throw new Error(result.error || lastStreamError || `Antigravity finished with status ${result.status || 'unknown'}.`);
    if (exit.code !== 0) throw new Error(stderr.trim() || `Antigravity exited with code ${exit.code ?? 'unknown'}.`);
    const response = String(result.response || '').trim();
    if (response) yield { kind: 'message', payload: { text: response } };
  } catch (error) {
    if (signal.aborted || (error instanceof Error && error.name === 'AbortError')) throw new DOMException('Run cancelled', 'AbortError');
    if (timeoutSignal.aborted) throw new Error(`Antigravity exceeded its ${Math.round(timeoutMs / 60_000)} minute execution limit.`);
    const message = error instanceof Error ? error.message : 'Antigravity agent failed.';
    throw new Error(stderr.trim() && !message.includes(stderr.trim()) ? `${message}\n${stderr.trim()}` : message);
  } finally {
    stdout.close();
  }
}
