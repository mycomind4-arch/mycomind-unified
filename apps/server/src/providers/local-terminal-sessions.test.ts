import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { randomUUID } from 'node:crypto';

let home = '', root = '', rootId = '';
let sessions: typeof import('./local-terminal-sessions');
let db: typeof import('../db');

async function waitForOutput(id: string, expected: string) {
  for (let i=0;i<100;i++) {
    const state=sessions.getLocalTerminalSession(id);
    if (state?.output.includes(expected)) return state;
    await new Promise(resolve=>setTimeout(resolve,25));
  }
  throw new Error('Expected terminal output was not observed.');
}

describe('native interactive terminal sessions', () => {
  beforeAll(async () => {
    const base=await mkdtemp(join(tmpdir(),'mycomind-terminal-session-'));
    home=join(base,'home'); root=join(base,'workspace');
    await mkdir(home,{recursive:true}); await mkdir(root,{recursive:true});
    process.env.MYCOMIND_HOME=home;
    process.env.MYCOMIND_DB_PATH=join(home,'mycomind.sqlite');
    process.env.MYCOMIND_APPROVAL_DB_PATH=join(home,'approvals.sqlite');
    db=await import('../db');
    await import('./local-filesystem');
    sessions=await import('./local-terminal-sessions');
    rootId=randomUUID();
    db.sqlite.prepare('INSERT INTO approved_filesystem_roots (id,path,access,created_at) VALUES (?,?,?,?)').run(rootId,root,'read-write',new Date().toISOString());
    await writeFile(join(root,'stdin-fixture.js'),"process.stdin.setEncoding('utf8'); process.stdin.on('data', value => { process.stdout.write('RECEIVED:' + value); });\n");
  });
  afterAll(async () => { await rm(dirname(home),{recursive:true,force:true}); });

  it('starts an approved-root process, preserves stdin across calls, captures output and stops it', async () => {
    const session=await sessions.startLocalTerminalSession({rootId,cwd:'.',executable:'node',args:['stdin-fixture.js'],reason:'Verify persistent interactive stdin and stdout handling.'});
    expect(session.status).toBe('running');
    expect(session.pid).toBeGreaterThan(0);
    const write=sessions.writeLocalTerminalSession(session.sessionId,'hello-from-mycomind\n');
    expect(write.accepted).toBe(true);
    const observed=await waitForOutput(session.sessionId,'RECEIVED:hello-from-mycomind');
    expect(observed.status).toBe('running');
    const listed=sessions.listLocalTerminalSessions(rootId);
    expect(listed.some(item=>item?.sessionId===session.sessionId)).toBe(true);
    const stopped=sessions.stopLocalTerminalSession(session.sessionId);
    expect(stopped?.status).toBe('stopped');
    expect(sessions.writeLocalTerminalSession.bind(null,session.sessionId,'late')).toThrow('not running');
  });

  it('rejects commands outside the approved executable and workspace policy', async () => {
    await expect(sessions.startLocalTerminalSession({rootId,cwd:'.',executable:'sh',args:['-c','pwd'],reason:'Attempt to start an unapproved shell.'})).rejects.toThrow('approved local command catalog');
  });

  it('does not claim control of a session owned by another gateway process', () => {
    const id=randomUUID();
    db.sqlite.prepare('INSERT INTO local_terminal_sessions (id,root_id,cwd,executable,args_json,pid,status,started_at,output,reason) VALUES (?,?,?,?,?,?,?,?,?,?)')
      .run(id,rootId,root,'node','[]',987654,'running',new Date().toISOString(),'','stale gateway fixture');
    expect(sessions.getLocalTerminalSession(id)?.status).toBe('unavailable');
    expect(() => sessions.writeLocalTerminalSession(id,'not-owned')).toThrow('not running');
  });
});
