import type { AgentToolPolicy } from './agent-config';

/** Exact-name enforcement; discovery visibility and execution checks use the same rule. */
export function isAgentToolAllowed(policy: AgentToolPolicy | undefined, toolName: string): boolean {
  if (!policy || policy.mode === 'inherit') return !policy?.deniedTools.includes(toolName);
  if (policy.deniedTools.includes(toolName)) return false;
  return policy.allowedTools.includes(toolName);
}
