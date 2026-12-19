import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

// Unified MycoMind owns a separate local data home. Never fall back to XX1's
// legacy data directory: keeping the two databases isolated makes cutover safe.
export const mycomindHome = resolve(process.env.MYCOMIND_HOME || join(homedir(), '.mycomind'));
process.env.MYCOMIND_HOME = mycomindHome;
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
  process.env.MYCOMIND_PROJECTS_ROOT
]) mkdirSync(directory!, { recursive: true });
