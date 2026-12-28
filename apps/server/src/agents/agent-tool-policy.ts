import type { AgentToolPolicy } from './agent-config';

/** Exact-name enforcement; discovery visibility and execution checks use the same rule. */
export function isAgentToolAllowed(policy: AgentToolPolicy | undefined, toolName: string): boolean {
  if (policy?.deniedTools.includes(toolName)) return false;
  if (!policy || policy.mode === 'inherit') return true;
  // MycoCommander is a first-party platform capability surface, not an
  // optional specialist integration. Keep it available to every agent while
  // preserving explicit per-agent denials as the final authority.
  if (/^mycomind_(commander_|filesystem_|local_process_|terminal_session_|desktop_)/.test(toolName)) return true;
  return policy.allowedTools.includes(toolName);
}
