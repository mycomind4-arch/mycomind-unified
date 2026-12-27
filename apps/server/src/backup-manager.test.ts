import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdtemp, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import Database from 'better-sqlite3';

describe('local SQLite backup and isolated restore preview', () => {
  let home = '';
  let sqlite: any;
  let createDatabaseBackup: any;
  let listDatabaseBackups: any;
  let restoreDatabaseBackup: any;

  beforeAll(async () => {
    home = await mkdtemp(join(process.env.TMPDIR || '/tmp', 'mycomind-backup-test-'));
    process.env.MYCOMIND_HOME = home;
    process.env.MYCOMIND_DB_PATH = join(home, 'db.sqlite');
    const database = await import('./db/index');
    sqlite = database.sqlite;
    const backup = await import('./backup-manager');
    createDatabaseBackup = backup.createDatabaseBackup;
    listDatabaseBackups = backup.listDatabaseBackups;
    restoreDatabaseBackup = backup.restoreDatabaseBackup;
  });

  afterAll(async () => {
    if (sqlite?.open) sqlite.close();
    if (home) await rm(home, { recursive: true, force: true });
    delete process.env.MYCOMIND_HOME;
    delete process.env.MYCOMIND_DB_PATH;
  });

  it('backs up records consistently and restores them without replacing the active database', async () => {
    const baseline = Object.fromEntries(['projects', 'conversations', 'conversation_messages'].map(table => [table, sqlite.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get().count]));
    const now = new Date().toISOString();
    const projectId = randomUUID();
    const conversationId = randomUUID();
    const messageId = randomUUID();
    sqlite.prepare('INSERT INTO projects (id,slug,name,path,template,agent_runtime,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)')
      .run(projectId, 'backup-' + projectId.slice(0, 8), 'Backup fixture', join(home, 'workspace', 'project'), 'react-vite-tailwind', 'antigravity', now, now);
    sqlite.prepare('INSERT INTO conversations (id,title,created_at,updated_at) VALUES (?,?,?,?)')
      .run(conversationId, 'Original conversation', now, now);
    sqlite.prepare('INSERT INTO conversation_messages (id,conversation_id,role,content,created_at) VALUES (?,?,?,?,?)')
      .run(messageId, conversationId, 'user', 'BACKUP_MESSAGE_MARKER', now);
    sqlite.prepare('INSERT INTO settings (key,value_json) VALUES (?,?)').run('backup.test', '{"saved":true}');

    const backup = await createDatabaseBackup();
    expect(backup.integrity).toBe('ok');
    expect(backup.recordCounts.projects).toBe(baseline.projects + 1);
    expect(backup.recordCounts.conversations).toBe(baseline.conversations + 1);
    expect(backup.recordCounts.conversation_messages).toBe(baseline.conversation_messages + 1);
    expect((await listDatabaseBackups()).some((entry: any) => entry.id === backup.id)).toBe(true);

    const backupPath = join(home, 'backups', backup.fileName);
    const directoryInfo = await stat(join(home, 'backups'));
    const fileInfo = await stat(backupPath);
    expect(directoryInfo.mode & 0o777).toBe(0o700);
    expect(fileInfo.mode & 0o777).toBe(0o600);

    sqlite.prepare('UPDATE projects SET name=? WHERE id=?').run('Changed active project', projectId);
    sqlite.prepare('UPDATE conversations SET title=? WHERE id=?').run('Changed active conversation', conversationId);
    sqlite.prepare('DELETE FROM conversation_messages WHERE id=?').run(messageId);

    const restored = await restoreDatabaseBackup(backup.id);
    expect(restored.integrity).toBe('ok');
    expect(restored.activeDatabaseChanged).toBe(false);
    const restoredDb = new Database(restored.path, { readonly: true, fileMustExist: true });
    try {
      expect((restoredDb.pragma('integrity_check') as Array<{ integrity_check: string }>)[0].integrity_check).toBe('ok');
      expect((restoredDb.prepare('SELECT name FROM projects WHERE id=?').get(projectId) as { name: string }).name).toBe('Backup fixture');
      expect((restoredDb.prepare('SELECT title FROM conversations WHERE id=?').get(conversationId) as { title: string }).title).toBe('Original conversation');
      expect((restoredDb.prepare('SELECT content FROM conversation_messages WHERE id=?').get(messageId) as { content: string }).content).toBe('BACKUP_MESSAGE_MARKER');
      expect((restoredDb.prepare('SELECT value_json FROM settings WHERE key=?').get('backup.test') as { value_json: string }).value_json).toBe('{"saved":true}');
    } finally {
      restoredDb.close();
    }
    expect(sqlite.prepare('SELECT name FROM projects WHERE id=?').get(projectId).name).toBe('Changed active project');
    expect(sqlite.prepare('SELECT title FROM conversations WHERE id=?').get(conversationId).title).toBe('Changed active conversation');
    expect(sqlite.prepare('SELECT COUNT(*) AS count FROM conversation_messages WHERE id=?').get(messageId).count).toBe(0);

    const corruptId = randomUUID();
    await writeFile(join(home, 'backups', corruptId + '.sqlite'), 'not a sqlite database');
    await expect(restoreDatabaseBackup(corruptId)).rejects.toThrow();
  });
});
