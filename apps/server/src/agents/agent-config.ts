import { randomUUID } from 'node:crypto';
import { sqlite } from '../db';

export const AGENT_ROLES = ['general', 'research', 'developer', 'reviewer', 'business', 'creative', 'specialist', 'editorial', 'production', 'portfolio'] as const;
export const AGENT_PROVIDERS = ['auto', 'codex', 'antigravity', 'gemini-cli', 'ollama'] as const;
export const AGENT_MODELS = ['gpt-6-luna', 'gpt-5.6-luna'] as const;
export const AGENT_REASONING = ['low', 'medium', 'high'] as const;
export type AgentToolPolicy = { mode: 'inherit' | 'restricted'; allowedTools: string[]; deniedTools: string[] };
export type AgentProfile = {
  id: string; name: string; description: string; systemPrompt: string; role: typeof AGENT_ROLES[number];
  version: number; preferredProvider: typeof AGENT_PROVIDERS[number]; defaultModel: typeof AGENT_MODELS[number] | null;
  reasoningEffort: typeof AGENT_REASONING[number]; maxConcurrentAgents: number; maxSpecialists: number;
  timeoutMs: number; enabled: boolean; builtin: boolean; skills: string[]; engines: string[]; toolPolicy: AgentToolPolicy; createdAt: string; updatedAt: string;
};
type AgentRow = Record<string, unknown>;
type Input = Record<string, unknown>;
const ID = /^[a-z0-9][a-z0-9._-]{0,79}$/;
const DEPENDENCY = /^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,119}$/;
const TOOL_NAME = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,159}$/;
const MAX_TIMEOUT = 30 * 60_000;
function fail(message: string): never { throw new Error(message); }
function boundedString(value: unknown, name: string, min: number, max: number) {
  if (typeof value !== 'string') fail(name + ' must be text.');
  const result = value.trim();
  if (result.length < min || result.length > max) fail(name + ' must be between ' + min + ' and ' + max + ' characters.');
  return result;
}
function choice<T extends readonly string[]>(value: unknown, values: T, name: string): T[number] {
  if (typeof value !== 'string' || !values.includes(value)) fail('Unsupported ' + name + '.');
  return value as T[number];
}
function integer(value: unknown, name: string, min: number, max: number) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < min || number > max) fail(name + ' must be an integer between ' + min + ' and ' + max + '.');
  return number;
}
function stringList(value: unknown, name: string): string[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > 40) fail(name + ' must be an array of at most 40 IDs.');
  const result = value.map(item => boundedString(item, name + ' entry', 1, 120));
  if (result.some(item => !DEPENDENCY.test(item)) || new Set(result).size !== result.length) fail(name + ' contains an invalid or duplicate ID.');
  return result;
}
function profile(row: AgentRow): AgentProfile {
  const parseList = (value: unknown): string[] => { try { const parsed = JSON.parse(String(value || '[]')); return Array.isArray(parsed) ? parsed.filter(item => typeof item === 'string') : []; } catch { return []; } };
  return {
    id: String(row.id), name: String(row.name), description: String(row.description), systemPrompt: String(row.system_prompt),
    role: AGENT_ROLES.includes(row.role as typeof AGENT_ROLES[number]) ? row.role as AgentProfile['role'] : 'specialist',
    version: Number(row.version || 1),
    preferredProvider: AGENT_PROVIDERS.includes(row.preferred_provider as typeof AGENT_PROVIDERS[number]) ? row.preferred_provider as AgentProfile['preferredProvider'] : 'auto',
    defaultModel: AGENT_MODELS.includes(row.default_model as typeof AGENT_MODELS[number]) ? row.default_model as AgentProfile['defaultModel'] : null,
    reasoningEffort: AGENT_REASONING.includes(row.reasoning_effort as typeof AGENT_REASONING[number]) ? row.reasoning_effort as AgentProfile['reasoningEffort'] : 'medium',
    maxConcurrentAgents: Math.max(1, Math.min(6, Number(row.max_concurrent_agents || 1))),
    maxSpecialists: Math.max(0, Math.min(6, Number(row.max_specialists || 0))),
    timeoutMs: Math.max(60_000, Math.min(MAX_TIMEOUT, Number(row.timeout_ms || 300_000))),
    enabled: Number(row.enabled) === 1, builtin: Number(row.builtin) === 1,
    skills: parseList(row.skills_json), engines: parseList(row.engines_json),
    toolPolicy: (() => { try { const value = JSON.parse(String(row.tool_policy_json || '{}')); return { mode: value.mode === 'restricted' ? 'restricted' : 'inherit', allowedTools: Array.isArray(value.allowedTools) ? value.allowedTools.filter((item: unknown) => typeof item === 'string') : [], deniedTools: Array.isArray(value.deniedTools) ? value.deniedTools.filter((item: unknown) => typeof item === 'string') : [] }; } catch { return { mode: 'inherit', allowedTools: [], deniedTools: [] }; } })(),
    createdAt: String(row.created_at || ''), updatedAt: String(row.updated_at || '')
  };
}
const SELECT = 'SELECT id,name,description,system_prompt,role,version,preferred_provider,default_model,reasoning_effort,max_concurrent_agents,max_specialists,timeout_ms,enabled,builtin,skills_json,engines_json,tool_policy_json,created_at,updated_at FROM agents';
export function listAgentProfiles(includeDisabled = false): AgentProfile[] {
  const rows = sqlite.prepare(SELECT + (includeDisabled ? ' ORDER BY builtin DESC,name COLLATE NOCASE' : ' WHERE enabled=1 ORDER BY builtin DESC,name COLLATE NOCASE')).all() as AgentRow[];
  return rows.map(profile);
}
export function getAgentProfile(id: string): AgentProfile | undefined {
  const row = sqlite.prepare(SELECT + ' WHERE id=?').get(id) as AgentRow | undefined;
  return row ? profile(row) : undefined;
}
function normalize(input: Input, current?: AgentProfile) {
  const allowed = new Set(['name','description','systemPrompt','role','preferredProvider','defaultModel','reasoningEffort','maxConcurrentAgents','maxSpecialists','timeoutMs','enabled','skills','engines','toolPolicy']);
  const unknown = Object.keys(input).filter(key => !allowed.has(key));
  if (unknown.length) fail('Unsupported agent configuration field(s): ' + unknown.join(', '));
  const get = (key: string, fallback: unknown) => input[key] === undefined ? fallback : input[key];
  const name = boundedString(get('name', current?.name), 'Agent name', 2, 80);
  const description = boundedString(get('description', current?.description), 'Agent description', 3, 500);
  const systemPrompt = boundedString(get('systemPrompt', current?.systemPrompt), 'Agent system prompt', 20, 12_000);
  const role = choice(get('role', current?.role || 'specialist'), AGENT_ROLES, 'agent role');
  const preferredProvider = choice(get('preferredProvider', current?.preferredProvider || 'auto'), AGENT_PROVIDERS, 'provider');
  const rawModel = get('defaultModel', current?.defaultModel || null);
  const defaultModel = rawModel === null || rawModel === '' ? null : choice(rawModel, AGENT_MODELS, 'model');
  const reasoningEffort = choice(get('reasoningEffort', current?.reasoningEffort || 'medium'), AGENT_REASONING, 'reasoning effort');
  const maxConcurrentAgents = integer(get('maxConcurrentAgents', current?.maxConcurrentAgents ?? 1), 'Max concurrent agents', 1, 6);
  const maxSpecialists = integer(get('maxSpecialists', current?.maxSpecialists ?? 0), 'Max specialists', 0, maxConcurrentAgents);
  const timeoutMs = integer(get('timeoutMs', current?.timeoutMs ?? 300_000), 'Timeout', 60_000, MAX_TIMEOUT);
  const enabled = get('enabled', current?.enabled ?? true);
  if (typeof enabled !== 'boolean') fail('Enabled must be true or false.');
  const rawPolicy = get('toolPolicy', current?.toolPolicy || { mode: 'inherit', allowedTools: [], deniedTools: [] });
  if (!rawPolicy || typeof rawPolicy !== 'object' || Array.isArray(rawPolicy)) fail('Tool policy must be an object.');
  const policy = rawPolicy as Record<string, unknown>;
  if (Object.keys(policy).some(key => !['mode','allowedTools','deniedTools'].includes(key))) fail('Unsupported tool policy field.');
  const toolPolicy: AgentToolPolicy = {
    mode: choice(policy.mode ?? 'inherit', ['inherit','restricted'] as const, 'tool policy mode'),
    allowedTools: stringList(policy.allowedTools ?? [], 'Allowed tools'),
    deniedTools: stringList(policy.deniedTools ?? [], 'Denied tools')
  };
  if (toolPolicy.allowedTools.some(item => !TOOL_NAME.test(item)) || toolPolicy.deniedTools.some(item => !TOOL_NAME.test(item))) fail('Tool policy contains an invalid tool name.');
  return { name, description, systemPrompt, role, preferredProvider, defaultModel, reasoningEffort, maxConcurrentAgents, maxSpecialists, timeoutMs, enabled, skills: stringList(get('skills', current?.skills || []), 'Skills'), engines: stringList(get('engines', current?.engines || []), 'Engines'), toolPolicy };
}
export function createAgentProfile(input: Input) {
  const config = normalize(input);
  const base = config.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 56) || 'specialist';
  const id = 'agent-' + base + '-' + randomUUID().slice(0, 8);
  const now = new Date().toISOString();
  sqlite.prepare('INSERT INTO agents (id,name,description,system_prompt,role,version,preferred_provider,default_model,reasoning_effort,max_concurrent_agents,max_specialists,timeout_ms,enabled,builtin,skills_json,engines_json,created_at,updated_at,tool_policy_json) VALUES (?,?,?,?,?,1,?,?,?,?,?,?,?,0,?,?,?,?,?)')
    .run(id, config.name, config.description, config.systemPrompt, config.role, config.preferredProvider, config.defaultModel, config.reasoningEffort, config.maxConcurrentAgents, config.maxSpecialists, config.timeoutMs, config.enabled ? 1 : 0, JSON.stringify(config.skills), JSON.stringify(config.engines), now, now, JSON.stringify(config.toolPolicy));
  return getAgentProfile(id)!;
}
export function updateAgentProfile(id: string, input: Input) {
  if (!ID.test(id)) fail('Invalid agent ID.');
  const current = getAgentProfile(id);
  if (!current) return undefined;
  const config = normalize(input, current);
  const now = new Date().toISOString();
  sqlite.prepare('UPDATE agents SET name=?,description=?,system_prompt=?,role=?,version=version+1,preferred_provider=?,default_model=?,reasoning_effort=?,max_concurrent_agents=?,max_specialists=?,timeout_ms=?,enabled=?,skills_json=?,engines_json=?,updated_at=?,tool_policy_json=? WHERE id=?')
    .run(config.name, config.description, config.systemPrompt, config.role, config.preferredProvider, config.defaultModel, config.reasoningEffort, config.maxConcurrentAgents, config.maxSpecialists, config.timeoutMs, config.enabled ? 1 : 0, JSON.stringify(config.skills), JSON.stringify(config.engines), now, JSON.stringify(config.toolPolicy), id);
  return getAgentProfile(id)!;
}
