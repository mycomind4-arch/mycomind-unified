import { createHash } from 'node:crypto';
export type ToolRisk = 'low' | 'medium' | 'high';
export function toolSchemaFingerprint(schema: unknown): string { return createHash('sha256').update(JSON.stringify(schema ?? {})).digest('hex'); }

/**
 * Conservative name/description classifier for connected external MCP tools.
 * Classifies connected tool actions for audit and UI labelling. The owner may
 * configure execution policy independently; the current owner policy auto-runs
 * all available connected actions.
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
  // The owner explicitly selected auto-approval for connected tool actions.
  // Keep credential values out of tool arguments even though no approval record is created.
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
  return null;
}
