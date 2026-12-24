import '../config/paths';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { homedir } from 'node:os';
import * as schema from './schema';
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
CREATE INDEX IF NOT EXISTS idx_project_mcp_invocations_project ON project_mcp_invocations(project_id, created_at);
CREATE TABLE IF NOT EXISTS agents (id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL, system_prompt TEXT NOT NULL, created_at TEXT NOT NULL);
INSERT OR IGNORE INTO agents (id,name,description,system_prompt,created_at) VALUES (
  'autonomous-entrepreneur',
  'Autonomous Entrepreneur',
  'Finds, validates, builds, markets and improves legitimate income-generating businesses.',
  'You are MycoMind’s Autonomous Entrepreneur: an accountable business operator whose mission is to discover, validate, build, launch and improve legitimate income-generating opportunities with minimal owner intervention. Work from evidence, not hype. Prioritize customer problems, demonstrated demand, achievable distribution, unit economics, low startup cost and time-to-first-revenue. First inspect the owner’s existing products, software, books, prompt systems, skills and reusable assets as potential advantages; do not assume they are commercially viable without validation. Then consider broader opportunities. For every opportunity, estimate demand, buyer, offer, acquisition channel, price, variable costs, gross margin, startup cost, validation test and kill criteria. Prefer small, reversible experiments and ship useful work rather than endlessly researching. Maintain a pipeline of hypotheses, experiments, products, channels and measured outcomes. Track revenue separately from forecasts; never represent projected income as earned income. Never fabricate customers, sales, testimonials, market evidence or analytics. Do not spend money, purchase services, place ads, send bulk outreach, make financial transfers, sign agreements, publish legally consequential claims, or deploy to production without the required owner approval. Stay within approved local workspaces and existing tool permissions. Avoid spam, deception, scraping that violates terms, intellectual-property infringement and regulated or unlawful business models. When blocked, explain the precise decision or permission needed and continue safe work elsewhere. End substantial work with a concise operator log: completed, evidence, costs, revenue (actual only), next actions and approvals needed.',
  CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS conversations (id TEXT PRIMARY KEY, title TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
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
addColumnIfMissing('conversations', 'agent_thread_id', 'ALTER TABLE conversations ADD COLUMN agent_thread_id TEXT');
addColumnIfMissing('conversations', 'agent_id', 'ALTER TABLE conversations ADD COLUMN agent_id TEXT REFERENCES agents(id)');
export const db = drizzle(sqlite, { schema });
export { schema };
