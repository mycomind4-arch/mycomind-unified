import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { resolvePythonExecutable } from '../providers/python-runtime';

// Unified MycoMind owns a separate local data home. Never fall back to XX1's
// legacy data directory: keeping the two databases isolated makes cutover safe.
export const mycomindHome = resolve(process.env.MYCOMIND_HOME || join(homedir(), '.mycomind'));
export const agentWorkspacePath = resolve(process.env.MYCOMIND_AGENT_WORKSPACE || join(mycomindHome, 'workspace', 'agent'));
process.env.MYCOMIND_HOME = mycomindHome;
// Prefer the dedicated MycoMind environment, then this checkout's virtualenv.
// This keeps the original tool worker on its declared dependencies by default.
process.env.MYCOMIND_PYTHON ||= resolvePythonExecutable();
// The local server runs from the MycoMind repository root. The self-MCP gateway
// still enforces an explicit read-write approval for this exact path before access.
process.env.MYCOMIND_SELF_WORKSPACE ||= resolve(process.cwd());
process.env.MYCOMIND_DB_PATH ||= join(mycomindHome, 'db.sqlite');
process.env.MYCOMIND_APPROVAL_DB ||= join(mycomindHome, 'approvals.sqlite');
process.env.MYCOMIND_DATA_DIR ||= join(mycomindHome, 'original-tools-data');
process.env.MYCOMIND_BACKEND_DATA_DIR ||= join(mycomindHome, 'backend');
process.env.MYCOMIND_GHOSTDESK_DATA_DIR ||= join(mycomindHome, 'ghostdesk');
process.env.MYCOMIND_PUBLIC_DIR ||= join(mycomindHome, 'original-tools-public');
process.env.MYCOMIND_PROJECT_PATH ||= join(mycomindHome, 'tool-workspace');
process.env.MYCOMIND_PROJECTS_ROOT ||= join(mycomindHome, 'workspace', 'projects');
process.env.MYCOMIND_WEB_ORIGIN ||= 'http://127.0.0.1:' + (process.env.MYCOMIND_WEB_PORT || '5174');

for (const directory of [
  mycomindHome,
  process.env.MYCOMIND_DATA_DIR,
  process.env.MYCOMIND_BACKEND_DATA_DIR,
  process.env.MYCOMIND_GHOSTDESK_DATA_DIR,
  process.env.MYCOMIND_PUBLIC_DIR,
  process.env.MYCOMIND_PROJECT_PATH,
  process.env.MYCOMIND_PROJECTS_ROOT,
  agentWorkspacePath
]) mkdirSync(directory!, { recursive: true });
