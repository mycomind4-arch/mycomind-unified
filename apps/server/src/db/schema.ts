import { integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';
export const projects = sqliteTable('projects', {
  id: text('id').primaryKey(), slug: text('slug').notNull().unique(), name: text('name').notNull(),
  path: text('path').notNull(), template: text('template').notNull().default('react-vite-tailwind'),
  agentRuntime: text('agent_runtime').notNull().default('codex'), agentThreadId: text('agent_thread_id'),
  previewPort: integer('preview_port'), createdAt: text('created_at').notNull(), updatedAt: text('updated_at').notNull()
});
export const runs = sqliteTable('runs', {
  id: text('id').primaryKey(), projectId: text('project_id').notNull(), prompt: text('prompt').notNull(),
  status: text('status').notNull(), attempt: integer('attempt').notNull().default(0), startedAt: text('started_at'),
  endedAt: text('ended_at'), preRef: text('pre_ref'), postRef: text('post_ref'), checksHash: text('checks_hash'),
  failureSignature: text('failure_signature'), error: text('error'), usageJson: text('usage_json'), mode: text('mode').notNull().default('codex')
});
export const events = sqliteTable('events', {
  runId: text('run_id').notNull(), seq: integer('seq').notNull(), ts: text('ts').notNull(), kind: text('kind').notNull(), payloadJson: text('payload_json').notNull()
}, (t) => [primaryKey({ columns: [t.runId, t.seq] })]);
export const gateResults = sqliteTable('gate_results', {
  id: integer('id').primaryKey({ autoIncrement: true }), runId: text('run_id').notNull(), attempt: integer('attempt').notNull(),
  gate: text('gate').notNull(), status: text('status').notNull(), durationMs: integer('duration_ms').notNull().default(0),
  summary: text('summary').notNull(), outputPath: text('output_path'), screenshotPath: text('screenshot_path'), tracePath: text('trace_path')
});
export const checks = sqliteTable('checks', {
  runId: text('run_id').primaryKey(), checksJson: text('checks_json').notNull(), specPath: text('spec_path').notNull(),
  specHash: text('spec_hash').notNull(), approvedAt: text('approved_at')
});
export const settings = sqliteTable('settings', { key: text('key').primaryKey(), valueJson: text('value_json').notNull() });

export const plugins = sqliteTable('plugins', { id: text('id').primaryKey(), name: text('name').notNull(), command: text('command').notNull(), argsJson: text('args_json').notNull().default('[]'), envKeysJson: text('env_keys_json').notNull().default('[]'), enabled: integer('enabled').notNull().default(1), createdAt: text('created_at').notNull() });

// Invocation records deliberately omit raw arguments and results; only audit metadata is stored.
export const projectMcpInvocations = sqliteTable('project_mcp_invocations', {
  id: text('id').primaryKey(),
  projectId: text('project_id').notNull(),
  serverId: text('server_id').notNull(),
  toolName: text('tool_name').notNull(),
  status: text('status').notNull(),
  durationMs: integer('duration_ms').notNull().default(0),
  errorCode: text('error_code'),
  createdAt: text('created_at').notNull()
});


export const agents = sqliteTable('agents', {
  id: text('id').primaryKey(), name: text('name').notNull(), description: text('description').notNull(),
  systemPrompt: text('system_prompt').notNull(), role: text('role').notNull().default('specialist'),
  version: integer('version').notNull().default(1), preferredProvider: text('preferred_provider').notNull().default('auto'),
  defaultModel: text('default_model'), reasoningEffort: text('reasoning_effort').notNull().default('medium'),
  maxConcurrentAgents: integer('max_concurrent_agents').notNull().default(1), maxSpecialists: integer('max_specialists').notNull().default(0),
  timeoutMs: integer('timeout_ms').notNull().default(300000), enabled: integer('enabled').notNull().default(1),
  builtin: integer('builtin').notNull().default(0), skillsJson: text('skills_json').notNull().default('[]'),
  enginesJson: text('engines_json').notNull().default('[]'), toolPolicyJson: text('tool_policy_json').notNull().default('{}'), createdAt: text('created_at').notNull(), updatedAt: text('updated_at').notNull()
});


export const agentRuns = sqliteTable('agent_runs', {
  id: text('id').primaryKey(), agentId: text('agent_id'), conversationId: text('conversation_id').notNull(),
  provider: text('provider').notNull(), model: text('model'), taskClass: text('task_class').notNull(),
  status: text('status').notNull().default('running'), startedAt: text('started_at').notNull(), finishedAt: text('finished_at'),
  durationMs: integer('duration_ms'), maxConcurrentAgents: integer('max_concurrent_agents').notNull().default(1),
  maxSpecialists: integer('max_specialists').notNull().default(0), specialistsSpawned: integer('specialists_spawned').notNull().default(0),
  toolCalls: integer('tool_calls').notNull().default(0), filesChanged: integer('files_changed').notNull().default(0),
  errorCode: text('error_code'), errorMessage: text('error_message')
});
export const agentRunSpecialists = sqliteTable('agent_run_specialists', {
  runId: text('run_id').notNull(), specialistId: text('specialist_id').notNull(), name: text('name').notNull(),
  role: text('role').notNull().default(''), status: text('status').notNull().default('starting'), updatedAt: text('updated_at').notNull()
});
export const agentFeedback = sqliteTable('agent_feedback', {
  id: text('id').primaryKey(), agentId: text('agent_id').notNull(), runId: text('run_id'),
  rating: integer('rating').notNull(), category: text('category').notNull(), note: text('note').notNull().default(''),
  createdAt: text('created_at').notNull()
});
