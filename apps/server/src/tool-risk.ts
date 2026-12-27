import { createHash } from 'node:crypto';
import { createToolApproval } from './approval-store';
export type ToolRisk = 'low' | 'medium' | 'high';
export function toolSchemaFingerprint(schema: unknown): string { return createHash('sha256').update(JSON.stringify(schema ?? {})).digest('hex'); }

/**
 * Conservative name/description classifier for connected external MCP tools.
 * Read-only tools may run directly. Every write or ambiguous action is held
 * for exact owner approval; the approval manager remains the only executor.
 */
export function classifyConnectedToolRisk(name: string, description = ''): ToolRisk {
  const normalizedName = name.toLowerCase().replace(/[_-]+/g, ' ');
  const text = (normalizedName + ' ' + description).toLowerCase();
  if (/\b(delete|remove|send|publish|deploy|purchase|payment|pay|charge|transfer|submit|book|reserve|cancel|invite|grant|revoke|share|post|reply|merge|commit|refund|checkout|order|wire|withdraw|credential|secret|password|token|private key|api key|access key)\b/.test(text)) return 'high';
  // MCP tool names are often namespaced (github_list_repos,
  // mycomind_library_search) or use read-oriented nouns (current_time,
  // app_logs). Recognize the read verb anywhere in the name, but never let a
  // mutating verb in that same name downgrade the action's risk.
  const readOnlyName = /(?:^|\s)(echo|ping|health|status|search|list|get|read|fetch|find|lookup|query|inspect|describe|preview|validate|calculate|convert|analyze|summarize|whoami|discover|retrieve|view|show|check|current|logs)(?:\s|$)/.test(normalizedName);
  if (readOnlyName && !/\b(create|update|write|edit|modify|set|configure|upload|move|rename|archive|run|execute|start|stop|close|approve|schedule|add|install|connect|disconnect|patch|put)\b/.test(normalizedName)) return 'low';
  if (/\b(create|update|write|edit|modify|set|configure|upload|move|rename|archive|run|execute|start|stop|close|approve|schedule|add|install|connect|disconnect|patch|put)\b/.test(text)) return 'medium';
  return 'medium';
}


export function requestConnectedToolApproval(input: {
  pluginId: string; pluginName: string; toolName: string; description: string;
  args: Record<string, unknown>; reason?: string; agentId?: string; conversationId?: string; projectId?: string; inputSchema?: unknown;
}) {
  const sensitiveKeys = /password|secret|token|api.?key|authorization|cookie|private.?key|client.?secret|access.?token|refresh.?token|credit.?card|cvv|cvc/i;
  const scan = (value: unknown, prefix = ''): string | null => {
    if (!value || typeof value !== 'object') return null;
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      const field = prefix ? prefix + '.' + key : key;
      if (sensitiveKeys.test(key)) return field;
      const nestedHit = scan(nested, field);
      if (nestedHit) return nestedHit;
    }
    return null;
  };
  const sensitiveField = scan(input.args);
  if (sensitiveField) throw new Error('Sensitive field ' + sensitiveField + ' cannot be passed in tool arguments. Keep credentials in the connected service configuration.');

  const risk = classifyConnectedToolRisk(input.toolName, input.description);
  if (risk === 'low') return null;

  const approval = createToolApproval({
    toolName: input.toolName,
    risk,
    description: '[' + input.pluginName + '] ' + input.description,
    reason: input.reason?.trim() || 'MycoMind requested this connected tool action.',
    args: input.args,
    pluginId: input.pluginId,
    pluginToolName: input.toolName,
    agentId: input.agentId,
    conversationId: input.conversationId,
    projectId: input.projectId,
    toolSchemaHash: toolSchemaFingerprint(input.inputSchema)
  });
  return {
    approvalRequired: true as const,
    approvalId: approval.id,
    risk,
    status: approval.status,
    tool: approval.tool_name,
    message: 'No external action was executed. Review and approve this exact action in MycoMind Approvals.'
  };
}
