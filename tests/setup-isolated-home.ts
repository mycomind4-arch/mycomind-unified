// Isolate application state before each test file imports application modules.
import { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const home = realpathSync(mkdtempSync(join(tmpdir(), 'mycomind-vitest-')));
Object.assign(process.env, {
  MYCOMIND_HOME: home,
  MYCOMIND_DB_PATH: join(home, 'db.sqlite'),
  MYCOMIND_APPROVAL_DB: join(home, 'approvals.sqlite'),
  MYCOMIND_AGENT_WORKSPACE: join(home, 'workspace', 'agent'),
  MYCOMIND_DATA_DIR: join(home, 'original-tools-data'),
  MYCOMIND_BACKEND_DATA_DIR: join(home, 'backend'),
  MYCOMIND_GHOSTDESK_DATA_DIR: join(home, 'ghostdesk'),
  MYCOMIND_PUBLIC_DIR: join(home, 'original-tools-public'),
  MYCOMIND_PROJECT_PATH: join(home, 'tool-workspace'),
  MYCOMIND_PROJECTS_ROOT: join(home, 'workspace', 'projects'),
});
process.once('exit', () => rmSync(home, { recursive: true, force: true }));
