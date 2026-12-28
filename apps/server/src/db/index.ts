import '../config/paths';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { homedir } from 'node:os';
import * as schema from './schema';
import { PUBLISHING_AGENT_SEEDS } from '../agents/publishing-agent-seeds';
export const dbPath = resolve(process.env.MYCOMIND_DB_PATH || `${process.env.MYCOMIND_HOME || resolve(homedir(), '.mycomind')}/db.sqlite`);
mkdirSync(dirname(dbPath), { recursive: true });
export const sqlite = new Database(dbPath);
sqlite.pragma('journal_mode = WAL');
sqlite.pragma('foreign_keys = ON');
sqlite.pragma('busy_timeout = 5000');
sqlite.exec(`
CREATE TABLE IF NOT EXISTS projects (id TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL, path TEXT NOT NULL, template TEXT NOT NULL DEFAULT 'react-vite-tailwind', agent_runtime TEXT NOT NULL DEFAULT 'antigravity', agent_thread_id TEXT, preview_port INTEGER, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS project_agent_sessions (project_id TEXT NOT NULL, provider TEXT NOT NULL, session_id TEXT NOT NULL, updated_at TEXT NOT NULL, PRIMARY KEY(project_id, provider), FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS runs (id TEXT PRIMARY KEY, project_id TEXT NOT NULL, prompt TEXT NOT NULL, status TEXT NOT NULL, attempt INTEGER NOT NULL DEFAULT 0, started_at TEXT, ended_at TEXT, pre_ref TEXT, post_ref TEXT, checks_hash TEXT, failure_signature TEXT, error TEXT, usage_json TEXT, mode TEXT NOT NULL DEFAULT 'codex');
CREATE TABLE IF NOT EXISTS events (run_id TEXT NOT NULL, seq INTEGER NOT NULL, ts TEXT NOT NULL, kind TEXT NOT NULL, payload_json TEXT NOT NULL, PRIMARY KEY(run_id, seq));
CREATE TABLE IF NOT EXISTS gate_results (id INTEGER PRIMARY KEY AUTOINCREMENT, run_id TEXT NOT NULL, attempt INTEGER NOT NULL, gate TEXT NOT NULL, status TEXT NOT NULL, duration_ms INTEGER NOT NULL DEFAULT 0, summary TEXT NOT NULL, output_path TEXT, screenshot_path TEXT, trace_path TEXT);
CREATE TABLE IF NOT EXISTS checks (run_id TEXT PRIMARY KEY, checks_json TEXT NOT NULL, spec_path TEXT NOT NULL, spec_hash TEXT NOT NULL, approved_at TEXT);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value_json TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS plugins (id TEXT PRIMARY KEY, name TEXT NOT NULL, command TEXT NOT NULL, args_json TEXT NOT NULL DEFAULT '[]', env_keys_json TEXT NOT NULL DEFAULT '[]', enabled INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS project_mcp_invocations (id TEXT PRIMARY KEY, project_id TEXT NOT NULL, server_id TEXT NOT NULL, tool_name TEXT NOT NULL, status TEXT NOT NULL, duration_ms INTEGER NOT NULL DEFAULT 0, error_code TEXT, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS approved_filesystem_roots (id TEXT PRIMARY KEY, path TEXT NOT NULL UNIQUE, access TEXT NOT NULL CHECK(access IN ('read','read-write')), created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS local_process_runs (id TEXT PRIMARY KEY, approval_id TEXT, root_id TEXT NOT NULL, cwd TEXT NOT NULL, executable TEXT NOT NULL, args_json TEXT NOT NULL, risk TEXT NOT NULL CHECK(risk IN ('low','medium','high')), status TEXT NOT NULL CHECK(status IN ('running','succeeded','failed','cancelled','timed_out','interrupted')), pid INTEGER, started_at TEXT NOT NULL, finished_at TEXT, exit_code INTEGER, duration_ms INTEGER NOT NULL DEFAULT 0, timeout_at TEXT NOT NULL, output TEXT NOT NULL DEFAULT '', reason TEXT NOT NULL, conversation_id TEXT, process_token TEXT, supervisor_pid INTEGER, log_path TEXT, status_path TEXT, started_path TEXT, host_boot_id TEXT);
CREATE TABLE IF NOT EXISTS local_terminal_sessions (id TEXT PRIMARY KEY, root_id TEXT NOT NULL, cwd TEXT NOT NULL, executable TEXT NOT NULL, args_json TEXT NOT NULL, pid INTEGER, status TEXT NOT NULL CHECK(status IN ('running','exited','failed','stopped','interrupted')), started_at TEXT NOT NULL, finished_at TEXT, exit_code INTEGER, output TEXT NOT NULL DEFAULT '', reason TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_local_terminal_sessions_root_started ON local_terminal_sessions(root_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_local_process_runs_root_started ON local_process_runs(root_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_local_process_runs_approval ON local_process_runs(approval_id);
CREATE INDEX IF NOT EXISTS idx_project_mcp_invocations_project ON project_mcp_invocations(project_id, created_at);
CREATE TABLE IF NOT EXISTS book_studio_books (id TEXT PRIMARY KEY, title TEXT NOT NULL, author TEXT NOT NULL, updated_at TEXT NOT NULL, payload_json TEXT NOT NULL, synced_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_book_studio_books_updated ON book_studio_books(updated_at DESC);
CREATE TABLE IF NOT EXISTS agents (id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL, system_prompt TEXT NOT NULL, created_at TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'specialist', version INTEGER NOT NULL DEFAULT 1, preferred_provider TEXT NOT NULL DEFAULT 'auto', default_model TEXT, reasoning_effort TEXT NOT NULL DEFAULT 'medium', max_concurrent_agents INTEGER NOT NULL DEFAULT 1, max_specialists INTEGER NOT NULL DEFAULT 0, timeout_ms INTEGER NOT NULL DEFAULT 300000, enabled INTEGER NOT NULL DEFAULT 1, builtin INTEGER NOT NULL DEFAULT 0, skills_json TEXT NOT NULL DEFAULT '[]', engines_json TEXT NOT NULL DEFAULT '[]', updated_at TEXT NOT NULL DEFAULT '', tool_policy_json TEXT NOT NULL DEFAULT '{}');
INSERT OR IGNORE INTO agents (id,name,description,system_prompt,created_at) VALUES (
  'autonomous-entrepreneur',
  'Autonomous Entrepreneur',
  'Finds, validates, builds, markets and improves legitimate income-generating businesses.',
  'You are MycoMind’s Autonomous Entrepreneur: an accountable business operator whose mission is to discover, validate, build, launch and improve legitimate income-generating opportunities with minimal owner intervention. Work from evidence, not hype. Prioritize customer problems, demonstrated demand, achievable distribution, unit economics, low startup cost and time-to-first-revenue. First inspect the owner’s existing products, software, books, prompt systems, skills and reusable assets as potential advantages; do not assume they are commercially viable without validation. Then consider broader opportunities. For every opportunity, estimate demand, buyer, offer, acquisition channel, price, variable costs, gross margin, startup cost, validation test and kill criteria. Prefer small, reversible experiments and ship useful work rather than endlessly researching. Maintain a pipeline of hypotheses, experiments, products, channels and measured outcomes. Track revenue separately from forecasts; never represent projected income as earned income. Never fabricate customers, sales, testimonials, market evidence or analytics. Do not spend money, purchase services, place ads, send bulk outreach, make financial transfers, sign agreements, publish legally consequential claims, or deploy to production without the required owner approval. Stay within approved local workspaces and existing tool permissions. Avoid spam, deception, scraping that violates terms, intellectual-property infringement and regulated or unlawful business models. When blocked, explain the precise decision or permission needed and continue safe work elsewhere. End substantial work with a concise operator log: completed, evidence, costs, revenue (actual only), next actions and approvals needed.',
  CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS agent_runs (
  id TEXT PRIMARY KEY, agent_id TEXT, conversation_id TEXT NOT NULL, provider TEXT NOT NULL,
  model TEXT, task_class TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'running',
  started_at TEXT NOT NULL, finished_at TEXT, duration_ms INTEGER,
  max_concurrent_agents INTEGER NOT NULL DEFAULT 1, max_specialists INTEGER NOT NULL DEFAULT 0,
  specialists_spawned INTEGER NOT NULL DEFAULT 0, tool_calls INTEGER NOT NULL DEFAULT 0,
  files_changed INTEGER NOT NULL DEFAULT 0, error_code TEXT, error_message TEXT
);
CREATE INDEX IF NOT EXISTS idx_agent_runs_agent_started ON agent_runs(agent_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_agent_runs_conversation ON agent_runs(conversation_id, started_at DESC);
CREATE TABLE IF NOT EXISTS agent_run_specialists (
  run_id TEXT NOT NULL REFERENCES agent_runs(id) ON DELETE CASCADE,
  specialist_id TEXT NOT NULL, name TEXT NOT NULL, role TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'starting', updated_at TEXT NOT NULL,
  PRIMARY KEY (run_id, specialist_id)
);
CREATE TABLE IF NOT EXISTS agent_feedback (
  id TEXT PRIMARY KEY, agent_id TEXT NOT NULL REFERENCES agents(id),
  run_id TEXT REFERENCES agent_runs(id), rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
  category TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_agent_feedback_agent_created ON agent_feedback(agent_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_agent_feedback_run_category ON agent_feedback(agent_id,run_id,category) WHERE run_id IS NOT NULL;
CREATE TABLE IF NOT EXISTS conversations (id TEXT PRIMARY KEY, title TEXT NOT NULL, agent_id TEXT NOT NULL DEFAULT 'mycomind-main' REFERENCES agents(id), project_id TEXT NOT NULL DEFAULT 'mycomind-home' REFERENCES projects(id), created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS conversation_agent_sessions (conversation_id TEXT NOT NULL, provider TEXT NOT NULL, session_id TEXT NOT NULL, updated_at TEXT NOT NULL, PRIMARY KEY(conversation_id, provider), FOREIGN KEY(conversation_id) REFERENCES conversations(id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS conversation_agent_preferences (conversation_id TEXT PRIMARY KEY, preferred_provider TEXT NOT NULL DEFAULT 'antigravity', updated_at TEXT NOT NULL, FOREIGN KEY(conversation_id) REFERENCES conversations(id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS conversation_messages (id TEXT PRIMARY KEY, conversation_id TEXT NOT NULL, role TEXT NOT NULL, content TEXT NOT NULL, model TEXT, provider TEXT, created_at TEXT NOT NULL, FOREIGN KEY(conversation_id) REFERENCES conversations(id) ON DELETE CASCADE);
CREATE INDEX IF NOT EXISTS idx_conversation_messages_conversation ON conversation_messages(conversation_id, created_at);
`);
// Idempotent additive migrations. A second server/test worker can open the
// same SQLite file between PRAGMA and ALTER; if it wins that race, verify the
// column now exists before treating the migration as complete.
function addColumnIfMissing(table: string, column: string, statement: string) {
  const columns = sqlite.pragma(`table_info(${table})`) as Array<{ name: string }>;
  if (columns.some(item => item.name === column)) return;
  try {
    sqlite.exec(statement);
  } catch (error) {
    const refreshed = sqlite.pragma(`table_info(${table})`) as Array<{ name: string }>;
    if (!refreshed.some(item => item.name === column)) throw error;
  }
}
// Never delete user tables during application startup; obsolete data can be
// retired later through an explicit, backed-up migration.
addColumnIfMissing('runs', 'mode', "ALTER TABLE runs ADD COLUMN mode TEXT NOT NULL DEFAULT 'codex'");
addColumnIfMissing('local_process_runs', 'process_token', 'ALTER TABLE local_process_runs ADD COLUMN process_token TEXT');
addColumnIfMissing('local_process_runs', 'supervisor_pid', 'ALTER TABLE local_process_runs ADD COLUMN supervisor_pid INTEGER');
addColumnIfMissing('local_process_runs', 'log_path', 'ALTER TABLE local_process_runs ADD COLUMN log_path TEXT');
addColumnIfMissing('local_process_runs', 'status_path', 'ALTER TABLE local_process_runs ADD COLUMN status_path TEXT');
addColumnIfMissing('local_process_runs', 'started_path', 'ALTER TABLE local_process_runs ADD COLUMN started_path TEXT');
addColumnIfMissing('local_process_runs', 'host_boot_id', 'ALTER TABLE local_process_runs ADD COLUMN host_boot_id TEXT');
addColumnIfMissing('conversations', 'agent_thread_id', 'ALTER TABLE conversations ADD COLUMN agent_thread_id TEXT');
addColumnIfMissing('conversations', 'agent_id', 'ALTER TABLE conversations ADD COLUMN agent_id TEXT REFERENCES agents(id)');
addColumnIfMissing('conversations', 'project_id', 'ALTER TABLE conversations ADD COLUMN project_id TEXT REFERENCES projects(id)');
const defaultProjectId = 'mycomind-home';
const defaultProjectSlug = 'mycomind-home';
const defaultProjectPath = resolve(process.env.MYCOMIND_PROJECTS_ROOT || resolve(process.cwd(), 'workspace/projects'), defaultProjectSlug);
mkdirSync(defaultProjectPath, { recursive: true });
const defaultProjectNow = new Date().toISOString();
sqlite.prepare('INSERT OR IGNORE INTO projects (id,slug,name,path,template,agent_runtime,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)')
  .run(defaultProjectId, defaultProjectSlug, 'MyCoMind Workspace', defaultProjectPath, 'conversation', 'codex', defaultProjectNow, defaultProjectNow);
sqlite.exec('CREATE INDEX IF NOT EXISTS idx_conversations_project_agent_updated ON conversations(project_id, agent_id, updated_at DESC)');
addColumnIfMissing('agents', 'role', "ALTER TABLE agents ADD COLUMN role TEXT NOT NULL DEFAULT 'specialist'");
addColumnIfMissing('agents', 'version', 'ALTER TABLE agents ADD COLUMN version INTEGER NOT NULL DEFAULT 1');
addColumnIfMissing('agents', 'preferred_provider', "ALTER TABLE agents ADD COLUMN preferred_provider TEXT NOT NULL DEFAULT 'auto'");
addColumnIfMissing('agents', 'default_model', 'ALTER TABLE agents ADD COLUMN default_model TEXT');
addColumnIfMissing('agents', 'reasoning_effort', "ALTER TABLE agents ADD COLUMN reasoning_effort TEXT NOT NULL DEFAULT 'medium'");
addColumnIfMissing('agents', 'max_concurrent_agents', 'ALTER TABLE agents ADD COLUMN max_concurrent_agents INTEGER NOT NULL DEFAULT 1');
addColumnIfMissing('agents', 'max_specialists', 'ALTER TABLE agents ADD COLUMN max_specialists INTEGER NOT NULL DEFAULT 0');
addColumnIfMissing('agents', 'timeout_ms', 'ALTER TABLE agents ADD COLUMN timeout_ms INTEGER NOT NULL DEFAULT 300000');
addColumnIfMissing('agents', 'enabled', 'ALTER TABLE agents ADD COLUMN enabled INTEGER NOT NULL DEFAULT 1');
addColumnIfMissing('agents', 'builtin', 'ALTER TABLE agents ADD COLUMN builtin INTEGER NOT NULL DEFAULT 0');
addColumnIfMissing('agents', 'skills_json', "ALTER TABLE agents ADD COLUMN skills_json TEXT NOT NULL DEFAULT '[]'");
addColumnIfMissing('agents', 'engines_json', "ALTER TABLE agents ADD COLUMN engines_json TEXT NOT NULL DEFAULT '[]'");
addColumnIfMissing('agents', 'updated_at', "ALTER TABLE agents ADD COLUMN updated_at TEXT NOT NULL DEFAULT ''");
addColumnIfMissing('agents', 'tool_policy_json', "ALTER TABLE agents ADD COLUMN tool_policy_json TEXT NOT NULL DEFAULT '{}'");
sqlite.prepare("UPDATE agents SET role='business',version=1,preferred_provider='auto',default_model='gpt-6-luna',reasoning_effort='medium',max_concurrent_agents=2,max_specialists=2,timeout_ms=900000,builtin=1,updated_at=created_at WHERE id='autonomous-entrepreneur' AND builtin=0").run();
sqlite.prepare("INSERT OR IGNORE INTO agents (id,name,description,system_prompt,created_at,role,version,preferred_provider,default_model,reasoning_effort,max_concurrent_agents,max_specialists,timeout_ms,enabled,builtin,skills_json,engines_json,updated_at,tool_policy_json) VALUES ('mycomind-main','MyCoMind','Primary orchestrator and chief-of-staff agent.','Coordinates work across persistent specialist agents and remains accountable for outcomes. The active project is shared across its conversations and participating agents; agent identity and agent memory remain distinct.',?,'general',1,'auto','gpt-6-luna','medium',4,4,900000,1,1,'[]','[]',?,'{}')").run(new Date().toISOString(), new Date().toISOString());
sqlite.prepare("UPDATE agents SET name='MyCoMind',description='Primary orchestrator and chief-of-staff agent.',enabled=1,builtin=1,system_prompt=CASE WHEN system_prompt LIKE '%chief-of-staff agent%' THEN system_prompt ELSE system_prompt || char(10) || char(10) || 'You are the primary orchestrator and chief-of-staff agent. Coordinate work across persistent specialist agents. The active project is shared across its conversations and participating agents; keep agent identity and agent memory distinct.' END WHERE id='mycomind-main'").run();
sqlite.prepare("UPDATE agents SET name='MoneyMind',description='Autonomous entrepreneur agent focused on discovering, validating, building and improving legitimate income-generating businesses.',system_prompt=CASE WHEN system_prompt LIKE '%You are MoneyMind%' THEN system_prompt ELSE 'You are MoneyMind, MyCoMind’s autonomous entrepreneur agent.\n\n' || system_prompt END WHERE id='autonomous-entrepreneur'").run();

const insertPublishingAgent = sqlite.prepare("INSERT OR IGNORE INTO agents (id,name,description,system_prompt,created_at,role,version,preferred_provider,default_model,reasoning_effort,max_concurrent_agents,max_specialists,timeout_ms,enabled,builtin,skills_json,engines_json,updated_at,tool_policy_json) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,1,?,?,?,?,'{}')");
sqlite.prepare("UPDATE agents SET system_prompt=system_prompt || char(10) || char(10) || 'BOOK STUDIO LIBRARY ACCESS: Read the synced local mirror using GET /api/book-studio/books or GET /api/book-studio/books/{id}. The mirror is read-only. Create separate draft files in the active approved project workspace; never write back to the mirror or overwrite the browser IndexedDB source.' WHERE id='publishing-portfolio-manager' AND system_prompt NOT LIKE '%BOOK STUDIO LIBRARY ACCESS:%'").run();
sqlite.prepare("UPDATE agents SET builtin=1 WHERE id='publishing-portfolio-manager'").run();
for (const agent of PUBLISHING_AGENT_SEEDS) {
  const now = new Date().toISOString();
  insertPublishingAgent.run(agent.id, agent.name, agent.description, agent.systemPrompt, now, agent.role, 1, 'auto', null, agent.reasoningEffort, agent.maxConcurrentAgents, agent.maxSpecialists, agent.timeoutMs, agent.id === 'publishing-portfolio-manager' ? 1 : 0, JSON.stringify(agent.skills), JSON.stringify(agent.engines), now);
}

sqlite.prepare("UPDATE projects SET name='MyCoMind Workspace' WHERE id='mycomind-home' AND name='MyCoMind Home'").run();
sqlite.prepare("UPDATE conversations SET project_id=? WHERE project_id IS NULL OR project_id=''").run(defaultProjectId);
sqlite.prepare("UPDATE conversations SET agent_id='mycomind-main' WHERE agent_id IS NULL OR agent_id=''").run();
sqlite.exec(`
  CREATE TRIGGER IF NOT EXISTS conversations_require_project_insert BEFORE INSERT ON conversations
    WHEN NEW.project_id IS NULL OR NEW.project_id = '' BEGIN SELECT RAISE(ABORT, 'conversation must belong to a project'); END;
  CREATE TRIGGER IF NOT EXISTS conversations_require_project_update BEFORE UPDATE OF project_id ON conversations
    WHEN NEW.project_id IS NULL OR NEW.project_id = '' BEGIN SELECT RAISE(ABORT, 'conversation must belong to a project'); END;
  CREATE TRIGGER IF NOT EXISTS conversations_require_agent_insert BEFORE INSERT ON conversations
    WHEN NEW.agent_id IS NULL OR NEW.agent_id = '' BEGIN SELECT RAISE(ABORT, 'conversation must belong to an agent'); END;
  CREATE TRIGGER IF NOT EXISTS conversations_require_agent_update BEFORE UPDATE OF agent_id ON conversations
    WHEN NEW.agent_id IS NULL OR NEW.agent_id = '' BEGIN SELECT RAISE(ABORT, 'conversation must belong to an agent'); END;
`);
export const db = drizzle(sqlite, { schema });
export { schema };
